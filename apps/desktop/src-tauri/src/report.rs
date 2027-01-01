// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The bag statistics report's file. The page hands over the report's HTML
//! with placeholders; this fills them with the art and the item icons built
//! into the exe, and with the icons the app itself has downloaded, writes the
//! file to the desktop and opens it.
//!
//! Fork addition: the item icons are packed into the exe by
//! `tools/report-icons/build.py`; the app's own icon cache stands in for the
//! items the pack lacks.
//! What "Send device statistics and error reports" in the settings turns on and off: the
//! device ID on requests to the app's own server, and a summary of the app's errors, sent
//! there once an hour.

use std::borrow::Cow;
use std::cmp::Reverse;
use std::collections::HashMap;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock, TryLockError};
use std::time::{Duration, SystemTime};

use base64::Engine as _;
use base64::prelude::BASE64_STANDARD;
use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use zip::write::{SimpleFileOptions, ZipWriter};

use crate::public_data;
use crate::snapshots::{SnapshotError, Storage};
use crate::user_agent::version;

include!(concat!(env!("OUT_DIR"), "/report_assets.rs"));
include!(concat!(env!("OUT_DIR"), "/report_icons.rs"));

#[derive(Debug, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum ReportError {
    Save(String),
}

/// The workbook that goes with the report: the parts of an xlsx package,
/// which are zipped into the file as they are.
#[derive(Debug, Deserialize)]
pub struct Book {
    pub name: String,
    pub entries: HashMap<String, String>,
}

/// Where the report's pictures go, and which of them: the folder, the
/// preview's name without its extension, and the three kinds.
#[derive(Debug, Deserialize)]
pub struct Images {
    pub dir: String,
    pub stem: String,
    pub sections: bool,
    pub preview: bool,
    pub small: bool,
}

/// The report as written.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Written {
    pub path: String,
    /// Items whose icon the library does not hold.
    pub missing_icons: usize,
    /// The workbook, when one was asked for and written.
    pub book_path: Option<String>,
    /// Why the workbook was not written, when one was asked for.
    pub book_error: Option<String>,
    /// The folder pictures were written into, when at least one was written.
    pub images_path: Option<String>,
    /// Set when some or all of the pictures failed; the detail goes to the log.
    pub images_error: Option<String>,
}

/// The font families installed on this computer, so the page's font picker can
/// list the ones the report may ask for.
#[tauri::command]
pub async fn installed_fonts() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(crate::win::installed_fonts)
        .await
        .unwrap_or_default()
}

/// Writes the report to the desktop under `file_name` and opens it, with the
/// workbook and the pictures the page asks for beside it.
#[tauri::command]
pub async fn export_bagstat_report(
    app: AppHandle,
    html: String,
    file_name: String,
    book: Option<Book>,
    images: Option<Images>,
    open_after: Option<bool>,
) -> Result<Written, ReportError> {
    let dir = app
        .path()
        .desktop_dir()
        .map_err(|err| ReportError::Save(err.to_string()))?;
    // The browser that shoots the page works in the app's own data folder,
    // where a run that fails leaves nothing on the desktop.
    let work_root = app
        .path()
        .app_local_data_dir()
        .map_err(|err| ReportError::Save(err.to_string()))?;
    // The icons the app itself downloaded stand in for the items the pack
    // built into the exe lacks.
    let icon_cache = work_root.join("cache").join("icons");
    // Reading the icons and shooting the page take their time; the window
    // must not wait on them.
    tauri::async_runtime::spawn_blocking(move || {
        write_all(
            &dir,
            &work_root,
            &icon_cache,
            html,
            file_name,
            book,
            images,
            open_after.unwrap_or(true),
        )
    })
    .await
    .map_err(|err| ReportError::Save(err.to_string()))?
}

