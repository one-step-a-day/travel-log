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

use std::collections::HashMap;
use std::io::Write;
use std::path::Path;

use base64::Engine as _;
use base64::prelude::BASE64_STANDARD;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use zip::write::{SimpleFileOptions, ZipWriter};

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
        write_all(&dir, &work_root, &icon_cache, html, file_name, book, images)
    })
    .await
    .map_err(|err| ReportError::Save(err.to_string()))?
}

fn write_all(
    dir: &Path,
    work_root: &Path,
    icon_cache: &Path,
    html: String,
    file_name: String,
    book: Option<Book>,
    images: Option<Images>,
) -> Result<Written, ReportError> {
    let (text, missing_icons) = expand(&html, icon_cache);
    let path = dir.join(file_name);
    std::fs::write(&path, text).map_err(|err| ReportError::Save(err.to_string()))?;
    // The page is written either way: what goes beside it is extra, and a
    // workbook or a browser that fails must not lose the page.
    let (book_path, book_error) = match book {
        Some(book) => {
            let book_path = dir.join(&book.name);
            match write_book(&book_path, &book) {
                Ok(()) => (Some(book_path.display().to_string()), None),
                Err(ReportError::Save(message)) => {
                    tracing::warn!(error = %message, "the workbook was not written");
                    (None, Some(message))
                }
            }
        }
        None => (None, None),
    };
    let (images_path, images_error) = match images {
        Some(ask) => {
            let dir = dir.join(&ask.dir);
            match crate::sections::write(
                &path,
                &dir,
                &ask.stem,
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
        None => (None, None),
    };
    // The file is written either way; without a browser to open it the page
    // still says where it is.
    if let Err(err) = tauri_plugin_opener::open_path(&path, None::<&str>) {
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

/// Zips a workbook's parts into the file the page named.
fn write_book(path: &Path, book: &Book) -> Result<(), ReportError> {
    let file = std::fs::File::create(path).map_err(|err| ReportError::Save(err.to_string()))?;
    let mut zip = ZipWriter::new(file);
    for (name, content) in &book.entries {
        zip.start_file(name, SimpleFileOptions::default())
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
            tracing::warn!(placeholder = inner, "an unknown placeholder was left out");
            String::new()
        }
    }
}

/// The icon of a 养成与活动 category, named by its label; the hidden slot
/// that keeps the rows without one lined up when the exe has none.
fn event_icon(label: &str) -> String {
    let art = asset(&format!("evw/{label}")).or_else(|| asset(&format!("ev/{label}")));
    match art {
        Some(bytes) => format!(
            "<img class=\"ev-i\" data-ev=\"{label}\" src=\"{}\" alt=\"\">",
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
                if icon_key.is_empty() {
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
}

#[cfg(test)]
mod tests {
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
}
