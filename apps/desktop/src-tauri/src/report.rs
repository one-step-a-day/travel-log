// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The bag statistics report's file. The page hands over the report's HTML
//! with placeholders; this fills them with the art built into the exe and the
//! item icons of the report project's icon library, writes the file to the
//! desktop and opens it.
//!
//! Fork addition: the icon library is the report project's, read from disk.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use base64::Engine as _;
use base64::prelude::BASE64_STANDARD;
use serde::Serialize;
use tauri::{AppHandle, Manager};

include!(concat!(env!("OUT_DIR"), "/report_assets.rs"));

/// The report project, whose icon library holds the item icons.
const PROJECT: &str = r"D:\WorkBuddyData\原神背包材料统计";

/// The icon library's folders, in the order an item's icon is looked for.
const ICON_DIRS: [&str; 7] = [
    "outputs/icon_db/atlas/食材",
    "outputs/icon_db/atlas/材料",
    "outputs/icon_db/atlas/特产",
    "outputs/icon_db/atlas/食物",
    "outputs/icon_db/atlas/_补齐",
    "outputs/icon_db/official_plate",
    "outputs/icon_db/official",
];

/// The account's active days at a known date; the page adds the days since.
#[derive(Debug, Serialize)]
pub struct Baseline {
    pub date: String,
    pub value: i64,
}

/// The report project's note of the account's active days, if it has one.
#[tauri::command]
pub fn bagstat_report_baseline() -> Option<Baseline> {
    let text =
        std::fs::read_to_string(Path::new(PROJECT).join("work/player_baseline.json")).ok()?;
    let json: serde_json::Value = serde_json::from_str(&text).ok()?;
    let days = json.get("activeDays")?;
    Some(Baseline {
        date: days.get("date")?.as_str()?.to_owned(),
        value: days.get("value")?.as_i64()?,
    })
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum ReportError {
    Save(String),
}

/// The report as written.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Written {
    pub path: String,
    /// Items whose icon the library does not hold.
    pub missing_icons: usize,
}

/// Writes the report to the desktop under `file_name` and opens it.
#[tauri::command]
pub async fn export_bagstat_report(
    app: AppHandle,
    html: String,
    file_name: String,
) -> Result<Written, ReportError> {
    let (text, missing_icons) = expand(&html);
    let dir = app
        .path()
        .desktop_dir()
        .map_err(|err| ReportError::Save(err.to_string()))?;
    let path = dir.join(file_name);
    std::fs::write(&path, text).map_err(|err| ReportError::Save(err.to_string()))?;
    // The file is written either way; without a browser to open it the page
    // still says where it is.
    if let Err(err) = tauri_plugin_opener::open_path(&path, None::<&str>) {
        tracing::warn!(error = %err, "the report could not be opened");
    }
    tracing::info!(path = %path.display(), missing_icons, "bag statistics report written");
    Ok(Written {
        path: path.display().to_string(),
        missing_icons,
    })
}

/// The HTML with every placeholder filled in, and how many items had no icon.
fn expand(html: &str) -> (String, usize) {
    let mut icons: HashMap<String, Option<String>> = HashMap::new();
    let mut missing = 0;
    let mut out = String::with_capacity(html.len() * 2);
    let mut rest = html;
    while let Some(start) = rest.find("{{") {
        out.push_str(&rest[..start]);
        rest = &rest[start..];
        let Some(end) = rest.find("}}") else {
            break;
        };
        let inner = &rest[2..end];
        rest = &rest[end + 2..];
        out.push_str(&fill(inner, &mut icons, &mut missing));
    }
    out.push_str(rest);
    (out, missing)
}

/// What one placeholder stands for. An unknown one, or art that is not there,
/// leaves nothing behind: a missing picture is better than a wrong one.
fn fill(inner: &str, icons: &mut HashMap<String, Option<String>>, missing: &mut usize) -> String {
    let (kind, arg) = inner.split_once(':').unwrap_or((inner, ""));
    let mut parts = arg.split('|');
    let key = parts.next().unwrap_or_default();
    let alt = parts.next().unwrap_or_default();
    let title = parts.next().unwrap_or_default();
    match kind {
        "PAPER" => asset("paper").map(data_uri).unwrap_or_default(),
        "HERO" => {
            let index = arg.parse::<u32>().unwrap_or_default();
            asset(&format!("hero/hdr_a{index:02}"))
                .map(data_uri)
                .unwrap_or_default()
        }
        "SECBG" => match asset(&format!("secbg/{arg}")) {
            Some(bytes) => format!("url({})", data_uri(bytes)),
            None => "none".to_owned(),
        },
        "ART" => picture("cava", asset(&format!("char/{key}")), alt, alt),
        "SIGIL" => picture("csub-ico", asset(&format!("sigil/{key}")), alt, alt),
        "CHEF" => match chef_art(key) {
            Some((class, bytes)) => picture(class, Some(bytes), alt, title),
            None => String::new(),
        },
        "CHEFCLASS" => {
            if chef_art(key).is_some() {
                " chefcard".to_owned()
            } else {
                String::new()
            }
        }
        "ICON" => icon(arg, icons, missing),
        _ => String::new(),
    }
}