#[expect(
    clippy::too_many_arguments,
    reason = "one writer receives each requested output and the directory it goes in"
)]
fn write_all(
    dir: &Path,
    work_root: &Path,
    icon_cache: &Path,
    html: String,
    file_name: String,
    book: Option<Book>,
    images: Option<Images>,
    open_after: bool,
) -> Result<Written, ReportError> {
    let (text, missing_icons) = expand(&html, icon_cache);
    let file_name = plain_name("report file", &file_name)?;
    let path = dir.join(file_name);
    std::fs::write(&path, text).map_err(|err| ReportError::Save(err.to_string()))?;
    // The page is written either way: what goes beside it is extra, and a
    // workbook or a browser that fails must not lose the page.
    let (book_path, book_error) = match book {
        Some(book) => match plain_name("workbook", &book.name) {
            Ok(name) => {
                let book_path = dir.join(name);
                match write_book(&book_path, &book) {
                    Ok(()) => (Some(book_path.display().to_string()), None),
                    Err(ReportError::Save(message)) => {
                        tracing::warn!(error = %message, "the workbook was not written");
                        (None, Some(message))
                    }
                }
            }
            Err(ReportError::Save(message)) => {
                tracing::warn!(error = %message, "the workbook was not written");
                (None, Some(message))
            }
        },
        None => (None, None),
    };
    let (images_path, images_error) = match images {
        Some(ask) => match (
            plain_name("images folder", &ask.dir),
            plain_name("preview stem", &ask.stem),
        ) {
            (Ok(dir_name), Ok(stem)) => {
                let dir = dir.join(dir_name);
                match crate::sections::write(
                    &path,
                    &dir,
                    stem,
                    ask.sections,
                    ask.preview,
                    ask.small,
                    work_root,
                ) {
                    Ok(done) => {
                        if done.files.is_empty() {
                            tracing::warn!(errors = ?done.errors, "no pictures were written");
                            let why = if done.errors.is_empty() {
                                "no pictures were asked for".to_owned()
                            } else {
                                done.errors.join("; ")
                            };
                            (None, Some(why))
                        } else if done.errors.is_empty() {
                            tracing::info!(pictures = done.files.len(), dir = %done.dir.display(), "section images written");
                            (Some(done.dir.display().to_string()), None)
                        } else {
                            tracing::warn!(errors = ?done.errors, dir = %done.dir.display(), "some pictures were not written");
                            (
                                Some(done.dir.display().to_string()),
                                Some(done.errors.join("; ")),
                            )
                        }
                    }
                    Err(ReportError::Save(message)) => {
                        tracing::warn!(error = %message, "the pictures were not written");
                        (None, Some(message))
                    }
                }
            }
            (Err(ReportError::Save(message)), _) | (_, Err(ReportError::Save(message))) => {
                tracing::warn!(error = %message, "the pictures were not written");
                (None, Some(message))
            }
        },
        None => (None, None),
    };
    // The file is written either way; without a browser to open it the page
    // still says where it is. Elevated, the shell wrapper opens it through
    // Explorer so the browser does not inherit administrator rights.
    if open_after && let Err(err) = crate::shell::open_path(&path) {
        tracing::warn!(error = %err, "the report could not be opened");
    }
    tracing::info!(path = %path.display(), missing_icons, "bag statistics report written");
    Ok(Written {
        path: path.display().to_string(),
        missing_icons,
        book_path,
        book_error,
        images_path,
        images_error,
    })
}

/// A single file or folder name written beside the report: no separators, no
/// drive prefix, no parent step, and not blank.
fn plain_name<'a>(what: &str, name: &'a str) -> Result<&'a str, ReportError> {
    let valid = !name.is_empty()
        && name.trim() == name
        && name != "."
        && name != ".."
        && !name.chars().any(|ch| matches!(ch, '/' | '\\' | ':' | '\0'))
        && Path::new(name).components().count() == 1;
    if valid {
        Ok(name)
    } else {
        Err(ReportError::Save(format!("invalid {what} name: {name}")))
    }
}

/// A workbook part's path inside the zip: relative, with no blank, `.` or `..`
/// step and no backslashes.
fn plain_part(name: &str) -> Result<(), ReportError> {
    let valid = !name.is_empty()
        && !name.starts_with('/')
        && !name.contains('\\')
        && !name.chars().any(|ch| ch == '\0')
        && !name
            .split('/')
            .any(|part| part.is_empty() || part == "." || part == "..");
    if valid {
        Ok(())
    } else {
        Err(ReportError::Save(format!(
            "invalid workbook part name: {name}"
        )))
    }
}

/// Zips a workbook's parts into the file the page named.
fn write_book(path: &Path, book: &Book) -> Result<(), ReportError> {
    let mut parts: Vec<(&String, &String)> = book.entries.iter().collect();
    for (name, _) in &parts {
        plain_part(name)?;
    }
    // `[Content_Types].xml` opens the package; the rest follow in a stable order.
    let rank = |name: &str| match name {
        "[Content_Types].xml" => 0,
        "_rels/.rels" => 1,
        _ => 2,
    };
    parts.sort_by(|a, b| rank(a.0).cmp(&rank(b.0)).then_with(|| a.0.cmp(b.0)));
    let file = std::fs::File::create(path).map_err(|err| ReportError::Save(err.to_string()))?;
    let mut zip = ZipWriter::new(file);
    for (name, content) in parts {
        zip.start_file(name.as_str(), SimpleFileOptions::default())
            .map_err(|err| ReportError::Save(err.to_string()))?;
        zip.write_all(content.as_bytes())
            .map_err(|err| ReportError::Save(err.to_string()))?;
    }
    zip.finish()
        .map_err(|err| ReportError::Save(err.to_string()))?;
    Ok(())
}

/// The HTML with every placeholder filled in, and how many items had no icon.
fn expand(html: &str, icon_cache: &Path) -> (String, usize) {
    let packed = packed_icons();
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
        out.push_str(&fill(inner, &mut icons, &packed, icon_cache, &mut missing));
    }
    out.push_str(rest);
    (out, missing)
}

