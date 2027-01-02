// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The BetterGI page's daily schedule: a Windows task starts Travel Log into
//! the tray with BetterGI's script groups, and another shuts the PC down.

use std::ffi::OsStr;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::snapshots::{SnapshotError, Storage};

pub const DAILY_FLAG: &str = "--bettergi-daily";
pub const SHUTDOWN_FLAG: &str = "--bettergi-shutdown";
const KEY: &str = "bettergi_schedule";
const DEFAULT_LAUNCH_TIME: &str = "09:00";
const DEFAULT_SHUTDOWN_TIME: &str = "23:00";

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct ScheduleConfig {
    pub launch_enabled: bool,
    pub launch_time: String,
    pub groups: Vec<String>,
    pub one_dragon: Option<String>,
    pub shutdown_enabled: bool,
    pub shutdown_time: String,
    /// Whether the user has accepted BetterGI's simulated-input risk for this schedule.
    pub risk_accepted: bool,
}

impl Default for ScheduleConfig {
    fn default() -> Self {
        Self {
            launch_enabled: false,
            launch_time: DEFAULT_LAUNCH_TIME.to_owned(),
            groups: Vec::new(),
            one_dragon: None,
            shutdown_enabled: false,
            shutdown_time: DEFAULT_SHUTDOWN_TIME.to_owned(),
            risk_accepted: false,
        }
    }
}

fn normalize_time(value: &str, fallback: &str) -> Result<String, SnapshotError> {
    let value = value.trim();
    if value.is_empty() {
        return Ok(fallback.to_owned());
    }
    let mut parts = value.split(':');
    let (Some(hour), Some(minute), None) = (parts.next(), parts.next(), parts.next()) else {
        return Err(SnapshotError::Schedule(
            "time must be written as HH:MM".to_owned(),
        ));
    };
    let valid = |part: &str| {
        !part.is_empty() && part.len() <= 2 && part.bytes().all(|byte| byte.is_ascii_digit())
    };
    if !valid(hour) || !valid(minute) {
        return Err(SnapshotError::Schedule(
            "time must be written as HH:MM".to_owned(),
        ));
    }
    let hour: u32 = hour
        .parse()
        .map_err(|_| SnapshotError::Schedule("time must be written as HH:MM".to_owned()))?;
    let minute: u32 = minute
        .parse()
        .map_err(|_| SnapshotError::Schedule("time must be written as HH:MM".to_owned()))?;
    if hour > 23 || minute > 59 {
        return Err(SnapshotError::Schedule(
            "time is outside the day".to_owned(),
        ));
    }
    Ok(format!("{hour:02}:{minute:02}"))
}

fn normalize(mut config: ScheduleConfig) -> Result<ScheduleConfig, SnapshotError> {
    config.launch_time = normalize_time(&config.launch_time, DEFAULT_LAUNCH_TIME)?;
    config.shutdown_time = normalize_time(&config.shutdown_time, DEFAULT_SHUTDOWN_TIME)?;
    let mut groups = Vec::new();
    for group in config.groups {
        let group = group.trim();
        if !group.is_empty() && !groups.iter().any(|existing| existing == group) {
            groups.push(group.to_owned());
        }
    }
    config.groups = groups;
    config.one_dragon = config
        .one_dragon
        .map(|name| name.trim().to_owned())
        .filter(|name| !name.is_empty());
    Ok(config)
}

fn load(storage: &Storage) -> Result<ScheduleConfig, SnapshotError> {
    let Some(text) = storage.read_setting(KEY)? else {
        return Ok(ScheduleConfig::default());
    };
    let config: ScheduleConfig = serde_json::from_str(&text)
        .map_err(|err| SnapshotError::Schedule(format!("invalid saved schedule: {err}")))?;
    normalize(config)
}

/// Whether the saved daily schedule has either switch on, so turning off
/// Always run as administrator would leave a scheduled task that may run
/// without elevation.
pub(crate) fn enabled(storage: &Storage) -> bool {
    load(storage).is_ok_and(|config| config.launch_enabled || config.shutdown_enabled)
}

#[tauri::command]
pub fn bettergi_schedule_get(storage: State<'_, Storage>) -> Result<ScheduleConfig, SnapshotError> {
    load(&storage)
}

