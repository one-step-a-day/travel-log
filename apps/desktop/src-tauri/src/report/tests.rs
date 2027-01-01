// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::time::UNIX_EPOCH;

use serde_json::json;
use tracing_subscriber::layer::SubscriberExt;

use super::collect::{Counted, command_told, panic_seen, ui_told};
use super::*;

const SOURCE: &str = "moongazer::made_up";

/// 2026-12-24T08:00:00Z.
fn at(seconds: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_798_099_200 + seconds)
}

fn reporter(dir: &tempfile::TempDir) -> Reporter {
    on(dir.path().join("cache/errors.json"))
}

fn on(file: PathBuf) -> Reporter {
    Reporter::new(file, true, Environment::new(true, false))
}

fn off(file: PathBuf) -> Reporter {
    Reporter::new(file, false, Environment::new(true, false))
}

fn body(reporter: &Reporter) -> serde_json::Value {
    let (body, _) = reporter.report("10.0.0").unwrap();
    serde_json::from_slice(&body).unwrap()
}

#[test]
fn a_report_counts_each_error_and_has_only_the_fields_the_server_takes() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    assert!(reporter.report("10.0.0").is_none());
    reporter.record(Level::Warn, SOURCE, "first", at(0));
    reporter.environment().capture = "pktmon-narrow".into();
    reporter.record(Level::Error, SOURCE, "second", at(1));
    reporter.environment().capture = "compatible".into();
    reporter.record(Level::Warn, SOURCE, "first", at(2));
    *reporter.environment() = Environment::new(false, true);
    reporter.record(Level::Warn, "moongazer::other", "first", at(3));
    reporter.record(Level::Panic, "src/made_up.rs:7", "panicked", at(4));
    assert_eq!(
        body(&reporter),
        json!({
            "app_version": version(),
            "os_build": "10.0.0",
            "errors": [
                {"level": "panic", "source": "src/made_up.rs:7", "message": "panicked",
                 "environment": {"capture": "none", "elevated": "no", "install": "portable"}, "count": 1, "last_at": "2026-12-24T08:00:04Z"},
                {"level": "error", "source": SOURCE, "message": "second",
                 "environment": {"capture": "pktmon-narrow", "elevated": "yes", "install": "installed"}, "count": 1, "last_at": "2026-12-24T08:00:01Z"},
                {"level": "warn", "source": "moongazer::other", "message": "first",
                 "environment": {"capture": "none", "elevated": "no", "install": "portable"}, "count": 1, "last_at": "2026-12-24T08:00:03Z"},
                {"level": "warn", "source": SOURCE, "message": "first",
                 "environment": {"capture": "compatible", "elevated": "yes", "install": "installed"}, "count": 2, "last_at": "2026-12-24T08:00:02Z"},
            ],
        })
    );
}

#[test]
fn a_report_stays_within_what_the_server_takes() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    reporter.record(
        Level::Error,
        &"\u{e9}".repeat(150),
        &"\u{957f}".repeat(600),
        at(0),
    );
    for n in 0..150 {
        reporter.record(Level::Warn, SOURCE, &format!("warning {n}"), at(n));
    }
    assert_eq!(reporter.seen().len(), MAX_KEPT);
    let often = {
        let often = &mut reporter.seen()[1];
        often.count = MAX_COUNT + 5;
        often.last_at = "2026-12-25T00:00:00Z".to_owned();
        often.message.clone()
    };
    let (body, sent) = reporter.report("10.0.0").unwrap();
    assert_eq!(sent.len(), MAX_SENT);
    assert_eq!(sent[0].level, Level::Error);
    assert_eq!(sent[0].source.chars().count(), MAX_SOURCE);
    assert_eq!(sent[0].message.chars().count(), MAX_MESSAGE);
    // The newest warnings come before older ones.
    assert_eq!((&sent[1].message, sent[1].count), (&often, MAX_COUNT));
    assert_eq!(sent[2].message, "warning 149");
    assert!(body.len() < 128 << 10);
    // The part of a count that did not fit stays for the next report.
    reporter.answered(Some(200), &sent);
    assert_eq!(reporter.seen().len(), MAX_KEPT - MAX_SENT + 1);
    let left: Vec<u64> = reporter
        .seen()
        .iter()
        .filter(|one| one.message == often)
        .map(|one| one.count)
        .collect();
    assert_eq!(left, [5]);
}

