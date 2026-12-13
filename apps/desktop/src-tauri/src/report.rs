// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The bag statistics report's file. The page hands over the report's HTML
//! with placeholders; this fills them with the art built into the exe and the
//! item icons of the user's own icon library, writes the file to the desktop
//! and opens it.
//!
//! Fork addition: the icon libraries are read from disk, the user's own first
//! and the report project's for what it lacks.

use std::collections::HashMap;
use std::io::Write;
use std::path::{Path, PathBuf};

use base64::Engine as _;
use base64::prelude::BASE64_STANDARD;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager};
use zip::write::{SimpleFileOptions, ZipWriter};

include!(concat!(env!("OUT_DIR"), "/report_assets.rs"));

/// The report project, whose icon library holds the items the user's lacks.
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

/// The user's own icon library, which an item's icon is looked for in first;
/// the report project's library is what is left for the items it lacks.
const ICON_LIBRARY: &str = r"C:\Users\PC\Desktop\官方底纹图标库";

/// The library's folders that hold item icons, in the order they are searched.
const LIBRARY_DIRS: [&str; 5] = ["材料", "料理", "武器", "怪物", "圣遗物"];

/// The report project's icons of the 养成与活动 categories, by category name.
const EVENT_ICON_DIR: &str = "outputs/icon_db/活动图标";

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

/// The fork's data generator cache, which holds the game's own tables.
const FORK_CACHE: &str = r"D:\_moongazer-fork\tools\datagen\.cache";

/// The game's own names for the areas, by area id: the cache's
/// `WorldAreaConfigData`, kept to its top-level rows and named through the
/// MediumCHS text map. Empty when the cache is not there, which leaves the
/// report's exploration on the cities.
#[tauri::command]
pub fn bagstat_report_areas() -> HashMap<i64, String> {
    let mut names = HashMap::new();
    let Some(root) = world_area_dir() else {
        return names;
    };
    let Ok(areas) = read_json(&root.join("ExcelBinOutput").join("WorldAreaConfigData.json")) else {
        return names;
    };
    let Ok(texts) = read_json(&root.join("TextMap").join("TextMap_MediumCHS.json")) else {
        return names;
    };
    for row in areas.as_array().into_iter().flatten() {
        // Only the top-level rows name an area; a sub-area row would name the
        // first sub-area of its city instead.
        if row.get("areaType").and_then(Value::as_str) != Some("LEVEL_1") {
            continue;
        }
        let Some(id) = row.get("areaID1").and_then(Value::as_i64) else {
            continue;
        };
        let hash = match row.get("areaNameTextMapHash") {
            Some(Value::Number(n)) => n.to_string(),
            Some(Value::String(s)) => s.clone(),
            _ => continue,
        };
        let Some(name) = texts.get(&hash).and_then(Value::as_str) else {
            continue;
        };
        names.entry(id).or_insert_with(|| name.to_owned());
    }
    names
}

/// The versioned folder of the cache that holds the game's tables.
fn world_area_dir() -> Option<PathBuf> {
    for version in std::fs::read_dir(FORK_CACHE).ok()?.flatten() {
        for pack in std::fs::read_dir(version.path()).ok()?.flatten() {
            let dir = pack.path();
            if dir
                .join("ExcelBinOutput")
                .join("WorldAreaConfigData.json")
                .is_file()
            {
                return Some(dir);
            }
        }
    }
    None
}

fn read_json(path: &Path) -> Result<Value, std::io::Error> {
    serde_json::from_slice(&std::fs::read(path)?).map_err(std::io::Error::other)
}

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
    /// The folder of pictures, when any were asked for and written.
    pub images_path: Option<String>,
    /// Why the pictures were not written, when any were asked for.
    pub images_error: Option<String>,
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
    // Reading the icon library and shooting the page take their time; the
    // window must not wait on them.
    tauri::async_runtime::spawn_blocking(move || {
        write_all(&dir, &work_root, html, file_name, book, images)
    })
    .await
    .map_err(|err| ReportError::Save(err.to_string()))?
}

fn write_all(
    dir: &Path,
    work_root: &Path,
    html: String,
    file_name: String,
    book: Option<Book>,
    images: Option<Images>,
) -> Result<Written, ReportError> {
    let (text, missing_icons) = expand(&html);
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
                    tracing::info!(pictures = done.files.len(), dir = %done.dir.display(), "section images written");
                    (Some(done.dir.display().to_string()), None)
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
fn expand(html: &str) -> (String, usize) {
    let library = library_icons(Path::new(ICON_LIBRARY));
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
        out.push_str(&fill(inner, &mut icons, &library, &mut missing));
    }
    out.push_str(rest);
    (out, missing)
}