#[tauri::command]
pub fn bettergi_schedule_save(
    app: AppHandle,
    storage: State<'_, Storage>,
    config: ScheduleConfig,
) -> Result<ScheduleConfig, SnapshotError> {
    let config = normalize(config)?;
    sync_tasks(&app, &config)?;
    let text =
        serde_json::to_string(&config).map_err(|err| SnapshotError::Schedule(err.to_string()))?;
    storage.set_setting(KEY, &text)?;
    tracing::info!(
        launch = config.launch_enabled,
        launch_time = %config.launch_time,
        groups = ?config.groups,
        one_dragon = ?config.one_dragon,
        shutdown = config.shutdown_enabled,
        shutdown_time = %config.shutdown_time,
        "BetterGI schedule saved"
    );
    Ok(config)
}

/// Whether this start came from the daily scheduled task.
pub fn launched<S: AsRef<OsStr>>(args: impl IntoIterator<Item = S>) -> bool {
    args.into_iter().any(|arg| arg.as_ref() == DAILY_FLAG)
}

/// Whether this start came from the daily shutdown scheduled task.
pub fn shutdown_launched<S: AsRef<OsStr>>(args: impl IntoIterator<Item = S>) -> bool {
    args.into_iter().any(|arg| arg.as_ref() == SHUTDOWN_FLAG)
}

/// Runs the saved daily launch: opens BetterGI with its script groups. The
/// bundled BetterGI is prepared first when no install exists yet, since a
/// scheduled start may be the first thing that needs it.
pub fn run_daily(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(err) = crate::bettergi::ensure_available(&app).await {
            tracing::error!(error = ?err, "scheduled BetterGI launch failed: the bundled copy was not ready");
            return;
        }
        let launch_app = app.clone();
        match tauri::async_runtime::spawn_blocking(move || run_daily_inner(&launch_app)).await {
            Ok(Ok(())) => {}
            Ok(Err(err)) => tracing::error!(error = ?err, "scheduled BetterGI launch failed"),
            Err(err) => tracing::error!(error = %err, "scheduled BetterGI launch failed"),
        }
    });
}

/// Runs the saved daily shutdown check. The task starts Travel Log instead of
/// calling shutdown.exe directly, so a task left behind after the app is gone
/// cannot shut the PC down, and turning the switch off makes it a no-op.
pub fn run_shutdown(app: &AppHandle) {
    if let Err(err) = run_shutdown_inner(app) {
        tracing::error!(error = ?err, "scheduled shutdown failed");
    }
}

