// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! BetterGI integration: find a local install, list its one-dragon configs and
//! script groups, and launch it with its own command line modes.

use std::env;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use anyhow::{Context as _, Result as AnyResult, bail};
use reqwest::Client;
use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::snapshots::SnapshotError;

const EXE_NAME: &str = "BetterGI.exe";
const CONFIG_FILE: &str = "bettergi.json";
/// The clean BetterGI 0.69.0 copy published beside the Windows release. An
/// existing local BetterGI always wins; this is fetched only when none is
/// installed, so every download works without a separate BetterGI setup.
const BUNDLE_URL: &str = "https://github.com/one-step-a-day/travel-log/releases/download/v1.2.1/BetterGI_bundle_0.69.0.zip";
const BUNDLE_SHA256: &str = "45d4affa2a3a3f837f6bc18bca4542c98a72e8d3b49288498e8a8ea71078acd7";
const BUNDLE_BYTES: u64 = 502_852_601;
const SETUP_EVENT: &str = "bettergi-setup";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SetupProgress {
    phase: &'static str,
    downloaded: u64,
    total: Option<u64>,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BetterGiStatus {
    pub exe: Option<String>,
    pub source: Option<String>,
    pub bundled: bool,
    pub one_dragon: Vec<String>,
    pub groups: Vec<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BetterGiMode {
    Ui,
    Start,
    OneDragon,
    Groups,
    TaskProgress,
}

fn is_exe(path: &Path) -> bool {
    path.is_file()
        && path
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.eq_ignore_ascii_case(EXE_NAME))
}

fn config_path(app: &AppHandle) -> Result<PathBuf, SnapshotError> {
    app.path()
        .app_local_data_dir()
        .map(|dir| dir.join(CONFIG_FILE))
        .map_err(|err| SnapshotError::BetterGi(err.to_string()))
}

/// Whether a BetterGI path points inside the app's elevated copy folder in
/// Program Files, which the elevation grant owns and cleans up; BetterGI and
/// its user data must never live there.
#[cfg(windows)]
fn inside_grant_dir(app: &AppHandle, exe: &Path) -> bool {
    use crate::capture::grant::{Grant, Job};

    let Ok(grant) = Grant::elevated(&app.config().identifier, Job::App) else {
        return false;
    };
    let (Ok(dir), Some(parent)) = (grant.dir(), exe.parent()) else {
        return false;
    };
    match (fs::canonicalize(dir), fs::canonicalize(parent)) {
        (Ok(dir), Ok(parent)) => parent.starts_with(dir),
        _ => false,
    }
}

fn read_saved(app: &AppHandle) -> Option<PathBuf> {
    let path = config_path(app).ok()?;
    let text = fs::read_to_string(path).ok()?;
    let value: serde_json::Value = serde_json::from_str(&text).ok()?;
    let exe = PathBuf::from(value.get("exe")?.as_str()?);
    if !is_exe(&exe) {
        return None;
    }
    #[cfg(windows)]
    if inside_grant_dir(app, &exe) {
        tracing::warn!(path = %exe.display(), "ignoring BetterGI saved inside the app's elevated copy folder");
        return None;
    }
    Some(exe)
}

fn write_saved(app: &AppHandle, exe: &Path) -> Result<(), SnapshotError> {
    let path = config_path(app)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
    }
    let json = serde_json::json!({ "exe": exe.to_string_lossy() });
    fs::write(
        &path,
        serde_json::to_string_pretty(&json).unwrap_or_default(),
    )
    .map_err(|err| SnapshotError::BetterGi(err.to_string()))
}