/// The name an icon is looked up by: the game writes a middle dot as ・ and
/// the icon pack as ·, and sometimes puts a space before the dot that the
/// pack's file name leaves out.
fn key(name: &str) -> String {
    name.chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| match c {
            '\u{30fb}' | '\u{2027}' | '\u{ff65}' => '\u{b7}',
            c => c,
        })
        .collect()
}

/// The item icons built into the exe, by the name they are looked up by.
fn packed_icons() -> HashMap<String, &'static [u8]> {
    REPORT_ICONS
        .iter()
        .map(|(name, bytes)| (key(name), *bytes))
        .collect()
}

/// What one placeholder stands for. An unknown one, or art that is not there,
/// leaves nothing behind: a missing picture is better than a wrong one.
fn fill(
    inner: &str,
    icons: &mut HashMap<String, Option<String>>,
    packed: &HashMap<String, &'static [u8]>,
    icon_cache: &Path,
    missing: &mut usize,
) -> String {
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
        // The header's live anniversary chapter scene: a looped clip and its
        // still poster. Only the one header the page chose is embedded.
        "HEROPOSTER" => {
            let index = arg.parse::<u32>().unwrap_or_default();
            asset(&format!("hero-scene/s{index:02}_poster"))
                .map(data_uri)
                .unwrap_or_default()
        }
        "HEROVID" => {
            let index = arg.parse::<u32>().unwrap_or_default();
            asset(&format!("hero-scene/s{index:02}"))
                .map(video_uri)
                .unwrap_or_default()
        }
        "ART" => picture("cava", asset(&format!("char/{key}")), alt, alt),
        "SIGIL" => picture("csub-ico", asset(&format!("sigil/{key}")), alt, alt),
        // The emblem ahead of a 声望 line's city: the city's sigil in row size.
        "EVSIG" => picture("ev-sig", asset(&format!("sigil/{key}")), alt, alt),
        // The emblem ahead of a 探索 line's offering: the offering's own glyph in row size.
        "EVOFF" => picture("ev-sig", asset(&format!("offering/{key}")), alt, alt),
        // The 冒险之证 emblem before the 养成与活动 heading, in place of the diamond.
        "ADV" => picture("dh-ico", asset("ev/冒险之证"), "", ""),
        // The backpack emblem before the 变化之最 heading.
        "BAG" => picture("dh-ico", asset("ev/背包"), "", ""),
        // The adventure rank star before the rank label beside the growth heading.
        "ARICON" => picture("ev-ar-ico", asset("ev/冒险等阶"), "", ""),
        // The Blessing of the Welkin Moon emblem beside its claim count;
        // Columbina's card once 真实之月 is done and she is owned.
        "WKICON" => {
            let art = if key == "columbina" {
                "ev/空月祝福-哥伦比娅"
            } else {
                "ev/空月祝福"
            };
            picture("ev-wk-ico", asset(art), "", "")
        }
        // The three Battle Pass tier emblems beside its level.
        "BPICON" => picture("ev-bp-ico", asset(&format!("bp/{key}")), alt, alt),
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
        "ICON" => icon(key, alt, icons, packed, icon_cache, missing),
        "EVI" => event_icon(arg),
        // An unknown placeholder would otherwise vanish without a trace, and
        // the page would only show that something is missing.
        _ => {
            tracing::warn!(bytes = inner.len(), "an unknown placeholder was left out");
            String::new()
        }
    }
}

/// The icon of a 养成与活动 category, named by its label; the hidden slot
/// that keeps the rows without one lined up when the exe has none.
fn event_icon(label: &str) -> String {
    // The Stygian row shows the activity's full name while its art keeps the
    // short label the other rows use.
    let key = if label == "幽境危战" {
        "幽境"
    } else {
        label
    };
    let art = asset(&format!("evw/{key}")).or_else(|| asset(&format!("ev/{key}")));
    match art {
        Some(bytes) => format!(
            "<img class=\"ev-i\" data-ev=\"{}\" src=\"{}\" alt=\"\">",
            escape(label),
            data_uri(bytes)
        ),
        None => "<i class=\"ev-i none\"></i>".to_owned(),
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
    let mime = if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        "image/webp"
    } else {
        "image/png"
    };
    format!("data:{mime};base64,{}", BASE64_STANDARD.encode(bytes))
}