fn run_shutdown_inner(app: &AppHandle) -> Result<(), SnapshotError> {
    let storage = app
        .try_state::<Storage>()
        .ok_or_else(|| SnapshotError::Schedule("storage is not ready".to_owned()))?;
    let config = load(&storage)?;
    if !config.shutdown_enabled {
        tracing::info!("scheduled shutdown skipped: schedule is off");
        return Ok(());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        Command::new(r"C:\Windows\System32\shutdown.exe")
            .args(["/s", "/f", "/t", "60"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|err| SnapshotError::Schedule(err.to_string()))?;
        tracing::info!("scheduled shutdown started");
    }
    Ok(())
}

fn run_daily_inner(app: &AppHandle) -> Result<(), SnapshotError> {
    let storage = app
        .try_state::<Storage>()
        .ok_or_else(|| SnapshotError::Schedule("storage is not ready".to_owned()))?;
    let config = load(&storage)?;
    if !config.launch_enabled {
        tracing::info!("scheduled BetterGI launch skipped: schedule is off");
        return Ok(());
    }
    if !config.risk_accepted {
        tracing::warn!("scheduled BetterGI launch skipped: risk was not acknowledged");
        return Ok(());
    }
    let mut one_dragon = config.one_dragon.clone();
    if let Some(name) = &one_dragon {
        let exe = crate::bettergi::find_exe(app).map(|(exe, _)| exe);
        let exists = exe
            .as_deref()
            .is_some_and(|exe| crate::bettergi::has_one_dragon_config(exe, name));
        if !exists {
            tracing::warn!(
                one_dragon = %name,
                "scheduled one-dragon config is missing; continuing with script groups"
            );
            one_dragon = None;
        }
    }
    if let (Some(name), false) = (one_dragon.clone(), config.groups.is_empty()) {
        let exe = crate::bettergi::find_exe(app)
            .map(|(exe, _)| exe)
            .ok_or_else(|| SnapshotError::BetterGi("BetterGI was not found".to_owned()))?;
        crate::bettergi::launch_blocking(
            app,
            crate::bettergi::BetterGiMode::OneDragon,
            Some(name.clone()),
            Vec::new(),
        )?;
        // After the launch: closing the previous BetterGI may append its
        // cancellation lines, which must not end the new one's watch.
        let watch = LogWatch::capture(&exe);
        tracing::info!(
            one_dragon = %name,
            groups = ?config.groups,
            "scheduled one-dragon started; script groups will run after it finishes"
        );
        let app = app.clone();
        let groups = config.groups.clone();
        tauri::async_runtime::spawn(async move {
            follow_one_dragon(app, name, exe, watch, groups).await;
        });
        return Ok(());
    }
    let (mode, one_dragon, groups) = if let Some(name) = one_dragon {
        (
            crate::bettergi::BetterGiMode::OneDragon,
            Some(name),
            Vec::new(),
        )
    } else if !config.groups.is_empty() {
        (
            crate::bettergi::BetterGiMode::Groups,
            None,
            config.groups.clone(),
        )
    } else {
        (crate::bettergi::BetterGiMode::Start, None, Vec::new())
    };
    crate::bettergi::launch_blocking(app, mode, one_dragon, groups)?;
    tracing::info!(
        groups = ?config.groups,
        one_dragon = ?config.one_dragon,
        "scheduled BetterGI launch started"
    );
    Ok(())
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum OneDragonEnd {
    Done,
    Skipped,
    Stopped,
}

const ONEDRAGON_DONE: &str =
    "\u{4e00}\u{6761}\u{9f99}\u{548c}\u{914d}\u{7f6e}\u{7ec4}\u{4efb}\u{52a1}\u{7ed3}\u{675f}";
const ONEDRAGON_SKIPPED: &[&str] = &[
    "\u{6ca1}\u{6709}\u{914d}\u{7f6e},\u{9000}\u{51fa}\u{6267}\u{884c}!",
    "\u{6ca1}\u{6709}\u{914d}\u{7f6e}\u{7ec4}\u{4efb}\u{52a1},\u{9000}\u{51fa}\u{6267}\u{884c}!",
];
const ONEDRAGON_STOPPED: &[&str] = &[
    "\u{4efb}\u{52a1}\u{88ab}\u{53d6}\u{6d88}\u{ff0c}\u{9000}\u{51fa}\u{6267}\u{884c}",
    "\u{4e00}\u{6761}\u{9f99}\u{5728}\u{542f}\u{52a8}\u{9636}\u{6bb5}\u{88ab}\u{53d6}\u{6d88}",
    "\u{72ec}\u{7acb}\u{4efb}\u{52a1}\u{5728}\u{542f}\u{52a8}\u{9636}\u{6bb5}\u{88ab}\u{53d6}\u{6d88}: ",
    "\u{672a}\u{627e}\u{5230}\u{4e00}\u{6761}\u{9f99}\u{914d}\u{7f6e}",
    "\u{4efb}\u{52a1}\u{542f}\u{52a8}\u{5931}\u{8d25}",
];

fn latest_bgi_log(dir: &Path) -> Option<PathBuf> {
    std::fs::read_dir(dir)
        .ok()?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| {
                    name.starts_with("better-genshin-impact") && name.ends_with(".log")
                })
        })
        .max_by(|left, right| left.file_name().cmp(&right.file_name()))
}

struct LogWatch {
    dir: PathBuf,
    current: Option<PathBuf>,
    offset: u64,
    tail: Vec<u8>,
}

impl LogWatch {
    fn capture(exe: &Path) -> Self {
        let dir = exe.parent().map(|dir| dir.join("log")).unwrap_or_default();
        let current = latest_bgi_log(&dir);
        let offset = current
            .as_ref()
            .and_then(|path| std::fs::metadata(path).ok())
            .map_or(0, |meta| meta.len());
        Self {
            dir,
            current,
            offset,
            tail: Vec::new(),
        }
    }