#[test]
fn a_full_list_makes_room_for_what_is_as_severe_or_more() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    let has = |message: &str| reporter.seen().iter().any(|one| one.message == message);
    reporter.record(Level::Error, SOURCE, "an old error", at(0));
    for n in 1..MAX_KEPT as u64 {
        reporter.record(Level::Warn, SOURCE, &format!("warning {n}"), at(n));
    }
    reporter.record_panic("src/made_up.rs:7", "panicked", at(200));
    assert!(has("panicked") && has("an old error") && !has("warning 1") && has("warning 2"));
    // The next run reports the crash at once.
    let kept = on(reporter.file.clone());
    assert!(kept.seen().iter().any(|one| one.level == Level::Panic));
    assert_eq!(kept.first_wait(), Duration::ZERO);
    kept.seen().retain(|one| one.level != Level::Panic);
    assert_eq!(kept.first_wait(), FIRST_REPORT);
    for n in 0..MAX_KEPT as u64 {
        reporter.record(Level::Error, SOURCE, &format!("error {n}"), at(300 + n));
    }
    reporter.record(Level::Warn, SOURCE, "a warning too many", at(500));
    assert!(has("panicked") && !has("a warning too many"));
    assert_eq!(reporter.seen().len(), MAX_KEPT);
}

#[test]
fn the_servers_answer_decides_what_is_reported_again() {
    for (status, kept) in [
        (Some(200), false),
        (Some(400), false),
        (Some(413), false),
        (Some(422), false),
        (Some(429), true),
        (Some(503), true),
        (Some(404), true),
        (Some(500), true),
        (None, true),
    ] {
        let dir = tempfile::tempdir().unwrap();
        let reporter = reporter(&dir);
        reporter.record(Level::Error, SOURCE, "in the report", at(0));
        reporter.record(Level::Error, SOURCE, "in the report", at(1));
        reporter.record(Level::Warn, SOURCE, "seen again meanwhile", at(2));
        let (_, sent) = reporter.report("10.0.0").unwrap();
        reporter.record(Level::Warn, SOURCE, "seen again meanwhile", at(3));
        reporter.answered(status, &sent);
        let counts: Vec<u64> = reporter.seen().iter().map(|one| one.count).collect();
        assert_eq!(
            counts,
            if kept { vec![2, 2] } else { vec![1] },
            "{status:?}"
        );
        // The file holds the same, for a run that ends before the next report.
        let again = on(reporter.file.clone());
        assert_eq!(*again.seen(), *reporter.seen(), "{status:?}");
    }
}

#[test]
fn kept_counts_are_this_versions_and_gone_once_turned_off() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    reporter.record(Level::Error, SOURCE, "kept", at(0));
    reporter.save();
    let file = reporter.file.clone();
    assert_eq!(on(file.clone()).seen().len(), 1);
    // Turned off, a start reads nothing and counts nothing.
    let ignoring = off(file.clone());
    ignoring.record(Level::Error, SOURCE, "never counted", at(1));
    assert!(ignoring.seen().is_empty());

    let other = fs::read_to_string(&file)
        .unwrap()
        .replace(version(), "0.0.0-other");
    fs::write(&file, other).unwrap();
    assert!(on(file.clone()).seen().is_empty());
    fs::write(&file, "not JSON").unwrap();
    assert!(on(file.clone()).seen().is_empty());
    let without_environment = json!({"version": version(), "errors": [{"level": "error",
        "source": SOURCE, "message": "kept", "count": 1, "last_at": "2026-12-24T08:00:00Z"}]});
    fs::write(&file, without_environment.to_string()).unwrap();
    assert!(on(file.clone()).seen().is_empty());

    reporter.set_on(false);
    assert!(!file.exists());
    reporter.record(Level::Error, SOURCE, "never counted", at(2));
    assert!(reporter.report("10.0.0").is_none());
    reporter.set_on(true);
    reporter.record(Level::Error, SOURCE, "counted again", at(3));
    assert_eq!(reporter.seen().len(), 1);

    // An answer that comes once it is off brings nothing back.
    let (_, sent) = reporter.report("10.0.0").unwrap();
    reporter.set_on(false);
    reporter.answered(None, &sent);
    assert!(reporter.seen().is_empty() && !file.exists());
}

