// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Where the errors of a report come from: the warnings and errors the app's own code logs,
//! as the log has them, its panics, and what the page did not handle.

use std::fmt::{self, Write as _};
use std::panic::PanicHookInfo;
use std::sync::OnceLock;
use std::time::SystemTime;

use tracing::field::{Field, Visit};
use tracing::{Event, Subscriber};
use tracing_subscriber::layer::{Context, Layer};

use super::scrub::scrub;
use super::{Level, MAX_MESSAGE, REPORTER, Reporter, clip};

/// The workspace's crates. What any other crate logs is its own to word.
const OWN: [&str; 3] = ["moongazer", "account", "storage"];
/// Teyvat.me Capture's crates name account data in what they log: of their errors a report
/// tells only where each was.
const UPSTREAM: &str = "teyvatme";
/// Of what an error of the page says, in characters: the rest of the message is its stack.
const MAX_UI_SAID: usize = 200;

/// Counts what the app logs, for the log's subscriber.
pub fn layer<S: Subscriber>() -> impl Layer<S> {
    Counted(&REPORTER)
}

pub(super) struct Counted(pub(super) &'static OnceLock<Reporter>);

impl<S: Subscriber> Layer<S> for Counted {
    fn on_event(&self, event: &Event<'_>, _: Context<'_, S>) {
        // What the panic hook logs is the panic, which `panicked` counts.
        if std::thread::panicking() {
            return;
        }
        let Some(reporter) = self.0.get().filter(|reporter| reporter.on()) else {
            return;
        };
        let meta = event.metadata();
        let target = meta.target();
        let own = OWN.iter().any(|name| {
            let inside = target.strip_prefix(name);
            inside.is_some_and(|rest| rest.is_empty() || rest.starts_with("::"))
        });
        let (level, message) = match *meta.level() {
            tracing::Level::ERROR if target.starts_with(UPSTREAM) => {
                (Level::Error, "upstream error".to_owned())
            }
            tracing::Level::ERROR if own => (Level::Error, said(event)),
            tracing::Level::WARN if own => (Level::Warn, said(event)),
            _ => return,
        };
        let source = format!("{target}:{}", meta.line().unwrap_or(0));
        reporter.record(level, &source, &message, SystemTime::now());
    }
}

/// The event as its line in the log reads, scrubbed.
fn said(event: &Event<'_>) -> String {
    let mut line = Line(String::new());
    event.record(&mut line);
    scrub(&line.0)
}

/// Without the event's numbers: a count, a size or a duration differs from one time to the
/// next, and would make an error of its own of every time. A number that tells what went
/// wrong, such as an exit code, is logged as text (with `%`) and stays.
struct Line(String);

impl Line {
    fn field(&mut self, field: &Field, value: fmt::Arguments<'_>) {
        if !self.0.is_empty() {
            self.0.push(' ');
        }
        if field.name() != "message" {
            self.0.push_str(field.name());
            self.0.push('=');
        }
        // Writing to a String does not fail.
        let _ = self.0.write_fmt(value);
    }
}

impl Visit for Line {
    fn record_debug(&mut self, field: &Field, value: &dyn fmt::Debug) {
        self.field(field, format_args!("{value:?}"));
    }

    /// In quotes as the log has it, but with nothing escaped: `scrub` knows a line's end or a
    /// letter by itself, not by its escape.
    fn record_str(&mut self, field: &Field, value: &str) {
        self.field(field, format_args!("\"{value}\""));
    }

    fn record_f64(&mut self, _: &Field, _: f64) {}
    fn record_i64(&mut self, _: &Field, _: i64) {}
    fn record_u64(&mut self, _: &Field, _: u64) {}
    fn record_i128(&mut self, _: &Field, _: i128) {}
    fn record_u128(&mut self, _: &Field, _: u128) {}
}

/// Counts a panic. For the panic hook, before it ends the app.
pub fn panicked(info: &PanicHookInfo<'_>) {
    let Some(reporter) = REPORTER.get() else {
        return;
    };
    let (source, message) = panic_told(info);
    reporter.record_panic(&source, &message, SystemTime::now());
}

/// Where a panic was and what it said, as a report has them.
pub fn panic_told(info: &PanicHookInfo<'_>) -> (String, String) {
    let (file, line) = info.location().map_or(("", 0), |at| (at.file(), at.line()));
    panic_seen(file, line, info.payload_as_str().unwrap_or(""))
}

/// Where a panic was, and what it said if the app's own code said it: a dependency's words
/// may hold anything, and Teyvat.me Capture's the account's data. The compiler names the
/// workspace's files from the workspace's root and any other crate's by its full path on
/// the build machine, of which only the end is kept.
pub(super) fn panic_seen(file: &str, line: u32, payload: &str) -> (String, String) {
    let parts: Vec<&str> = file.split(['/', '\\']).collect();
    let end = parts[parts.len().saturating_sub(4)..].join("/");
    let own = !file.starts_with(['/', '\\']) && file.chars().nth(1) != Some(':');
    let said = if own { scrub(payload) } else { String::new() };
    let message = if said.is_empty() {
        "panicked".to_owned()
    } else {
        said
    };
    (format!("{end}:{line}"), message)
}

/// Where an error the page did not handle was ("ui:index-Ab12Cd34.js:1:23456"), and what it
/// said with the rest of its stack. tools/locate.mjs finds the source of such a place.
pub(super) fn ui_told(message: &str, stack: &str) -> (String, String) {
    let mut places = stack.lines().filter_map(place);
    let source = format!("ui:{}", places.next().unwrap_or("unknown"));
    let mut told = clip(&unquoted(message), MAX_UI_SAID).to_owned();
    for place in places {
        // Whole ones only: cut short, a column is another place.
        if told.len() + " at ".len() + place.len() > MAX_MESSAGE {
            break;
        }
        told.push_str(" at ");
        told.push_str(place);
    }
    (source, told)
}

/// "index-Ab12Cd34.js:1:23456" of a stack's line that ends in a script's address and place,
/// "at name (http://tauri.localhost/assets/index-Ab12Cd34.js:1:23456)". Nothing else of the
/// stack is told, and this not scrubbed: a column can have as many digits as a UID.
fn place(line: &str) -> Option<&str> {
    let place = line.trim_end_matches(')').rsplit('/').next()?;
    let mut parts = place.split(':');
    let (name, kind) = parts.next()?.rsplit_once('.')?;
    let named = matches!(kind, "js" | "ts" | "tsx")
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c));
    let mut number = || {
        parts.next().is_some_and(|part| {
            !part.is_empty() && part.len() <= 8 && part.bytes().all(|b| b.is_ascii_digit())
        })
    };
    (named && number() && number() && parts.next().is_none()).then_some(place)
}

/// The same of a command that failed: "ui:command:save_tasks_data", and its error.
pub(super) fn command_told(command: &str, message: &str) -> (String, String) {
    (format!("ui:command:{command}"), unquoted(message))
}

/// Scrubbed, and without what is in quotes: JSON.parse and serde quote the text they could
/// not read, which may be the account's.
fn unquoted(message: &str) -> String {
    let said = match (message.find('"'), message.rfind('"')) {
        (Some(start), Some(end)) if start < end => scrub(&format!(
            "{}<text>{}",
            &message[..start],
            &message[end + 1..]
        )),
        _ => scrub(message),
    };
    if said.is_empty() {
        "error".to_owned()
    } else {
        said
    }
}