#[cfg(windows)]
fn registry_exe() -> Option<PathBuf> {
    use winreg::RegKey;
    use winreg::enums::{
        HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY,
    };

    const UNINSTALL: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
    for hive in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
        for flags in [KEY_READ | KEY_WOW64_64KEY, KEY_READ | KEY_WOW64_32KEY] {
            let Ok(root) = RegKey::predef(hive).open_subkey_with_flags(UNINSTALL, flags) else {
                continue;
            };
            for key_name in root.enum_keys().flatten() {
                let Ok(key) = root.open_subkey_with_flags(&key_name, KEY_READ) else {
                    continue;
                };
                let display: String = key.get_value("DisplayName").unwrap_or_default();
                if !display.to_lowercase().contains("bettergi") {
                    continue;
                }
                if let Ok(location) = key.get_value::<String, _>("InstallLocation") {
                    let exe = PathBuf::from(location).join(EXE_NAME);
                    if is_exe(&exe) {
                        return Some(exe);
                    }
                }
                if let Ok(icon) = key.get_value::<String, _>("DisplayIcon") {
                    let icon = icon.trim_matches('"');
                    let first = icon.split(',').next().unwrap_or("").trim_matches('"');
                    let exe = PathBuf::from(first);
                    if is_exe(&exe) {
                        return Some(exe);
                    }
                }
            }
        }
    }
    None
}

#[cfg(windows)]
#[expect(
    unsafe_code,
    reason = "GetLogicalDrives/GetDriveTypeW are the only way to list local fixed drives"
)]
fn fixed_drives() -> Vec<char> {
    use windows_sys::Win32::Storage::FileSystem::{GetDriveTypeW, GetLogicalDrives};

    // SAFETY: takes no arguments and returns a bit mask.
    let mask = unsafe { GetLogicalDrives() };
    (0u8..26)
        .filter(|index| mask & (1 << index) != 0)
        .filter_map(|index| {
            let letter = char::from(b'A' + index);
            let root = [letter as u16, u16::from(b':'), u16::from(b'\\'), 0];
            // SAFETY: `root` is NUL-terminated.
            let kind = unsafe { GetDriveTypeW(root.as_ptr()) };
            // DRIVE_FIXED
            (kind == 3).then_some(letter)
        })
        .collect()
}

fn common_candidates() -> Vec<PathBuf> {
    let mut out = Vec::new();
    for var in [
        "ProgramFiles",
        "ProgramFiles(x86)",
        "LOCALAPPDATA",
        "APPDATA",
        "USERPROFILE",
    ] {
        if let Some(base) = env::var_os(var) {
            let base = PathBuf::from(base);
            out.push(base.join("BetterGI").join(EXE_NAME));
            out.push(base.join("Programs").join("BetterGI").join(EXE_NAME));
        }
    }
    #[cfg(windows)]
    for drive in fixed_drives() {
        out.push(PathBuf::from(format!("{drive}:\\BetterGI\\{EXE_NAME}")));
        out.push(PathBuf::from(format!(
            "{drive}:\\Program Files\\BetterGI\\{EXE_NAME}"
        )));
    }
    out
}

fn bundled_in(dir: &Path) -> Option<PathBuf> {
    for name in ["BetterGI", "bettergi"] {
        let exe = dir.join(name).join(EXE_NAME);
        if is_exe(&exe) {
            return Some(exe);
        }
    }
    None
}

/// A BetterGI folder shipped beside the app: next to the exe the user starts
/// (the original desktop exe, never the elevated copy in Program Files), or in
/// the app's own data folder, which stays writable and survives updates.
fn bundled_exe(app: &AppHandle) -> Option<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(exe) = crate::portable::app_exe()
        && let Some(dir) = exe.parent()
    {
        dirs.push(dir.to_path_buf());
    }
    if let Ok(dir) = app.path().app_local_data_dir() {
        dirs.push(dir);
    }
    dirs.into_iter().find_map(|dir| bundled_in(&dir))
}

pub(crate) fn find_exe(app: &AppHandle) -> Option<(PathBuf, &'static str)> {
    if let Some(exe) = read_saved(app) {
        return Some((exe, "saved"));
    }
    #[cfg(windows)]
    if let Some(exe) = registry_exe() {
        return Some((exe, "local"));
    }
    if let Some(exe) = common_candidates().into_iter().find(|exe| is_exe(exe)) {
        return Some((exe, "local"));
    }
    bundled_exe(app).map(|exe| (exe, "bundled"))
}