fn video_uri(bytes: &[u8]) -> String {
    format!("data:video/mp4;base64,{}", BASE64_STANDARD.encode(bytes))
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

/// An item's icon from the pack built into the exe, from the icons the app
/// itself downloaded for the items the pack lacks, or nothing when neither
/// holds one. `icon_key` is the game's own name for the picture.
fn icon(
    name: &str,
    icon_key: &str,
    icons: &mut HashMap<String, Option<String>>,
    packed: &HashMap<String, &'static [u8]>,
    icon_cache: &Path,
    missing: &mut usize,
) -> String {
    let uri = match icons.get(name) {
        Some(uri) => uri.clone(),
        None => {
            let found = packed
                .get(&key(name))
                .map(|bytes| format!("data:image/webp;base64,{}", BASE64_STANDARD.encode(bytes)));
            let found = found.or_else(|| {
                if icon_key.is_empty()
                    || icon_key
                        .chars()
                        .any(|ch| matches!(ch, '/' | '\\' | ':' | '\0'))
                {
                    return None;
                }
                let path = icon_cache.join(format!("{icon_key}.png"));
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
        .replace('\'', "&#39;")
}

#[cfg(test)]
mod bagstat_tests {
    use std::path::PathBuf;

    use super::*;

    /// The packed icons answer to an item's name whichever way its middle dot
    /// is written.
    #[test]
    fn a_packed_icon_is_found_by_either_dot() {
        let packed = packed_icons();
        let dotted = packed
            .keys()
            .find(|name| name.contains('\u{b7}'))
            .expect("the pack holds a name with a middle dot");
        let other = dotted.replace('\u{b7}', "\u{30fb}");
        assert!(packed.contains_key(&key(&other)));
    }

    /// The game writes a space before a name's middle dot that the icon pack's
    /// file name leaves out, as with 茶会序曲 ·幸运拿铁.
    #[test]
    fn a_packed_icon_is_found_whatever_the_spacing() {
        let packed = packed_icons();
        let name = packed
            .keys()
            .find(|name| name.ends_with("\u{b7}幸运拿铁"))
            .expect("the pack holds 茶会序曲·幸运拿铁");
        let spaced = name.replacen('\u{b7}', " \u{b7}", 1);
        assert!(packed.contains_key(&key(&spaced)));
    }

    /// An item's icon comes from the pack built into the exe.
    #[test]
    fn an_item_icon_comes_from_the_pack() {
        let packed = packed_icons();
        let name = packed.keys().next().expect("the pack holds icons").clone();
        let cache = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../target/report-tests");
        let mut icons = HashMap::new();
        let mut missing = 0;
        let text = icon(&name, "", &mut icons, &packed, &cache, &mut missing);
        assert!(
            text.starts_with("<img src=\"data:image/webp;base64,"),
            "{text}"
        );
        assert_eq!(missing, 0);
    }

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
            "chef/Xiangling",
            "chef/Kaeya",
            "chef-fallback/Aloy",
            "sigil/mondstadt",
            // The emblems of the offerings an 探索 line can show and that have one.
            "offering/silong",
            "offering/mnemo",
            "offering/shadowrealm",
            "offering/frostbearing",
            "offering/sakura",
            "offering/lumen",
            "offering/michiae",
            "offering/vanasara",
            "offering/amrita",
            "offering/lucine",
            "offering/tona",
            "offering/gathering",
            "offering/gathering_snezhnaya",
            // The categories of the 养成与活动 rows, by the label they wear.
            "ev/角色",
            "ev/成就",
            "ev/任务",
            "evw/角色",
            "evw/好感",
            "evw/武器",
            "evw/圣遗物",
            "evw/深渊",
            "evw/剧诗",
            "evw/幽境",
            "evw/探索",
            "evw/成就",
            "evw/任务",
            "ev/冒险等阶",
            "ev/空月祝福",
            "ev/空月祝福-哥伦比娅",
        ] {
            assert!(asset(key).is_some(), "{key} is missing");
        }
        for index in 1..=18 {
            for key in [
                format!("hero-scene/s{index:02}"),
                format!("hero-scene/s{index:02}_poster"),
            ] {
                assert!(asset(&key).is_some(), "{key} is missing");
            }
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
            "<div class=\"card{{CHEFCLASS:__no_such_chef__}}\">{{CHEF:__no_such_chef__|无|无 的特色料理}}</div>",
            "<span class=\"cico\">{{ICON:__no_such_item__|UI_ItemIcon_000000}}</span>",
            "<div class=\"ev-r\">{{EVI:__no_such_kind__}}<span class=\"ev-k\">角色</span></div>",
            "<div class=\"ev-r\">{{EVI:角色}}<span class=\"ev-k\">角色</span></div>",
            "<div class=\"ev-r\">{{EVI:幽境危战}}<span class=\"ev-k\">幽境危战</span></div>",
            "<div class=\"ev-v\">{{EVSIG:mondstadt|蒙德}}{{EVSIG:__no_such_region__|无}}</div>",
            "<div class=\"ev-v\">{{EVOFF:silong|祀珑典仪}}{{EVOFF:__no_such_offering__|无}}</div>",
            "<div class=\"dh\"><b class=\"ev-h\">{{ADV}}养成与活动</b></div>",
            "<div class=\"dh\"><b class=\"ev-h\">{{BAG}}变化之最</b></div>",
            "{{ARICON}}{{WKICON}}{{WKICON:columbina}}{{BPICON:free|大地纪行}}{{BPICON:paid|珍珠纪行}}{{BPICON:extra|珍珠之歌}}",
            "{{HEROPOSTER:1}}--vid:{{HEROVID:1}}--poster:{{HEROPOSTER:__no_such__}}",
        );
        let cache = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../../target/report-tests")
            .join(format!("cache-{}", std::process::id()));
        std::fs::create_dir_all(&cache).expect("the cache is made");
        let (text, missing) = expand(html, &cache);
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
        // A category with no icon keeps the slot its label lines up in.
        assert!(text.contains("<div class=\"ev-r\"><i class=\"ev-i none\"></i>"));
        // A category with an icon tags it by label so the theme can grade the two tones.
        assert!(text.contains("<img class=\"ev-i\" data-ev=\"角色\" src=\"data:image/png;base64,"));
        // The full Stygian name uses the short label's bundled art.
        assert!(
            text.contains("<img class=\"ev-i\" data-ev=\"幽境危战\" src=\"data:image/png;base64,")
        );
        // A reputation line's emblem becomes a picture; a region without one leaves nothing.
        assert!(
            text.contains("<div class=\"ev-v\"><img class=\"ev-sig\" src=\"data:image/png;base64,")
        );
        assert!(text.contains("alt=\"蒙德\" title=\"蒙德\"></div>"));
        // An offering line's emblem becomes a picture in its place; one without an emblem leaves nothing.
        assert!(text.contains("alt=\"祀珑典仪\" title=\"祀珑典仪\"></div>"));
        assert!(!text.contains("alt=\"无\" title=\"无\"></div>"));
        // The growth heading carries the adventure handbook icon.
        assert!(
            text.contains("<b class=\"ev-h\"><img class=\"dh-ico\" src=\"data:image/png;base64,")
        );
        assert!(text.contains("alt=\"\" title=\"\">变化之最</b></div>"));
        assert!(text.contains("<img class=\"ev-ar-ico\" src=\"data:image/png;base64,"));
        assert!(text.contains("<img class=\"ev-wk-ico\" src=\"data:image/png;base64,"));
        // Both the default and Columbina's Welkin Moon emblem come out as pictures.
        assert_eq!(text.matches("<img class=\"ev-wk-ico\"").count(), 2);
        assert!(text.contains("<img class=\"ev-bp-ico\" src=\"data:image/png;base64,"));
        assert!(text.contains("alt=\"珍珠之歌\" title=\"珍珠之歌\""));
        assert!(text.contains("alt=\"\" title=\"\">养成与活动</b></div>"));
        // The header's live clip is MP4 and its poster is WebP.
        assert!(text.contains("data:image/webp;base64,"));
        assert!(text.contains("--vid:data:video/mp4;base64,"));
        assert!(text.ends_with("--poster:"));
        assert!(!text.contains("{{"));
        assert!(!text.contains("__no_such_chef__"));
    }

    /// The workbook is the parts the page sent, zipped as they are.
    #[test]
    fn a_workbook_is_zipped_from_its_parts() {
        let book = Book {
            name: "book.xlsx".to_owned(),
            entries: HashMap::from([
                ("[Content_Types].xml".to_owned(), "<Types/>".to_owned()),
                ("xl/workbook.xml".to_owned(), "<workbook/>".to_owned()),
            ]),
        };
        let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../target/report-tests");
        std::fs::create_dir_all(&dir).expect("the directory is made");
        let path = dir.join(format!("book-{}.xlsx", std::process::id()));
        write_book(&path, &book).expect("the workbook is written");
        let file = std::fs::File::open(&path).expect("the workbook is readable");
        let mut archive = zip::ZipArchive::new(file).expect("the workbook is a zip");
        let mut names = Vec::new();
        for index in 0..archive.len() {
            let part = archive.by_index(index).expect("the part is there");
            names.push(part.name().expect("the part has a name").into_owned());
        }
        assert_eq!(names[0], "[Content_Types].xml");
        names.sort();
        assert_eq!(names, ["[Content_Types].xml", "xl/workbook.xml"]);
        let mut part = archive
            .by_name("xl/workbook.xml")
            .expect("the part is there");
        let mut text = String::new();
        std::io::Read::read_to_string(&mut part, &mut text).expect("the part reads");
        assert_eq!(text, "<workbook/>");
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn report_files_must_stay_inside_their_folder() {
        assert_eq!(
            plain_name("file", "旅行日志_1.html").unwrap(),
            "旅行日志_1.html"
        );
        for bad in [
            "",
            ".",
            "..",
            "../x.html",
            "a/b.html",
            "a\\b.html",
            "C:x.html",
            " x.html",
        ] {
            assert!(plain_name("file", bad).is_err(), "{bad:?} was accepted");
        }
        assert!(plain_part("xl/workbook.xml").is_ok());
        for bad in [
            "",
            "/root.xml",
            "a\\b.xml",
            "../x.xml",
            "a/../b.xml",
            "a//b.xml",
            "./x.xml",
        ] {
            assert!(plain_part(bad).is_err(), "{bad:?} was accepted");
        }
    }
}

mod collect;
mod scrub;

#[cfg(windows)]
pub use collect::panic_told;
use collect::{command_told, ui_told};
pub use collect::{layer, panicked};

/// Off until the player turns it on.
const SETTING: &str = "report.enabled";
/// After a start with no crash to report, for what goes wrong while the app starts.
const FIRST_REPORT: Duration = Duration::from_secs(10);
const HOUR: Duration = Duration::from_secs(3600);
/// The most errors the server takes in one report, and the highest count of one.
const MAX_SENT: usize = 20;
const MAX_COUNT: u64 = 1_000_000;
/// The different errors kept: a PC that never reaches the server keeps them all.
const MAX_KEPT: usize = 100;
/// In characters; the server takes 100 and 2000.
const MAX_SOURCE: usize = 100;
const MAX_MESSAGE: usize = 500;
/// The `capture` of an [`Environment`] while auto sync reads nothing.
pub const NOT_CAPTURING: &str = "none";

/// Most severe first, which is the order a report lists them in.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Level {
    Panic,
    Error,
    Warn,
}

/// What an error happened in, the last time it did. The server knows none of these names: one
/// more here needs nothing there (at most 8, with values of 1 to 64 characters).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Environment {
    /// How auto sync captured (see `way_name` in capture/service.rs).
    capture: Cow<'static, str>,
    /// "yes" or "no": the app runs as administrator.
    elevated: Cow<'static, str>,
    /// "installed" or "portable".
    install: Cow<'static, str>,
}

impl Environment {
    fn new(elevated: bool, portable: bool) -> Self {
        Self {
            capture: NOT_CAPTURING.into(),
            elevated: if elevated { "yes" } else { "no" }.into(),
            install: if portable { "portable" } else { "installed" }.into(),
        }
    }
}

/// One error as a report lists it, which is also how the file keeps it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
struct Seen {
    level: Level,
    source: String,
    message: String,
    environment: Environment,
    /// Times since a report last held it.
    count: u64,
    /// RFC 3339, in UTC.
    last_at: String,
}

impl Seen {
    fn same(&self, level: Level, source: &str, message: &str) -> bool {
        self.level == level && self.source == source && self.message == message
    }
}

/// The file between runs. Counts of another version are not this version's to report.
#[derive(Serialize, Deserialize)]
struct Kept<T> {
    version: String,
    errors: T,
}

#[derive(Serialize)]
struct Report<'a> {
    app_version: &'a str,
    os_build: &'a str,
    errors: &'a [Seen],
}

pub struct Reporter {
    on: AtomicBool,
    file: PathBuf,
    /// As it is now.
    environment: Mutex<Environment>,
    seen: Mutex<Vec<Seen>>,
}

impl Reporter {
    fn new(file: PathBuf, on: bool, environment: Environment) -> Self {
        let kept =
            public_data::read_json::<Kept<Vec<Seen>>>(&file, 1 << 20).unwrap_or_else(|err| {
                tracing::info!(error = %format!("{err:#}"), "kept error counts unreadable");
                None
            });
        let seen = kept
            .filter(|kept| on && kept.version == version())
            .map_or_else(Vec::new, |kept| kept.errors);
        Self {
            on: AtomicBool::new(on),
            file,
            environment: Mutex::new(environment),
            seen: Mutex::new(seen),
        }
    }

    fn on(&self) -> bool {
        self.on.load(Ordering::Relaxed)
    }

    fn environment(&self) -> MutexGuard<'_, Environment> {
        self.environment.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn seen(&self) -> MutexGuard<'_, Vec<Seen>> {
        self.seen.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Turning it off forgets what was counted, on disk too.
    fn set_on(&self, on: bool) {
        self.on.store(on, Ordering::Relaxed);
        if !on {
            self.seen().clear();
            self.write(&[]);
        }
    }

    /// Counts one more of an error. `source` and `message` tell it from other errors.
    fn record(&self, level: Level, source: &str, message: &str, at: SystemTime) {
        let environment = self.environment().clone();
        let mut seen = self.seen();
        // With the lock held: turning it off clears the counts after this one, not before.
        if self.on() {
            count(&mut seen, level, source, message, environment, at);
        }
    }

    /// Counts a panic and keeps the counts at once: the app ends from the panic hook.
    fn record_panic(&self, source: &str, message: &str, at: SystemTime) {
        if !self.on() {
            return;
        }
        // Nothing can panic while it holds this one.
        let environment = self.environment().clone();
        let seen = {
            // Not waiting for the lock: the thread that panicked may be the one holding it.
            let mut seen = match self.seen.try_lock() {
                Ok(seen) => seen,
                Err(TryLockError::Poisoned(err)) => err.into_inner(),
                Err(TryLockError::WouldBlock) => return,
            };
            count(&mut seen, Level::Panic, source, message, environment, at);
            seen.clone()
        };
        self.write(&seen);
    }

    /// The next report's body and the errors it lists; `None` with none to report.
    fn report(&self, os_build: &str) -> Option<(Vec<u8>, Vec<Seen>)> {
        let mut sent = self.seen().clone();
        // The timestamps all have one form, so they sort as text.
        sent.sort_by(|a, b| (a.level, Reverse(&a.last_at)).cmp(&(b.level, Reverse(&b.last_at))));
        sent.truncate(MAX_SENT);
        for one in &mut sent {
            one.count = one.count.min(MAX_COUNT);
        }
        let report = Report {
            app_version: version(),
            os_build,
            errors: &sent,
        };
        let body = serde_json::to_vec(&report).ok()?;
        (!sent.is_empty()).then_some((body, sent))
    }

    /// What the server's answer to a report makes of the errors it listed.
    fn answered(&self, status: Option<u16>, sent: &[Seen]) {
        // Taken, or refused in a way that sending it again would not change: either way
        // these counts are done with. Anything else (too many reports this hour, the server
        // or the network down, a server that takes no reports yet) leaves them for the next
        // hour's report.
        if matches!(status, Some(200 | 400 | 413 | 422)) {
            let mut seen = self.seen();
            for done in sent {
                let same = |one: &&mut Seen| one.same(done.level, &done.source, &done.message);
                if let Some(one) = seen.iter_mut().find(same) {
                    // More of it may have come while the report was on its way.
                    one.count = one.count.saturating_sub(done.count);
                }
            }
            seen.retain(|one| one.count > 0);
        }
        // Not a warning: this module's own warnings would be counted and reported too.
        tracing::info!(status, errors = sent.len(), "error report sent");
        self.save();
    }

    /// None with a crash kept from the run before: this one may end as soon.
    fn first_wait(&self) -> Duration {
        if self.seen().iter().any(|one| one.level == Level::Panic) {
            Duration::ZERO
        } else {
            FIRST_REPORT
        }
    }

    async fn send(&self, app: &AppHandle) {
        if !self.on() {
            return;
        }
        let Some((body, sent)) = self.report(os_build()) else {
            return;
        };
        let status = public_data::post_errors(app, body).await;
        self.answered(status, &sent);
    }

    fn save(&self) {
        // While off there is nothing to keep, and a run whose database would not open leaves
        // the file for the next one.
        if !self.on() {
            return;
        }
        let seen = self.seen().clone();
        self.write(&seen);
        // Turned off meanwhile, it may have removed the file before this wrote it.
        if !self.on() {
            self.write(&[]);
        }
    }

    /// Never with the lock held: a warning logged from here would wait for it forever.
    fn write(&self, seen: &[Seen]) {
        let done = if seen.is_empty() {
            match fs::remove_file(&self.file) {
                Err(err) if err.kind() != io::ErrorKind::NotFound => Err(err.into()),
                _ => Ok(()),
            }
        } else {
            let kept = Kept {
                version: version().to_owned(),
                errors: seen,
            };
            public_data::store(&self.file, &kept)
        };
        if let Err(err) = done {
            tracing::info!(error = %format!("{err:#}"), "error counts not kept");
        }
    }
}

fn count(
    seen: &mut Vec<Seen>,
    level: Level,
    source: &str,
    message: &str,
    environment: Environment,
    at: SystemTime,
) {
    let source = clip(source, MAX_SOURCE);
    let message = clip(message, MAX_MESSAGE);
    // The server refuses a whole report for one empty text.
    if source.is_empty() || message.is_empty() {
        return;
    }
    let last_at = DateTime::<Utc>::from(at).to_rfc3339_opts(SecondsFormat::Secs, true);
    if let Some(one) = seen.iter_mut().find(|one| one.same(level, source, message)) {
        one.count = one.count.saturating_add(1);
        one.environment = environment;
        one.last_at = last_at;
        return;
    }
    if seen.len() >= MAX_KEPT {
        // The oldest of the least severe makes room, unless all are more severe than this one.
        let least = (0..seen.len()).max_by_key(|&n| (seen[n].level, Reverse(&seen[n].last_at)));
        match least {
            Some(n) if seen[n].level >= level => seen.swap_remove(n),
            _ => return,
        };
    }
    seen.push(Seen {
        level,
        source: source.to_owned(),
        message: message.to_owned(),
        environment,
        count: 1,
        last_at,
    });
}

fn clip(text: &str, chars: usize) -> &str {
    text.char_indices()
        .nth(chars)
        .map_or(text, |(end, _)| &text[..end])
}

/// "10.0.26100": the version Windows reports of itself.
#[cfg(windows)]
fn os_build() -> &'static str {
    static BUILD: OnceLock<String> = OnceLock::new();
    BUILD.get_or_init(|| {
        let read = || {
            let key = winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE)
                .open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion")
                .ok()?;
            let major: u32 = key.get_value("CurrentMajorVersionNumber").ok()?;
            let minor: u32 = key.get_value("CurrentMinorVersionNumber").ok()?;
            let build: String = key.get_value("CurrentBuildNumber").ok()?;
            let build: u32 = build.parse().ok()?;
            Some(format!("{major}.{minor}.{build}"))
        };
        read().unwrap_or_else(|| "Windows".to_owned())
    })
}