#[test]
fn it_is_off_until_turned_on_and_off_without_the_database() {
    let dir = tempfile::tempdir().unwrap();
    let storage = Storage::open(dir.path().to_owned());
    assert!(!chosen(&storage).unwrap());
    storage.set_setting(SETTING, "true").unwrap();
    assert!(chosen(&storage).unwrap());
    storage.set_setting(SETTING, "false").unwrap();
    assert!(!chosen(&storage).unwrap());

    // A folder where the database should be.
    let broken = tempfile::tempdir().unwrap();
    fs::create_dir(broken.path().join("moongazer.db")).unwrap();
    assert!(chosen(&Storage::open(broken.path().to_owned())).is_err());
    // That run keeps the counts of the one before for the next.
    let before = reporter(&broken);
    before.record_panic("src/made_up.rs:7", "panicked", at(0));
    off(before.file.clone()).save();
    assert_eq!(on(before.file.clone()).seen().len(), 1);
}

#[test]
fn a_kernel_release_keeps_only_its_numbers() {
    assert_eq!(kernel("6.8.0-45-generic\n"), "Linux 6.8.0");
    assert_eq!(kernel("6.12.9-made-up-name"), "Linux 6.12.9");
    assert_eq!(kernel(""), "Linux");
}

#[test]
fn this_pcs_system_version_fits_the_report() {
    let build = os_build();
    assert!((1..=64).contains(&build.chars().count()));
}

/// Made up: a nickname in Chinese, a UID, a Windows user and a wish history link.
const NICKNAME: &str = "\u{865a}\u{6784}\u{7684}\u{6635}\u{79f0}";
const UID: &str = "123456789";
const USER: &str = "made-up-user";
const LINK: &str = concat!(
    "https://made-up.example/wish/log?auth",
    "key=made%2Bup%2Bkey&uid=123456789"
);

/// What a report holds of what `logs` logs.
fn reported(reporter: &'static OnceLock<Reporter>, logs: impl FnOnce()) -> serde_json::Value {
    let file = std::env::temp_dir().join("moongazer-made-up/errors.json");
    let seen = reporter.get_or_init(|| on(file));
    let subscriber = tracing_subscriber::registry().with(Counted(reporter));
    tracing::subscriber::with_default(subscriber, logs);
    let (body, _) = seen.report("10.0.0").unwrap();
    let text = String::from_utf8(body).unwrap();
    for told in [NICKNAME, UID, USER, "key=", "made%2Bup"] {
        assert!(!text.contains(told), "{told}");
    }
    serde_json::from_str(&text).unwrap()
}

#[test]
fn the_apps_warnings_and_errors_are_reported_scrubbed() {
    static REPORTER: OnceLock<Reporter> = OnceLock::new();
    let body = reported(&REPORTER, || {
        let error = format!(r"opening C:\Users\{USER}\{NICKNAME}.json: denied (os error 5)");
        tracing::warn!(
            target: "moongazer::made_up",
            error = %error,
            uid = 123_456_789_u64,
            waited_ms = 250,
            "account {UID} of {NICKNAME} not read"
        );
        for _ in 0..2 {
            tracing::error!(target: "storage", link = LINK, again = true, "made-up error");
        }
        // Not the app's own, or not an error.
        tracing::error!(target: "reqwest::made_up", "another crate's error");
        tracing::error!(target: "log", "a bridged error");
        tracing::error!(target: "moongazer_made_up", "another crate's error");
        tracing::info!(target: "moongazer::made_up", "made-up news");
    });
    let errors: Vec<(&str, &str, u64)> = body["errors"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| {
            (
                one["level"].as_str().unwrap(),
                one["message"].as_str().unwrap(),
                one["count"].as_u64().unwrap(),
            )
        })
        .collect();
    assert_eq!(
        errors,
        [
            (
                "error",
                r#"made-up error link="https://made-up.example/..." again=true"#,
                2
            ),
            (
                "warn",
                "account <n> of not read error=opening <path>: denied (os error 5)",
                1
            ),
        ]
    );
    let source = body["errors"][1]["source"].as_str().unwrap();
    assert!(source.starts_with("moongazer::made_up:"), "{source}");
}

#[test]
fn an_exit_code_is_reported_and_other_numbers_are_not() {
    static REPORTER: OnceLock<Reporter> = OnceLock::new();
    let body = reported(&REPORTER, || {
        for waited_ms in 0..3_u64 {
            tracing::warn!(
                target: "moongazer::made_up",
                exit_code = Some(format!("{:#x}", 0xc000_0005_u32)),
                protocol = %6_u32,
                waited_ms,
                "went away"
            );
        }
    });
    let errors = body["errors"].as_array().unwrap();
    assert_eq!(errors.len(), 1);
    assert_eq!(errors[0]["count"], 3);
    assert_eq!(
        errors[0]["message"],
        r#"went away exit_code="0xc0000005" protocol=6"#
    );
}