    fn read_from(&mut self, path: &Path) -> Option<OneDragonEnd> {
        let len = std::fs::metadata(path).ok()?.len();
        if len < self.offset {
            self.offset = 0;
            self.tail.clear();
        }
        if len == self.offset {
            return None;
        }
        let mut file = std::fs::File::open(path).ok()?;
        file.seek(SeekFrom::Start(self.offset)).ok()?;
        let mut bytes = Vec::new();
        file.read_to_end(&mut bytes).ok()?;
        self.offset = len;
        let mut combined = std::mem::take(&mut self.tail);
        combined.extend_from_slice(&bytes);
        let found = if contains_marker(&combined, ONEDRAGON_DONE) {
            Some(OneDragonEnd::Done)
        } else if ONEDRAGON_SKIPPED
            .iter()
            .any(|marker| contains_marker(&combined, marker))
        {
            Some(OneDragonEnd::Skipped)
        } else if ONEDRAGON_STOPPED
            .iter()
            .any(|marker| contains_marker(&combined, marker))
        {
            Some(OneDragonEnd::Stopped)
        } else {
            None
        };
        if found.is_none() {
            let keep = combined.len().min(128);
            self.tail = combined[combined.len() - keep..].to_vec();
        }
        found
    }

    fn poll(&mut self) -> Option<OneDragonEnd> {
        let path = latest_bgi_log(&self.dir)?;
        if self.current.as_ref() != Some(&path) {
            // A task finishing across midnight can write its end marker to the
            // previous day's file just before the new day's file appears; read
            // what is left of the old file before switching.
            if let Some(old) = self.current.clone()
                && let Some(end) = self.read_from(&old)
            {
                return Some(end);
            }
            self.current = Some(path.clone());
            self.offset = 0;
            self.tail.clear();
        }
        self.read_from(&path)
    }
}

fn contains_marker(bytes: &[u8], marker: &str) -> bool {
    bytes
        .windows(marker.len())
        .any(|window| window == marker.as_bytes())
}