/// Makes sure some BetterGI can be run: any install already on the PC wins,
/// then a copy shipped beside the exe, and finally the clean bundled copy
/// downloaded and unpacked into the app's data folder for first use.
pub(crate) async fn ensure_available(app: &AppHandle) -> Result<(), SnapshotError> {
    if find_exe(app).is_some() {
        return Ok(());
    }
    static SETUP: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _guard = SETUP.lock().await;
    if find_exe(app).is_some() {
        return Ok(());
    }
    tracing::info!("BetterGI was not found; preparing the bundled copy");
    install_bundled(app).await
}

async fn install_bundled(app: &AppHandle) -> Result<(), SnapshotError> {
    let map_err = |err: anyhow::Error| SnapshotError::BetterGi(format!("{err:#}"));
    let data = app
        .path()
        .app_local_data_dir()
        .map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
    fs::create_dir_all(&data).map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
    let archive = data.join("bettergi-bundle.part");
    let temp = data.join("BetterGI.installing");
    let target = data.join("BetterGI");
    let _ = fs::remove_file(&archive);
    let _ = fs::remove_dir_all(&temp);

    let emit = |phase: &'static str, downloaded: u64| {
        let _ = app.emit(
            SETUP_EVENT,
            SetupProgress {
                phase,
                downloaded,
                total: Some(BUNDLE_BYTES),
            },
        );
    };
    emit("downloading", 0);

    let downloaded = async {
        let _ = rustls::crypto::ring::default_provider().install_default();
        let client = Client::builder()
            .user_agent(crate::user_agent::moongazer())
            .connect_timeout(Duration::from_secs(30))
            .read_timeout(Duration::from_secs(120))
            .build()
            .context("creating the download client")?;
        let mut response = client
            .get(BUNDLE_URL)
            .send()
            .await
            .map_err(reqwest::Error::without_url)
            .context("connecting to the BetterGI download")?;
        if !response.status().is_success() {
            bail!(
                "downloading BetterGI failed with HTTP {}",
                response.status()
            );
        }
        let file = fs::File::create(&archive)
            .with_context(|| format!("creating {}", archive.display()))?;
        let mut file = std::io::BufWriter::new(file);
        let mut hasher = Sha256::new();
        let mut downloaded = 0u64;
        let mut reported = Instant::now();
        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(reqwest::Error::without_url)
            .context("downloading BetterGI")?
        {
            if downloaded.saturating_add(chunk.len() as u64) > BUNDLE_BYTES {
                bail!("the BetterGI download is larger than expected");
            }
            file.write_all(&chunk).context("saving BetterGI")?;
            hasher.update(&chunk);
            downloaded += chunk.len() as u64;
            if reported.elapsed() >= Duration::from_millis(250) || downloaded == BUNDLE_BYTES {
                emit("downloading", downloaded);
                reported = Instant::now();
            }
        }
        file.flush().context("saving BetterGI")?;
        if downloaded != BUNDLE_BYTES {
            bail!("the BetterGI download stopped at {downloaded} of {BUNDLE_BYTES} bytes");
        }
        emit("verifying", downloaded);
        let digest: String = hasher
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        if digest != BUNDLE_SHA256 {
            bail!("the BetterGI download did not match its checksum");
        }
        Ok::<(), anyhow::Error>(())
    }
    .await;

    if let Err(err) = downloaded {
        let _ = fs::remove_file(&archive);
        return Err(map_err(err));
    }

    emit("extracting", BUNDLE_BYTES);
    let archive_for_task = archive.clone();
    let temp_for_task = temp.clone();
    let target_for_task = target.clone();
    let extracted = tauri::async_runtime::spawn_blocking(move || -> AnyResult<()> {
        let outcome = (|| {
            fs::create_dir_all(&temp_for_task)?;
            extract_bundle(&archive_for_task, &temp_for_task)?;
            install_extracted(&temp_for_task, &target_for_task)?;
            Ok(())
        })();
        let _ = fs::remove_dir_all(&temp_for_task);
        outcome
    })
    .await;
    let _ = fs::remove_file(&archive);
    match extracted {
        Ok(Ok(())) => {
            tracing::info!(path = %target.display(), "bundled BetterGI installed");
            Ok(())
        }
        Ok(Err(err)) => Err(map_err(err)),
        Err(err) => Err(SnapshotError::BetterGi(format!(
            "extracting BetterGI failed: {err}"
        ))),
    }
}