#[cfg(target_os = "linux")]
fn os_build() -> &'static str {
    static BUILD: OnceLock<String> = OnceLock::new();
    BUILD.get_or_init(|| {
        kernel(&fs::read_to_string("/proc/sys/kernel/osrelease").unwrap_or_default())
    })
}

/// "Linux 6.8.0" of the kernel release "6.8.0-45-generic": what follows the numbers is the
/// distribution's or the builder's own text.
#[cfg(any(target_os = "linux", test))]
fn kernel(release: &str) -> String {
    let numbers = release
        .trim()
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '.')
        .take(32);
    format!("Linux {}", numbers.collect::<String>())
        .trim_end()
        .to_owned()
}

/// Set once by [`start`], on a PC with a device ID.
static REPORTER: OnceLock<Reporter> = OnceLock::new();

/// Whether requests to the app's own server carry the device ID now.
pub fn on() -> bool {
    REPORTER.get().is_some_and(Reporter::on)
}

/// How auto sync captures from now on, for the errors that happen meanwhile.
pub fn set_capture(way: &'static str) {
    if let Some(reporter) = REPORTER.get() {
        reporter.environment().capture = way.into();
    }
}

/// Keeps the counts for the next run's first report.
pub fn save() {
    if let Some(reporter) = REPORTER.get() {
        reporter.save();
    }
}