async fn follow_one_dragon(
    app: AppHandle,
    name: String,
    exe: PathBuf,
    mut watch: LogWatch,
    groups: Vec<String>,
) {
    let started = Instant::now();
    let timeout = Duration::from_secs(6 * 60 * 60);
    let startup_grace = Duration::from_secs(90);
    let mut seen_running = false;
    let mut missing_checks = 0u32;
    loop {
        if let Some(end) = watch.poll() {
            match end {
                OneDragonEnd::Done | OneDragonEnd::Skipped => {
                    tracing::info!(
                        one_dragon = %name,
                        end = ?end,
                        "scheduled one-dragon finished; starting script groups"
                    );
                }
                OneDragonEnd::Stopped => {
                    tracing::warn!(
                        one_dragon = %name,
                        "scheduled one-dragon stopped early; script groups skipped"
                    );
                    return;
                }
            }
            break;
        }
        if crate::bettergi_embed::running() {
            seen_running = true;
            missing_checks = 0;
        } else if seen_running {
            missing_checks += 1;
            if missing_checks >= 3 {
                tracing::warn!(
                    one_dragon = %name,
                    "BetterGI closed before the scheduled one-dragon finished; script groups skipped"
                );
                return;
            }
        } else if started.elapsed() > startup_grace {
            tracing::warn!(
                one_dragon = %name,
                "BetterGI did not appear for the scheduled one-dragon; script groups skipped"
            );
            return;
        }
        if started.elapsed() > timeout {
            tracing::warn!(
                one_dragon = %name,
                "timed out waiting for the scheduled one-dragon to finish; script groups skipped"
            );
            return;
        }
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
    tokio::time::sleep(Duration::from_secs(2)).await;
    match crate::bettergi::launch_async(
        app.clone(),
        crate::bettergi::BetterGiMode::Groups,
        None,
        groups.clone(),
    )
    .await
    {
        Ok(()) => tracing::info!(
            one_dragon = %name,
            groups = ?groups,
            exe = %exe.display(),
            "scheduled script groups started after one-dragon"
        ),
        Err(err) => {
            tracing::error!(error = ?err, "scheduled script groups after one-dragon failed")
        }
    }
}

fn xml_escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn trigger_xml(time: &str) -> String {
    format!(
        r#"  <Triggers>
    <CalendarTrigger>
      <StartBoundary>2026-01-01T{time}:00</StartBoundary>
      <Enabled>true</Enabled>
      <ScheduleByDay>
        <DaysInterval>1</DaysInterval>
      </ScheduleByDay>
    </CalendarTrigger>
  </Triggers>"#
    )
}

fn principal_xml(sid: &str) -> String {
    format!(
        r#"  <Principals>
    <Principal id="User">
      <UserId>{}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>"#,
        xml_escape(sid)
    )
}

fn task_xml(description: &str, time: &str, sid: &str, command: &str, arguments: &str) -> String {
    format!(
        r#"<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>{}</Description>
  </RegistrationInfo>
{}
{}
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <StartWhenAvailable>true</StartWhenAvailable>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>4</Priority>
  </Settings>
  <Actions Context="User">
    <Exec>
      <Command>{}</Command>
      <Arguments>{}</Arguments>
    </Exec>
  </Actions>
</Task>
"#,
        xml_escape(description),
        trigger_xml(time),
        principal_xml(sid),
        xml_escape(command),
        xml_escape(arguments)
    )
}

fn launch_task_xml(sid: &str, exe: &str, time: &str) -> String {
    let command = format!("\"{exe}\"");
    task_xml(
        "Starts Travel Log and BetterGI every day.",
        time,
        sid,
        &command,
        &format!("--autostart {DAILY_FLAG}"),
    )
}

fn shutdown_task_xml(sid: &str, exe: &str, time: &str) -> String {
    let command = format!("\"{exe}\"");
    task_xml(
        "Runs Travel Log's daily shutdown after the daily automation.",
        time,
        sid,
        &command,
        &format!("--autostart {SHUTDOWN_FLAG}"),
    )
}

fn utf16(text: &str) -> Vec<u8> {
    let mut bytes = vec![0xFF, 0xFE];
    for unit in text.encode_utf16() {
        bytes.extend_from_slice(&unit.to_le_bytes());
    }
    bytes
}

#[cfg(windows)]
fn sync_tasks(app: &AppHandle, config: &ScheduleConfig) -> Result<(), SnapshotError> {
    use std::fs;
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    use std::time::{SystemTime, UNIX_EPOCH};

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    if !crate::win::grant::elevated() {
        return Err(SnapshotError::Schedule(
            "administrator rights are required to change scheduled tasks".to_owned(),
        ));
    }
    if config.launch_enabled || config.shutdown_enabled {
        use crate::capture::grant::{Grant, State};
        // This command already runs elevated, so `grant.protected()` would
        // test this administrator's own write rights and always fail; as in
        // elevation_status, the elevated grant's existing state stands for it.
        let ready = Grant::for_app(&app.config().identifier)
            .is_some_and(|grant| matches!(grant.state(), Ok(State::Ready | State::Outdated)));
        if !ready {
            return Err(SnapshotError::Schedule(
                "enable 'Always run as administrator' before using scheduled tasks".to_owned(),
            ));
        }
    }
    let sid =
        crate::win::grant::user_sid().map_err(|err| SnapshotError::Schedule(err.to_string()))?;
    let identifier = &app.config().identifier;
    let start_name = format!(r"\Moongazer\{identifier} {sid} daily start");
    let shutdown_name = format!(r"\Moongazer\{identifier} {sid} daily shutdown");
    let schtasks =
        crate::win::grant::schtasks().map_err(|err| SnapshotError::Schedule(err.to_string()))?;

    let run = |args: &[String]| -> Result<(), SnapshotError> {
        let output = Command::new(&schtasks)
            .args(args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|err| SnapshotError::Schedule(err.to_string()))?;
        if !output.status.success() {
            let detail = String::from_utf8_lossy(&output.stderr).trim().to_owned();
            return Err(SnapshotError::Schedule(if detail.is_empty() {
                format!("schtasks failed: {}", output.status)
            } else {
                detail
            }));
        }
        Ok(())
    };
    let exists = |name: &str| -> bool {
        Command::new(&schtasks)
            .args(["/Query", "/TN", name])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .is_ok_and(|status| status.success())
    };
    let remove = |name: &str| -> Result<(), SnapshotError> {
        if !exists(name) {
            return Ok(());
        }
        run(&[
            "/Delete".to_owned(),
            "/TN".to_owned(),
            name.to_owned(),
            "/F".to_owned(),
        ])
    };
    let create = |name: &str, xml: &str| -> Result<(), SnapshotError> {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |duration| duration.as_nanos());
        let path =
            std::env::temp_dir().join(format!("moongazer-task-{}-{stamp}.xml", std::process::id()));
        fs::write(&path, utf16(xml)).map_err(|err| SnapshotError::Schedule(err.to_string()))?;
        let result = run(&[
            "/Create".to_owned(),
            "/TN".to_owned(),
            name.to_owned(),
            "/XML".to_owned(),
            path.to_string_lossy().into_owned(),
            "/F".to_owned(),
        ]);
        let _ = fs::remove_file(&path);
        result
    };

    // The task must start the user's desktop executable, not the elevated copy
    // under Program Files that is running this process: that copy can vanish
    // when elevation is turned off.
    let exe = crate::portable::app_exe().map_err(|err| SnapshotError::Schedule(err.to_string()))?;
    let exe = exe.to_string_lossy();
    if config.launch_enabled {
        let xml = launch_task_xml(&sid, &exe, &config.launch_time);
        create(&start_name, &xml)?;
    } else {
        remove(&start_name)?;
    }
    if config.shutdown_enabled {
        let xml = shutdown_task_xml(&sid, &exe, &config.shutdown_time);
        create(&shutdown_name, &xml)?;
    } else {
        remove(&shutdown_name)?;
    }
    Ok(())
}