/// Maps an archive entry to `BetterGI/...`, rejecting absolute paths, `..`,
/// backslashes and anything outside BetterGI's own folder.
fn bundle_path(name: &str) -> Option<PathBuf> {
    let trimmed = name.trim_end_matches('/');
    if trimmed.is_empty() {
        return None;
    }
    let mut parts = trimmed.split('/');
    let root = parts.next()?;
    if !root.eq_ignore_ascii_case("BetterGI") {
        return None;
    }
    let mut out = PathBuf::from("BetterGI");
    for part in parts {
        if part.is_empty()
            || part == "."
            || part == ".."
            || part.contains('\\')
            || part.contains(':')
            || part.contains('\0')
        {
            return None;
        }
        out.push(part);
    }
    Some(out)
}

fn extract_bundle(zip_path: &Path, into: &Path) -> AnyResult<()> {
    let file =
        fs::File::open(zip_path).with_context(|| format!("opening {}", zip_path.display()))?;
    let mut archive = zip::ZipArchive::new(file).context("reading the BetterGI archive")?;
    let mut files = 0usize;
    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .with_context(|| format!("reading archive entry {index}"))?;
        let name = entry
            .name()
            .with_context(|| format!("reading archive entry {index} name"))?
            .into_owned();
        let relative =
            bundle_path(&name).with_context(|| format!("unsafe archive entry `{name}`"))?;
        let out = into.join(&relative);
        if entry.is_dir() {
            fs::create_dir_all(&out)?;
            continue;
        }
        if entry
            .unix_mode()
            .is_some_and(|mode| mode & 0o170000 == 0o120000)
        {
            bail!("archive entry `{name}` is a symbolic link");
        }
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut target =
            fs::File::create(&out).with_context(|| format!("writing {}", out.display()))?;
        std::io::copy(&mut entry, &mut target)?;
        files += 1;
    }
    if files == 0 {
        bail!("the BetterGI archive is empty");
    }
    if !into.join("BetterGI").join(EXE_NAME).is_file() {
        bail!("the BetterGI archive has no {EXE_NAME}");
    }
    Ok(())
}

fn install_extracted(temp: &Path, target: &Path) -> AnyResult<()> {
    let source = temp.join("BetterGI");
    if !source.join(EXE_NAME).is_file() {
        bail!("the extracted BetterGI is incomplete");
    }
    if target.exists() {
        fs::remove_dir_all(target).with_context(|| format!("removing {}", target.display()))?;
    }
    fs::rename(&source, target)
        .with_context(|| format!("moving BetterGI into {}", target.display()))?;
    Ok(())
}

pub(crate) fn spawn_ui(app: &AppHandle) -> Result<(), SnapshotError> {
    let (exe, _) = find_exe(app)
        .ok_or_else(|| SnapshotError::BetterGi("BetterGI was not found".to_owned()))?;
    prepare_webview_data(&exe);
    let mut command = Command::new(&exe);
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if let Some(dir) = exe.parent() {
        command.current_dir(dir);
    }
    command
        .spawn()
        .map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
    Ok(())
}