/// What the page's V8 gives of an error, with a made-up player's data wherever it could be.
fn thrown() -> (String, String) {
    let message = format!(
        "SyntaxError: Unexpected token 'x', ...\"{{\"nickname\":\"{USER}\",\"uid\":{UID}x\"... \
         is not valid JSON at C:\\Users\\{USER}\\{NICKNAME}"
    );
    let stack = format!(
        "{message}\n    at JSON.parse (<anonymous>)\n    \
         at Bn (http://tauri.localhost/assets/index-Ab12Cd34.js:1:2869346)\n    \
         at async http://tauri.localhost/assets/gearWorker-made_up-long-name_1234.js:21:7"
    );
    (message, stack)
}

#[test]
fn an_error_of_the_page_is_reported_with_its_places_and_none_of_the_players_data() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    let (message, stack) = thrown();
    for _ in 0..3 {
        ui_error(Some(&reporter), Level::Error, ui_told(&message, &stack));
    }
    let body = body(&reporter);
    let errors = body["errors"].as_array().unwrap();
    assert_eq!(errors.len(), 1);
    let error = &errors[0];
    assert_eq!(error["level"], "error");
    assert_eq!(error["count"], 3);
    // All the digits of a column, though a UID of as many would go.
    assert_eq!(error["source"], "ui:index-Ab12Cd34.js:1:2869346");
    assert_eq!(
        error["message"],
        "SyntaxError: Unexpected token 'x', ...<text>... is not valid JSON at <path> \
         at gearWorker-made_up-long-name_1234.js:21:7"
    );

    // Off, it counts none; without a device ID there is nothing to count in.
    reporter.set_on(false);
    ui_error(Some(&reporter), Level::Error, ui_told(&message, &stack));
    ui_error(None, Level::Error, ui_told(&message, &stack));
    assert!(reporter.seen().is_empty());
}

#[test]
fn a_failed_command_is_a_warning_with_its_name_and_error() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    let failed = |command, message: &str| {
        let told = command_told(command, message);
        ui_error(Some(&reporter), Level::Warn, told);
    };
    let path = format!(r"C:\Users\{USER}\{NICKNAME}");
    failed(
        "move_data_dir",
        &format!("failed: moving {path}: denied (os error 5)"),
    );
    failed(
        "snapshot_export",
        &format!(r#"storage: invalid type: string "{USER}", expected u64"#),
    );
    let body = body(&reporter);
    let told: Vec<[&str; 3]> = body["errors"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| ["level", "source", "message"].map(|field| one[field].as_str().unwrap()))
        .collect();
    let moved = "failed: moving <path>: denied (os error 5)";
    let read = "storage: invalid type: string <text>, expected u64";
    assert!(
        told.contains(&["warn", "ui:command:move_data_dir", moved]),
        "{told:?}"
    );
    assert!(
        told.contains(&["warn", "ui:command:snapshot_export", read]),
        "{told:?}"
    );
}

#[test]
fn an_error_of_the_page_is_logged_scrubbed_and_once() {
    let (message, stack) = thrown();
    let log = crate::logging::logged(|| {
        // Two that take turns.
        for n in 0..6 {
            let told = ui_told(&format!("Logged{}{message}", n % 2), &stack);
            ui_error(None, Level::Error, told);
        }
    });
    for n in 0..2 {
        let line = format!("ERROR ui: Logged{n}SyntaxError");
        assert_eq!(log.matches(&line).count(), 1, "{log}");
    }
    assert!(log.contains("(ui:index-Ab12Cd34.js:1:2869346)"), "{log}");
    for told in [NICKNAME, UID, USER] {
        assert!(!log.contains(told), "{told}");
    }
}