/// The player's choice; off by default and while the database cannot tell it.
fn chosen(storage: &Storage) -> Result<bool, SnapshotError> {
    let value = storage.read_setting(SETTING)?;
    Ok(value.as_deref() == Some("true"))
}

/// Before the first request to the app's own server, which already follows the choice.
pub fn start(storage: &Storage, file: PathBuf, portable: bool) {
    #[cfg(windows)]
    let elevated = crate::win::grant::elevated();
    // There only the capture mode is started as root.
    #[cfg(target_os = "linux")]
    let elevated = false;
    if crate::device::id().is_some() {
        REPORTER.get_or_init(|| {
            let on = chosen(storage).unwrap_or(false);
            Reporter::new(file, on, Environment::new(elevated, portable))
        });
    }
}

/// After `public_data::start`, whose client sends the reports.
pub fn send_hourly(app: &AppHandle) {
    let Some(reporter) = REPORTER.get() else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(reporter.first_wait()).await;
        loop {
            reporter.send(&app).await;
            tokio::time::sleep(HOUR).await;
        }
    });
}

/// Logs and counts an error of the page. One that repeats, a timer's say, is logged once a run
/// and only counted from then on.
fn ui_error(reporter: Option<&Reporter>, level: Level, (source, message): (String, String)) {
    /// As many as a report's list keeps, or a text that changes every time would fill the log.
    static LOGGED: Mutex<Vec<String>> = Mutex::new(Vec::new());
    let line = format!("{message} ({source})");
    let mut logged = LOGGED.lock().unwrap_or_else(|e| e.into_inner());
    if logged.len() < MAX_KEPT && !logged.contains(&line) {
        // Not under the app's own target, or the layer would count it as this line's error.
        if level == Level::Warn {
            tracing::warn!(target: "ui", "{line}");
        } else {
            tracing::error!(target: "ui", "{line}");
        }
        logged.push(line);
    }
    if let Some(reporter) = reporter {
        reporter.record(level, &source, &message, SystemTime::now());
    }
}

/// An error the page did not handle.
#[tauri::command]
pub fn report_ui_error(message: &str, stack: &str) {
    ui_error(REPORTER.get(), Level::Error, ui_told(message, stack));
}

/// A command that failed, which the page shows the player.
#[tauri::command]
pub fn report_failed_command(command: &str, message: &str) {
    ui_error(REPORTER.get(), Level::Warn, command_told(command, message));
}

#[tauri::command]
pub fn report_enabled(storage: State<'_, Storage>) -> Result<bool, SnapshotError> {
    chosen(&storage)
}

#[tauri::command]
pub fn set_report_enabled(storage: State<'_, Storage>, on: bool) -> Result<(), SnapshotError> {
    storage.set_setting(SETTING, &on.to_string())?;
    if let Some(reporter) = REPORTER.get() {
        reporter.set_on(on);
    }
    Ok(())
}

#[cfg(test)]
mod tests;