/// Gives the signed-in user full control (inherited by children) of BetterGI's
/// WebView2 data folder. BetterGI grants `Everyone` on the folder itself without
/// inheritance, so under an elevated install folder (Program Files) its
/// `EBWebView` child keeps the read-only Program Files list and WebView2's
/// non-elevated browser process fails with 0x800700AA (a black script repo
/// window). Doing it before BetterGI starts, or when its page is shown, makes
/// the cached child folders and the ones created later writable.
#[cfg(windows)]
fn under_program_files(path: &Path) -> bool {
    let Ok(exe) = fs::canonicalize(path) else {
        return false;
    };
    let exe = exe.to_string_lossy().to_lowercase();
    [
        crate::win::grant::program_files(),
        crate::win::grant::program_files_x86(),
    ]
    .into_iter()
    .filter_map(|root| fs::canonicalize(root.ok()?).ok())
    .any(|root| {
        let root = root.to_string_lossy().to_lowercase();
        exe.starts_with(&format!("{}\\", root.trim_end_matches('\\')))
    })
}

/// Creates BetterGI's WebView2 data folder and gives the signed-in user
/// inheritable full control of it. Returns whether the access list was set.
#[cfg(windows)]
fn open_webview_folder(dir: &Path) -> bool {
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let Ok(sid) = crate::win::grant::user_sid() else {
        return false;
    };
    let Ok(icacls) = crate::win::grant::icacls() else {
        return false;
    };
    if let Err(err) = fs::create_dir_all(dir) {
        tracing::warn!(path = %dir.display(), error = %err, "could not create BetterGI's WebView2 data folder");
        return false;
    }
    let grant = format!("*{sid}:(OI)(CI)F");
    let status = Command::new(icacls)
        .arg(dir)
        .args(["/grant", &grant, "/T", "/C", "/Q"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .status();
    let ok = status.is_ok_and(|status| status.success());
    if !ok {
        tracing::warn!(path = %dir.display(), "could not open BetterGI's WebView2 data folder for the user");
    }
    ok
}

#[cfg(windows)]
pub(crate) fn prepare_webview_data(exe: &Path) {
    static PREPARED: std::sync::Mutex<Vec<PathBuf>> = std::sync::Mutex::new(Vec::new());

    // Only a folder under Program Files has the read-only user list; a
    // BetterGI in the user's own folders needs no ACL walk over its cache.
    if !under_program_files(exe) {
        return;
    }
    let Some(dir) = exe.parent().map(|dir| dir.join("WebView2Data")) else {
        return;
    };
    {
        let done = PREPARED.lock().unwrap_or_else(|err| err.into_inner());
        if done.iter().any(|path| path == &dir) {
            return;
        }
    }
    if open_webview_folder(&dir) {
        PREPARED
            .lock()
            .unwrap_or_else(|err| err.into_inner())
            .push(dir);
    }
}

#[cfg(not(windows))]
pub(crate) fn prepare_webview_data(_exe: &Path) {}

fn json_name(path: &Path, field: &str) -> Option<String> {
    let text = fs::read_to_string(path).ok()?;
    let value: serde_json::Value = serde_json::from_str(&text).ok()?;
    value
        .get(field)
        .or_else(|| value.get("name"))
        .or_else(|| value.get("Name"))
        .and_then(|name| name.as_str())
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(str::to_owned)
}

fn fallback_name(path: &Path) -> String {
    path.file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or_default()
        .to_owned()
}

fn one_dragon_configs(dir: &Path) -> Vec<String> {
    let folder = dir.join("User").join("OneDragon");
    let mut names = Vec::new();
    let Ok(entries) = fs::read_dir(folder) else {
        return names;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file()
            || !path
                .extension()
                .and_then(|ext| ext.to_str())
                .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        {
            continue;
        }
        let name = json_name(&path, "Name").unwrap_or_else(|| fallback_name(&path));
        if !names.contains(&name) {
            names.push(name);
        }
    }
    names.sort();
    names
}

pub(crate) fn has_one_dragon_config(exe: &Path, name: &str) -> bool {
    exe.parent()
        .is_some_and(|dir| one_dragon_configs(dir).iter().any(|item| item == name))
}

fn script_groups(dir: &Path) -> Vec<String> {
    let folder = dir.join("User").join("ScriptGroup");
    let mut items: Vec<(i64, String)> = Vec::new();
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file()
            || !path
                .extension()
                .and_then(|ext| ext.to_str())
                .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        {
            continue;
        }
        let index = fs::read_to_string(&path)
            .ok()
            .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
            .and_then(|value| value.get("index").and_then(|index| index.as_i64()))
            .unwrap_or(i64::MAX);
        let name = json_name(&path, "name").unwrap_or_else(|| fallback_name(&path));
        if !items.iter().any(|(_, existing)| existing == &name) {
            items.push((index, name));
        }
    }
    items.sort_by(|left, right| left.0.cmp(&right.0).then_with(|| left.1.cmp(&right.1)));
    items.into_iter().map(|(_, name)| name).collect()
}

fn status_for(exe: Option<(PathBuf, &'static str)>, bundled: bool) -> BetterGiStatus {
    match exe {
        Some((path, source)) => {
            let dir = path.parent().unwrap_or_else(|| Path::new("."));
            BetterGiStatus {
                exe: Some(path.display().to_string()),
                source: Some(source.to_owned()),
                bundled,
                one_dragon: one_dragon_configs(dir),
                groups: script_groups(dir),
            }
        }
        None => BetterGiStatus {
            bundled,
            ..BetterGiStatus::default()
        },
    }
}

#[tauri::command]
pub fn bettergi_status(app: AppHandle) -> BetterGiStatus {
    status_for(find_exe(&app), bundled_exe(&app).is_some())
}

#[tauri::command]
pub async fn bettergi_choose(app: AppHandle) -> Result<Option<BetterGiStatus>, SnapshotError> {
    let mut dialog = app
        .dialog()
        .file()
        .set_title(crate::text::text().pick_bettergi)
        .add_filter("BetterGI", &["exe"]);
    if let Some(window) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&window);
    }
    let Some(picked) = dialog.blocking_pick_file() else {
        return Ok(None);
    };
    let path = picked
        .into_path()
        .map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
    if !is_exe(&path) {
        return Err(SnapshotError::BetterGi(
            "the chosen file is not BetterGI.exe".to_owned(),
        ));
    }
    #[cfg(windows)]
    if inside_grant_dir(&app, &path) {
        return Err(SnapshotError::BetterGi(
            "BetterGI cannot run from the app's elevated copy folder".to_owned(),
        ));
    }
    write_saved(&app, &path)?;
    Ok(Some(status_for(
        Some((path, "saved")),
        bundled_exe(&app).is_some(),
    )))
}