/// The name an icon is looked up by: the game writes a middle dot as ・ and
/// the libraries write it as ·.
fn key(name: &str) -> String {
    name.replace(['\u{30fb}', '\u{2027}', '\u{ff65}'], "\u{b7}")
}

/// The item icons a library folder holds, by the name they are looked up by.
fn collect(dir: &Path, icons: &mut HashMap<String, PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|entry| entry.path()).collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            collect(&path, icons);
            continue;
        }
        let kind = path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(str::to_lowercase);
        if !matches!(kind.as_deref(), Some("png" | "webp")) {
            continue;
        }
        if let Some(stem) = path.file_stem().and_then(|stem| stem.to_str()) {
            icons.entry(key(stem)).or_insert_with(|| path.clone());
        }
    }
}

/// The item icons of the library at `root`, which is empty when it is not there.
fn library_icons(root: &Path) -> HashMap<String, PathBuf> {
    let mut icons = HashMap::new();
    for dir in LIBRARY_DIRS {
        collect(&root.join(dir), &mut icons);
    }
    icons
}

/// What one placeholder stands for. An unknown one, or art that is not there,
/// leaves nothing behind: a missing picture is better than a wrong one.
fn fill(
    inner: &str,
    icons: &mut HashMap<String, Option<String>>,
    library: &HashMap<String, PathBuf>,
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
        "ICON" => icon(arg, icons, library, missing),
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
/// that keeps the rows without one lined up when the library has none.
fn event_icon(label: &str) -> String {
    let path = Path::new(PROJECT)
        .join(EVENT_ICON_DIR)
        .join(format!("{label}.png"));
    match std::fs::read(&path) {
        Ok(bytes) => format!("<img class=\"ev-i\" src=\"{}\" alt=\"\">", data_uri(&bytes)),
        Err(_) => "<i class=\"ev-i none\"></i>".to_owned(),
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

/// A picture from a file, in the type its extension says.
fn file_uri(path: &Path, bytes: &[u8]) -> String {
    let kind = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(str::to_lowercase);
    let mime = match kind.as_deref() {
        Some("webp") => "image/webp",
        _ => "image/png",
    };
    format!("data:{mime};base64,{}", BASE64_STANDARD.encode(bytes))
}

/// An item's icon from the user's library, from the report project's own for
/// the items it lacks, or nothing when neither holds one.
fn icon(
    name: &str,
    icons: &mut HashMap<String, Option<String>>,
    library: &HashMap<String, PathBuf>,
    missing: &mut usize,
) -> String {
    let uri = match icons.get(name) {
        Some(uri) => uri.clone(),
        None => {
            let found = library
                .get(&key(name))
                .and_then(|path| std::fs::read(path).ok().map(|bytes| file_uri(path, &bytes)))
                .or_else(|| {
                    ICON_DIRS.iter().find_map(|dir| {
                        [name.to_owned(), key(name)].iter().find_map(|name| {
                            let path: PathBuf =
                                Path::new(PROJECT).join(dir).join(format!("{name}.png"));
                            std::fs::read(path).ok().map(|bytes| data_uri(&bytes))
                        })
                    })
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

    /// The library's files are found whichever way a middle dot is written,
    /// and only pictures are taken for icons.
    #[test]
    fn a_library_icon_is_found_by_either_dot() {
        let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../../target/report-tests")
            .join(format!("library-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let folder = dir.join("料理");
        std::fs::create_dir_all(&folder).expect("the folder is made");
        std::fs::write(folder.join("茶会序曲·拉花咖啡.png"), b"png").expect("the icon is written");
        std::fs::write(folder.join("清单.txt"), b"text").expect("the note is written");
        let icons = library_icons(&dir);
        assert!(icons.contains_key(&key("茶会序曲・拉花咖啡")));
        assert!(icons.contains_key(&key("茶会序曲·拉花咖啡")));
        assert!(!icons.contains_key(&key("清单")));
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// On a machine that has the user's library, an item's icon comes from it.
    #[test]
    fn the_library_is_where_an_item_icon_comes_from() {
        let library = library_icons(Path::new(ICON_LIBRARY));
        if library.is_empty() {
            return;
        }
        let mut icons = HashMap::new();
        let mut missing = 0;
        let text = icon("苹果", &mut icons, &library, &mut missing);
        assert!(
            text.starts_with("<img src=\"data:image/png;base64,"),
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
            "<div class=\"ev-r\">{{EVI:__no_such_kind__}}<span class=\"ev-k\">角色</span></div>",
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
        // A category with no icon keeps the slot its label lines up in.
        assert!(text.contains("<div class=\"ev-r\"><i class=\"ev-i none\"></i>"));
        assert!(!text.contains("{{"));
        assert!(!text.contains("Xiangling"));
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
