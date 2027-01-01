// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! BetterGI integration: find a local install, list its one-dragon configs and
//! script groups, and launch it with its own command line modes.

use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::snapshots::SnapshotError;

const EXE_NAME: &str = "BetterGI.exe";
const CONFIG_FILE: &str = "bettergi.json";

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