fn launch_args(
    mode: &BetterGiMode,
    config: Option<&str>,
    groups: &[String],
) -> Result<Vec<String>, SnapshotError> {
    match mode {
        BetterGiMode::Ui => Ok(Vec::new()),
        BetterGiMode::Start => Ok(vec!["start".to_owned()]),
        BetterGiMode::OneDragon => {
            let mut args = vec!["startOneDragon".to_owned()];
            if let Some(name) = config.map(str::trim).filter(|name| !name.is_empty()) {
                args.push(name.to_owned());
            }
            Ok(args)
        }
        BetterGiMode::Groups => {
            if groups.is_empty() {
                return Err(SnapshotError::BetterGi("no script group picked".to_owned()));
            }
            let mut args = vec!["--startGroups".to_owned()];
            args.extend(groups.iter().cloned());
            Ok(args)
        }
        BetterGiMode::TaskProgress => {
            if groups.is_empty() {
                return Err(SnapshotError::BetterGi("no script group picked".to_owned()));
            }
            let mut args = vec!["--TaskProgress".to_owned()];
            args.extend(groups.iter().cloned());
            Ok(args)
        }
    }
}

/// Launches BetterGI with its command line mode. Blocking: closing a running
/// BetterGI can wait a few seconds and the WebView2 folder check walks files.
pub(crate) fn launch_blocking(
    app: &AppHandle,
    mode: BetterGiMode,
    config: Option<String>,
    groups: Vec<String>,
) -> Result<(), SnapshotError> {
    static LAUNCH_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _guard = LAUNCH_LOCK.lock().unwrap_or_else(|err| err.into_inner());
    let (exe, _) = find_exe(app)
        .ok_or_else(|| SnapshotError::BetterGi("BetterGI was not found".to_owned()))?;
    prepare_webview_data(&exe);
    let args = launch_args(&mode, config.as_deref(), &groups)?;
    let needs_fresh_instance = matches!(
        mode,
        BetterGiMode::Start
            | BetterGiMode::Groups
            | BetterGiMode::TaskProgress
            | BetterGiMode::OneDragon
    );
    let dock_bounds = if needs_fresh_instance {
        crate::bettergi_embed::active_bounds()
    } else {
        None
    };
    if needs_fresh_instance {
        match crate::bettergi_embed::close_for_restart() {
            Ok(true) => tracing::info!("closed the running BetterGI before launching a task"),
            Ok(false) => {}
            Err(err) => {
                crate::bettergi_embed::cancel_relaunch();
                return Err(SnapshotError::BetterGi(format!(
                    "could not close the running BetterGI before launching: {err}"
                )));
            }
        }
    }
    let mut command = Command::new(&exe);
    command
        .args(&args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if let Some(dir) = exe.parent() {
        command.current_dir(dir);
    }
    if let Err(err) = command.spawn() {
        crate::bettergi_embed::cancel_relaunch();
        return Err(SnapshotError::BetterGi(err.to_string()));
    }
    tracing::info!(path = %exe.display(), args = ?args, "BetterGI launched");
    if let Some(bounds) = dock_bounds {
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            if crate::bettergi_embed::reopen_after_relaunch(&app, bounds).await {
                tracing::info!("relaunched BetterGI docked back into its page");
            }
        });
    }
    tauri::async_runtime::spawn(async {
        for _ in 0..80 {
            tokio::time::sleep(Duration::from_millis(100)).await;
            crate::bettergi_embed::rehide_if_stowed();
        }
    });
    Ok(())
}