/// A chef's sticker, or the avatar that stands in for one, with the class
/// that tells the two apart.
fn chef_art(key: &str) -> Option<(&'static str, &'static [u8])> {
    match asset(&format!("chef/{key}")) {
        Some(bytes) => Some(("badge-chef", bytes)),
        None => asset(&format!("chef-fallback/{key}")).map(|bytes| ("badge-chef fb", bytes)),
    }
}

fn asset(key: &str) -> Option<&'static [u8]> {
    REPORT_ASSETS
        .iter()
        .find(|(name, _)| *name == key)
        .map(|(_, bytes)| *bytes)
}

fn data_uri(bytes: &[u8]) -> String {
    format!("data:image/png;base64,{}", BASE64_STANDARD.encode(bytes))
}

/// An image tag, or nothing when there is no picture.
fn picture(class: &str, bytes: Option<&[u8]>, alt: &str, title: &str) -> String {
    let Some(bytes) = bytes else {
        return String::new();
    };
    format!(
        "<img class=\"{class}\" src=\"{}\" alt=\"{}\" title=\"{}\">",
        data_uri(bytes),
        escape(alt),
        escape(title)
    )
}

/// An item's icon from the icon library, or nothing when it holds none.
fn icon(name: &str, icons: &mut HashMap<String, Option<String>>, missing: &mut usize) -> String {
    let uri = match icons.get(name) {
        Some(uri) => uri.clone(),
        None => {
            let found = ICON_DIRS.iter().find_map(|dir| {
                let path: PathBuf = Path::new(PROJECT).join(dir).join(format!("{name}.png"));
                std::fs::read(path).ok().map(|bytes| data_uri(&bytes))
            });
            if found.is_none() {
                *missing += 1;
            }
            icons.insert(name.to_owned(), found.clone());
            found
        }
    };
    match uri {
        Some(uri) => format!(
            "<img src=\"{uri}\" alt=\"{}\" loading=\"lazy\">",
            escape(name)
        ),
        None => String::new(),
    }
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bundled_art_is_all_there() {
        for key in [
            "paper",
            "hero/hdr_a01",
            "hero/hdr_a18",
            "secbg/develop",
            "secbg/food-raw",
            "char/aether",
            "chef/Sandrone",
            "sigil/mondstadt",
        ] {
            assert!(asset(key).is_some(), "{key} is missing");
        }
    }

    /// The bundled art always becomes a picture; art that is not bundled, and
    /// an item the icon library lacks, leave nothing rather than a wrong one.
    #[test]
    fn placeholders_become_pictures_or_nothing() {
        let html = concat!(
            "url(\"{{PAPER}}\"){{HERO:17}}--secbg:{{SECBG:develop}}--secbg:{{SECBG:none}}",
            "{{ART:aether|空}}{{SIGIL:mondstadt|蒙德}}",
            "<div class=\"card{{CHEFCLASS:Sandrone}}\">{{CHEF:Sandrone|桑多涅|桑多涅 的特色料理}}</div>",
            "<div class=\"card{{CHEFCLASS:Xiangling}}\">{{CHEF:Xiangling|香菱|香菱 的特色料理}}</div>",
            "<span class=\"cico\">{{ICON:__no_such_item__}}</span>",
        );
        let (text, missing) = expand(html);
        assert_eq!(missing, 1);
        assert!(text.starts_with("url(\"data:image/png;base64,"));
        assert!(text.contains("--secbg:url(data:image/png;base64,"));
        assert!(text.contains("--secbg:none"));
        assert!(text.contains("<img class=\"cava\" src=\"data:image/png;base64,"));
        assert!(text.contains("alt=\"空\" title=\"空\""));
        assert!(text.contains("<img class=\"csub-ico\""));
        assert!(text.contains("<div class=\"card chefcard\"><img class=\"badge-chef\" src="));
        assert!(text.contains("title=\"桑多涅 的特色料理\""));
        // A chef with no art keeps the plain card.
        assert!(text.contains("<div class=\"card\"></div>"));
        assert!(text.contains("<span class=\"cico\"></span>"));
        assert!(!text.contains("{{"));
        assert!(!text.contains("Xiangling"));
    }
}