#[cfg(not(windows))]
fn sync_tasks(_app: &AppHandle, config: &ScheduleConfig) -> Result<(), SnapshotError> {
    if config.launch_enabled || config.shutdown_enabled {
        return Err(SnapshotError::Schedule(
            "scheduled tasks are only supported on Windows".to_owned(),
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn times_are_normalized_and_rejected_outside_the_day() {
        assert_eq!(normalize_time("9:05", "09:00").unwrap(), "09:05");
        assert_eq!(normalize_time(" 23:59 ", "23:00").unwrap(), "23:59");
        assert_eq!(normalize_time("", "23:00").unwrap(), "23:00");
        for bad in ["24:00", "9:60", "9", "09:05:00", "ab:cd", "-1:00"] {
            assert!(normalize_time(bad, "09:00").is_err(), "{bad}");
        }
    }

    #[test]
    fn groups_are_trimmed_and_deduplicated() {
        let config = ScheduleConfig {
            launch_enabled: true,
            launch_time: "9:05".to_owned(),
            groups: vec![
                " group a ".to_owned(),
                String::new(),
                "group b".to_owned(),
                "group a".to_owned(),
            ],
            shutdown_enabled: true,
            shutdown_time: "12:59".to_owned(),
            ..Default::default()
        };
        let normalized = normalize(config).unwrap();
        assert_eq!(normalized.launch_time, "09:05");
        assert_eq!(normalized.groups, vec!["group a", "group b"]);
        let ordered = normalize(ScheduleConfig {
            groups: vec!["third".to_owned(), "first".to_owned(), "second".to_owned()],
            ..Default::default()
        })
        .unwrap();
        assert_eq!(ordered.groups, vec!["third", "first", "second"]);
    }

    #[test]
    fn the_daily_flags_are_recognized_anywhere() {
        assert!(launched(["app.exe", "--autostart", DAILY_FLAG]));
        assert!(launched([DAILY_FLAG]));
        assert!(!launched(["app.exe", "--autostart"]));
    }

    #[test]
    fn the_launch_task_starts_the_app_into_the_tray() {
        let xml = launch_task_xml("S-1-5-21-1", r"C:\Apps\Travel Log.exe", "09:05");
        assert!(xml.contains("<StartBoundary>2026-01-01T09:05:00</StartBoundary>"));
        assert!(xml.contains("<RunLevel>HighestAvailable</RunLevel>"));
        assert!(xml.contains("<UserId>S-1-5-21-1</UserId>"));
        assert!(xml.contains("<Command>&quot;C:\\Apps\\Travel Log.exe&quot;</Command>"));
        assert!(xml.contains(&format!("<Arguments>--autostart {DAILY_FLAG}</Arguments>")));
        // A second day's task must run while yesterday's tray instance is still alive.
        assert!(xml.contains("<MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>"));
        assert!(xml.contains("<StartWhenAvailable>true</StartWhenAvailable>"));
    }

    #[test]
    fn a_one_dragon_and_groups_can_be_saved_together_and_old_saves_load() {
        let config: ScheduleConfig = serde_json::from_str(
            r#"{"launchEnabled":true,"launchTime":"18:20","groups":["g"],"shutdownEnabled":false,"shutdownTime":"17:45"}"#,
        )
        .unwrap();
        assert_eq!(config.one_dragon, None);
        assert_eq!(config.groups, vec!["g"]);
        assert!(!config.risk_accepted);
        let normalized = normalize(ScheduleConfig {
            one_dragon: Some(" demo ".to_owned()),
            groups: vec!["g".to_owned()],
            ..Default::default()
        })
        .unwrap();
        assert_eq!(normalized.one_dragon.as_deref(), Some("demo"));
        assert_eq!(normalized.groups, vec!["g"]);
    }

    #[test]
    fn one_dragon_log_markers_are_detected() {
        let mut bytes = b"old log\n".to_vec();
        assert!(!contains_marker(&bytes, ONEDRAGON_DONE));
        bytes.extend_from_slice(format!("x {ONEDRAGON_DONE}\n").as_bytes());
        assert!(contains_marker(&bytes, ONEDRAGON_DONE));
        assert!(
            ONEDRAGON_SKIPPED
                .iter()
                .any(|marker| contains_marker(marker.as_bytes(), marker))
        );
    }

    #[test]
    fn a_marker_written_just_before_the_log_rolls_over_is_still_seen() {
        let root = tempfile::tempdir().unwrap();
        let logdir = root.path().join("log");
        std::fs::create_dir_all(&logdir).unwrap();
        let old = logdir.join("better-genshin-impact20261231.log");
        let new = logdir.join("better-genshin-impact20270101.log");
        std::fs::write(&old, b"start\n").unwrap();
        let offset = std::fs::metadata(&old).unwrap().len();
        let mut watch = LogWatch {
            dir: logdir.clone(),
            current: Some(old.clone()),
            offset,
            tail: Vec::new(),
        };
        std::fs::write(&new, b"new day\n").unwrap();
        let mut file = std::fs::OpenOptions::new().append(true).open(&old).unwrap();
        std::io::Write::write_all(&mut file, format!("{ONEDRAGON_DONE}\n").as_bytes()).unwrap();
        assert_eq!(watch.poll(), Some(OneDragonEnd::Done));
    }

    #[test]
    fn the_no_one_dragon_task_line_is_not_an_end_marker() {
        let line = "\u{6ca1}\u{6709}\u{4e00}\u{6761}\u{9f99}\u{4efb}\u{52a1}!";
        assert!(!ONEDRAGON_SKIPPED.contains(&line));
    }

    #[test]
    fn the_shutdown_flags_are_recognized_anywhere() {
        assert!(shutdown_launched(["app.exe", "--autostart", SHUTDOWN_FLAG]));
        assert!(shutdown_launched([SHUTDOWN_FLAG]));
        assert!(!shutdown_launched(["app.exe", "--autostart", DAILY_FLAG]));
    }

    #[test]
    fn the_shutdown_task_goes_through_the_app() {
        let xml = shutdown_task_xml("S-1-5-21-1", r"C:\Apps\Travel Log.exe", "12:59");
        assert!(xml.contains("<StartBoundary>2026-01-01T12:59:00</StartBoundary>"));
        assert!(xml.contains("<Command>&quot;C:\\Apps\\Travel Log.exe&quot;</Command>"));
        assert!(xml.contains(&format!(
            "<Arguments>--autostart {SHUTDOWN_FLAG}</Arguments>"
        )));
        assert!(!xml.contains("shutdown.exe"));
    }
}