#[test]
fn an_error_of_the_page_without_words_or_places_is_still_one() {
    assert_eq!(ui_told("", ""), ("ui:unknown".into(), "error".into()));
    assert_eq!(
        ui_told(
            NICKNAME,
            "at a (made-up:1:2)\nat http://b/c.js:x:1\nat http://b/c.js:1:2:3"
        ),
        ("ui:unknown".into(), "error".into())
    );
    // A stack too long for a report ends with a whole place.
    let stack = "at http://b/index-Ab12Cd34.js:1:2869346\n".repeat(40);
    let (_, told) = ui_told("made up", &stack);
    assert!((MAX_MESSAGE - 40..=MAX_MESSAGE).contains(&told.len()));
    assert!(told.ends_with(" at index-Ab12Cd34.js:1:2869346"), "{told}");
    // Long words leave room for the stack.
    let (_, told) = ui_told(
        &"word ".repeat(200),
        "at http://b/a.js:1:2\nat http://b/c.js:3:4",
    );
    assert!(told.len() < 250 && told.ends_with(" at c.js:3:4"), "{told}");
    // As WebKit on Linux writes it.
    let (source, _) = ui_told("made up", "a@tauri://localhost/assets/index-a.js:1:23");
    assert_eq!(source, "ui:index-a.js:1:23");
}

#[test]
fn of_an_upstream_error_only_the_place_is_reported() {
    static REPORTER: OnceLock<Reporter> = OnceLock::new();
    let body = reported(&REPORTER, || {
        tracing::error!(target: "teyvatme_core::made_up", uid = UID, "{NICKNAME} of {USER}");
        tracing::warn!(target: "teyvatme_core::made_up", "an upstream warning");
        tracing::warn!(target: "moongazer::made_up", "so that there is a report");
    });
    let errors = body["errors"].as_array().unwrap();
    assert_eq!(errors.len(), 2);
    assert_eq!(errors[0]["message"], "upstream error");
    let source = errors[0]["source"].as_str().unwrap();
    assert!(source.starts_with("teyvatme_core::made_up:"), "{source}");
}

#[test]
fn what_is_logged_while_a_panic_unwinds_is_the_panics() {
    struct Logs;
    impl Drop for Logs {
        fn drop(&mut self) {
            tracing::error!(target: "moongazer::made_up", "logged while unwinding");
        }
    }
    static REPORTER: OnceLock<Reporter> = OnceLock::new();
    let body = reported(&REPORTER, || {
        let unwound = std::panic::catch_unwind(|| {
            let _logs = Logs;
            panic!("made-up panic");
        });
        assert!(unwound.is_err());
        tracing::warn!(target: "moongazer::made_up", "logged afterwards");
    });
    assert_eq!(body["errors"].as_array().unwrap().len(), 1);
    assert_eq!(body["errors"][0]["message"], "logged afterwards");
}

#[test]
fn a_panic_says_what_it_said_only_in_the_apps_own_code() {
    let own = r"apps\desktop\src-tauri\src\capture\made_up.rs";
    assert_eq!(
        panic_seen(own, 7, &format!("index {UID} is out of range")),
        (
            "src-tauri/src/capture/made_up.rs:7".to_owned(),
            "index <n> is out of range".to_owned()
        )
    );
    assert_eq!(panic_seen("src/made_up.rs", 7, "").1, "panicked");
    assert_eq!(panic_seen(own, 7, NICKNAME).1, "panicked");
    // This file is named as the app's own are.
    assert_eq!(panic_seen(file!(), 7, "made-up").1, "made-up");
    for other in [
        format!(r"C:\Users\{USER}\.cargo\git\checkouts\made-up-1a2b\3c4d\core\src\lib.rs"),
        format!("/home/{USER}/.cargo/registry/src/made-up-1a2b/made-up-1.0.0/src/lib.rs"),
        "/rustc/made-up/library/core/src/option.rs".to_owned(),
    ] {
        let (source, message) = panic_seen(&other, 9, &format!("account {UID}"));
        assert!(source.ends_with("/src/lib.rs:9") || source.ends_with("/src/option.rs:9"));
        assert!(!source.contains(USER), "{source}");
        assert_eq!(message, "panicked");
    }
}

#[test]
fn a_panic_is_kept_at_once_and_does_not_wait_for_the_lock() {
    let dir = tempfile::tempdir().unwrap();
    let reporter = reporter(&dir);
    reporter.record_panic("src/made_up.rs:7", "panicked", at(0));
    let kept = on(reporter.file.clone());
    assert_eq!(kept.seen()[0].level, Level::Panic);
    let held = reporter.seen();
    reporter.record_panic("src/made_up.rs:8", "panicked", at(1));
    assert_eq!(held.len(), 1);
}