/// Runs [`launch_blocking`] off the async runtime and the UI thread.
pub(crate) async fn launch_async(
    app: AppHandle,
    mode: BetterGiMode,
    config: Option<String>,
    groups: Vec<String>,
) -> Result<(), SnapshotError> {
    ensure_available(&app).await?;
    tauri::async_runtime::spawn_blocking(move || launch_blocking(&app, mode, config, groups))
        .await
        .map_err(|err| SnapshotError::BetterGi(err.to_string()))?
}

#[tauri::command]
pub async fn bettergi_launch(
    app: AppHandle,
    mode: BetterGiMode,
    config: Option<String>,
    groups: Vec<String>,
) -> Result<(), SnapshotError> {
    launch_async(app, mode, config, groups).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_bundled_folder_next_to_the_app_is_found() {
        let dir = std::env::temp_dir().join(format!("moongazer-bgi-{}", std::process::id()));
        let folder = dir.join("BetterGI");
        fs::create_dir_all(&folder).unwrap();
        let exe = folder.join(EXE_NAME);
        fs::write(&exe, b"exe").unwrap();
        assert_eq!(bundled_in(&dir), Some(exe));
        assert_eq!(bundled_in(&dir.join("missing")), None);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn preparing_the_webview_folder_creates_it() {
        let dir =
            std::env::temp_dir().join(format!("moongazer-bgi-webview-{}", std::process::id()));
        let folder = dir.join("BetterGI");
        fs::create_dir_all(&folder).unwrap();
        let data = folder.join("WebView2Data");
        assert!(open_webview_folder(&data));
        assert!(data.is_dir());
        fs::remove_dir_all(&dir).unwrap();
    }

    fn bundle_zip(name: &str, entries: &[(&str, &[u8])]) -> PathBuf {
        use std::io::Cursor;
        use zip::write::{SimpleFileOptions, ZipWriter};

        let dir = std::env::temp_dir().join(format!(
            "moongazer-bgi-bundle-{}-{name}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("bundle.zip");
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        for (name, bytes) in entries {
            zip.start_file(*name, SimpleFileOptions::default()).unwrap();
            zip.write_all(bytes).unwrap();
        }
        fs::write(&path, zip.finish().unwrap().into_inner()).unwrap();
        path
    }

    #[test]
    fn a_bundle_archive_unpacks_into_the_bettergi_folder() {
        let zip = bundle_zip(
            "unpack",
            &[
                ("BetterGI/BetterGI.exe", b"exe"),
                ("BetterGI/Assets/Model/a.onnx", b"model"),
                ("BetterGI/LICENSE", b"license"),
            ],
        );
        let out = zip.parent().unwrap().join("out");
        fs::create_dir_all(&out).unwrap();
        extract_bundle(&zip, &out).unwrap();
        assert!(out.join("BetterGI").join("BetterGI.exe").is_file());
        assert_eq!(
            fs::read(out.join("BetterGI").join("Assets/Model/a.onnx")).unwrap(),
            b"model"
        );
        let target = zip.parent().unwrap().join("BetterGI");
        install_extracted(&out, &target).unwrap();
        assert!(target.join("BetterGI.exe").is_file());
        assert!(!out.join("BetterGI").exists());
        fs::remove_dir_all(zip.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_bundle_archive_rejects_unsafe_entries() {
        for (index, name) in [
            "BetterGI/../evil.txt",
            "/BetterGI/BetterGI.exe",
            "Other/BetterGI.exe",
            "BetterGI/Assets\\evil.txt",
            "BetterGI/C:evil.txt",
        ]
        .into_iter()
        .enumerate()
        {
            let zip = bundle_zip(
                &format!("unsafe-{index}"),
                &[(name, b"x"), ("BetterGI/BetterGI.exe", b"executable")],
            );
            let out = zip.parent().unwrap().join("out");
            fs::create_dir_all(&out).unwrap();
            assert!(extract_bundle(&zip, &out).is_err(), "{name} was accepted");
            assert!(!zip.parent().unwrap().join("evil.txt").exists());
            fs::remove_dir_all(zip.parent().unwrap()).unwrap();
        }
    }

    #[test]
    fn a_bundle_archive_needs_the_program() {
        let zip = bundle_zip("no-exe", &[("BetterGI/LICENSE", b"license")]);
        let out = zip.parent().unwrap().join("out");
        fs::create_dir_all(&out).unwrap();
        assert!(extract_bundle(&zip, &out).is_err());
        fs::remove_dir_all(zip.parent().unwrap()).unwrap();
    }

    #[test]
    fn launch_arguments_follow_the_bettergi_modes() {
        assert_eq!(
            launch_args(&BetterGiMode::Ui, None, &[]).unwrap(),
            Vec::<String>::new()
        );
        assert_eq!(
            launch_args(&BetterGiMode::Start, None, &[]).unwrap(),
            vec!["start"]
        );
        assert_eq!(
            launch_args(&BetterGiMode::OneDragon, Some("demo"), &[]).unwrap(),
            vec!["startOneDragon", "demo"]
        );
        assert_eq!(
            launch_args(&BetterGiMode::OneDragon, Some("  "), &[]).unwrap(),
            vec!["startOneDragon"]
        );
        let groups = vec!["g1".to_owned(), "g2".to_owned()];
        assert_eq!(
            launch_args(&BetterGiMode::Groups, None, &groups).unwrap(),
            vec!["--startGroups", "g1", "g2"]
        );
        assert_eq!(
            launch_args(&BetterGiMode::TaskProgress, None, &groups).unwrap(),
            vec!["--TaskProgress", "g1", "g2"]
        );
        assert!(launch_args(&BetterGiMode::Groups, None, &[]).is_err());
        assert!(launch_args(&BetterGiMode::TaskProgress, None, &[]).is_err());
    }
}
