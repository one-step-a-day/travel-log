// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The icon gallery: the icon library's index and small WebP thumbnails built
//! into the exe, served over the `gallery` protocol, and the original pictures
//! read from an icon library folder the user keeps on this computer. The
//! folder is only ever addressed by item number through the bundled index, so
//! the protocol cannot read anything outside the library.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::http::header::{ACCESS_CONTROL_ALLOW_ORIGIN, CACHE_CONTROL, CONTENT_TYPE};
use tauri::http::{HeaderValue, Request, Response, StatusCode};
use tauri::{AppHandle, Emitter, Manager, Runtime, State, UriSchemeContext, UriSchemeResponder};
use tauri_plugin_dialog::DialogExt;

pub const SCHEME: &str = "gallery";

/// The conventional folder name on the desktop and in the usual user folders.
const LIBRARY_DIR: &str = "\u{5b98}\u{65b9}\u{5e95}\u{7eb9}\u{56fe}\u{6807}\u{5e93}";

static INDEX: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/gallery-assets/index.json"
));
static THUMBS: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/gallery-assets/thumbs.pak"
));

#[derive(Debug, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum GalleryError {
    /// The picked folder is not an icon library.
    NotLibrary,
    /// No library folder is connected, so no original can be read.
    NotConnected,
    /// The library no longer holds this item's file.
    MissingOriginal,
    InvalidId,
    /// The save target is the library's own file.
    SameFile,
    /// The export folder is the library or lies inside it.
    InsideLibrary,
    Failed(String),
}

#[derive(Clone, Debug)]
struct Item {
    /// Relative to the library folder, with `/` between the parts.
    path: String,
    offset: usize,
    length: usize,
}

#[derive(Default, Deserialize, Serialize)]
struct SavedLibrary {
    library: Option<String>,
}

pub struct Gallery {
    items: Vec<Item>,
    library: Mutex<Option<PathBuf>>,
    config: PathBuf,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GalleryState {
    connected: bool,
    library: Option<String>,
    count: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedOriginal {
    path: String,
    bytes: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportProgress {
    done: usize,
    total: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedOriginals {
    dir: String,
    saved: usize,
    missing: usize,
    failed: usize,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
struct ExportCounts {
    saved: usize,
    missing: usize,
    failed: usize,
}

/// The index's items and revision, which the build script wrote and the tests
/// check. The bundle is part of the exe, so a malformed one is a build error.
fn parse_index() -> (String, Vec<Item>) {
    let root: serde_json::Value =
        serde_json::from_slice(INDEX).expect("the bundled gallery index is valid JSON");
    let rev = root
        .get("rev")
        .and_then(serde_json::Value::as_str)
        .expect("the gallery index names its revision")
        .to_owned();
    let raw = root
        .get("items")
        .and_then(serde_json::Value::as_array)
        .expect("the gallery index lists its items");
    let items = raw
        .iter()
        .map(|value| {
            let parts = value
                .as_array()
                .expect("a gallery item is an array of fields");
            let path = parts
                .get(11)
                .and_then(serde_json::Value::as_str)
                .expect("a gallery item names its file")
                .to_owned();
            let offset = parts
                .get(14)
                .and_then(serde_json::Value::as_u64)
                .expect("a gallery item has a thumbnail offset") as usize;
            let length = parts
                .get(15)
                .and_then(serde_json::Value::as_u64)
                .expect("a gallery item has a thumbnail length") as usize;
            Item {
                path,
                offset,
                length,
            }
        })
        .collect();
    (rev, items)
}

/// A relative path inside the library, never climbing out of it.
fn safe_relative(path: &str) -> bool {
    if path.is_empty() || path.starts_with('/') {
        return false;
    }
    if path.chars().any(|c| matches!(c, '\\' | ':' | '\0')) {
        return false;
    }
    path.split('/')
        .all(|part| !part.is_empty() && part != "." && part != "..")
}

/// Whether `dir` holds the library, judged by a spread of its listed files: a
/// wrong folder finds none of them, while a few deleted files do not unmount
/// the whole library.
fn valid_library(dir: &Path, items: &[Item]) -> bool {
    if items.is_empty() || !dir.is_dir() {
        return false;
    }
    let mut probes = vec![
        0,
        items.len() / 4,
        items.len() / 2,
        items.len() * 3 / 4,
        items.len() - 1,
    ];
    probes.sort_unstable();
    probes.dedup();
    let found = probes
        .iter()
        .filter(|&&index| {
            safe_relative(&items[index].path) && dir.join(&items[index].path).is_file()
        })
        .count();
    found * 2 > probes.len()
}

fn candidates<R: Runtime>(app: &AppHandle<R>) -> Vec<PathBuf> {
    let resolver = app.path();
    let mut dirs = Vec::new();
    if let Ok(dir) = resolver.desktop_dir() {
        dirs.push(dir.join(LIBRARY_DIR));
    }
    if let Ok(dir) = resolver.download_dir() {
        dirs.push(dir.join(LIBRARY_DIR));
    }
    if let Ok(dir) = resolver.document_dir() {
        dirs.push(dir.join(LIBRARY_DIR));
    }
    if let Ok(dir) = resolver.home_dir() {
        dirs.push(dir.join(LIBRARY_DIR));
    }
    if let Ok(exe) = std::env::current_exe()
        && let Some(dir) = exe.parent()
    {
        dirs.push(dir.join(LIBRARY_DIR));
    }
    dirs
}

fn save_library(config: &Path, dir: &Path) -> std::io::Result<()> {
    let saved = SavedLibrary {
        library: Some(dir.display().to_string()),
    };
    let text = serde_json::to_string(&saved).map_err(std::io::Error::other)?;
    fs::write(config, text)
}

impl Gallery {
    pub fn open<R: Runtime>(app: &AppHandle<R>, config: PathBuf) -> Self {
        let (_rev, items) = parse_index();
        let saved = fs::read(&config)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<SavedLibrary>(&bytes).ok())
            .and_then(|saved| saved.library)
            .map(PathBuf::from);
        let mut library = saved.filter(|dir| valid_library(dir, &items));
        if library.is_none() {
            library = candidates(app)
                .into_iter()
                .find(|dir| valid_library(dir, &items));
            if let Some(dir) = &library
                && let Err(err) = save_library(&config, dir)
            {
                tracing::warn!(error = %err, "gallery library path not saved");
            }
        }
        tracing::info!(
            items = items.len(),
            connected = library.is_some(),
            "icon gallery ready"
        );
        Self {
            items,
            library: Mutex::new(library),
            config,
        }
    }

    fn thumb(&self, id: usize) -> Option<&'static [u8]> {
        let item = self.items.get(id)?;
        let end = item.offset.checked_add(item.length)?;
        THUMBS.get(item.offset..end)
    }

    fn connected_library(&self) -> Option<PathBuf> {
        let dir = self
            .library
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()?;
        valid_library(&dir, &self.items).then_some(dir)
    }

    fn state(&self) -> GalleryState {
        let library = self.connected_library();
        GalleryState {
            connected: library.is_some(),
            library: library.map(|dir| dir.display().to_string()),
            count: self.items.len(),
        }
    }

    fn set_library(&self, dir: PathBuf) {
        if let Err(err) = save_library(&self.config, &dir) {
            tracing::warn!(error = %err, "gallery library path not saved");
        }
        *self.library.lock().unwrap_or_else(|e| e.into_inner()) = Some(dir);
    }

    /// Where one item's original file lives, once the library is connected and
    /// still holds it.
    fn original(&self, id: usize) -> Result<PathBuf, GalleryError> {
        let item = self.items.get(id).ok_or(GalleryError::InvalidId)?;
        if !safe_relative(&item.path) {
            return Err(GalleryError::InvalidId);
        }
        let dir = self.connected_library().ok_or(GalleryError::NotConnected)?;
        let source = dir.join(&item.path);
        if !source.is_file() {
            return Err(GalleryError::MissingOriginal);
        }
        Ok(source)
    }
}

fn content_type(path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(str::to_ascii_lowercase);
    match ext.as_deref() {
        Some("webp") => "image/webp",
        Some("jpg" | "jpeg") => "image/jpeg",
        _ => "image/png",
    }
}

/// The origins the app's own pages load from (installed, dev and Linux).
fn allowed_origin(origin: &HeaderValue) -> bool {
    matches!(
        origin.to_str(),
        Ok("http://tauri.localhost"
            | "https://tauri.localhost"
            | "tauri://localhost"
            | "http://localhost:5173"
            | "http://127.0.0.1:5173")
    )
}

fn bytes_response(
    bytes: Vec<u8>,
    content_type: &'static str,
    cache: &'static str,
    origin: Option<&HeaderValue>,
) -> Response<Vec<u8>> {
    let mut response = Response::new(bytes);
    let headers = response.headers_mut();
    headers.insert(CONTENT_TYPE, HeaderValue::from_static(content_type));
    headers.insert(CACHE_CONTROL, HeaderValue::from_static(cache));
    // A site opened in the in-app webview must not be able to read the
    // connected icon library's originals through the gallery protocol.
    if let Some(origin) = origin.filter(|origin| allowed_origin(origin)) {
        headers.insert(ACCESS_CONTROL_ALLOW_ORIGIN, origin.clone());
    }
    response
}

fn status(code: StatusCode) -> Response<Vec<u8>> {
    let mut response = Response::new(Vec::new());
    *response.status_mut() = code;
    response
}

fn serve_thumb<R: Runtime>(
    app: &AppHandle<R>,
    raw: &str,
    origin: Option<&HeaderValue>,
) -> Response<Vec<u8>> {
    let Ok(id) = raw.parse::<usize>() else {
        return status(StatusCode::BAD_REQUEST);
    };
    let gallery = app.state::<Gallery>();
    let Some(bytes) = gallery.thumb(id) else {
        return status(StatusCode::NOT_FOUND);
    };
    bytes_response(
        bytes.to_vec(),
        "image/webp",
        "max-age=31536000, immutable",
        origin,
    )
}

fn serve_original<R: Runtime>(
    app: &AppHandle<R>,
    raw: &str,
    origin: Option<&HeaderValue>,
) -> Response<Vec<u8>> {
    let Ok(id) = raw.parse::<usize>() else {
        return status(StatusCode::BAD_REQUEST);
    };
    let gallery = app.state::<Gallery>();
    let Ok(source) = gallery.original(id) else {
        return status(StatusCode::NOT_FOUND);
    };
    let Ok(bytes) = fs::read(&source) else {
        return status(StatusCode::NOT_FOUND);
    };
    bytes_response(bytes, content_type(&source), "no-store", origin)
}

fn serve<R: Runtime>(
    app: &AppHandle<R>,
    path: &str,
    origin: Option<&HeaderValue>,
) -> Response<Vec<u8>> {
    let mut parts = path.split('/').filter(|part| !part.is_empty());
    match (parts.next(), parts.next(), parts.next()) {
        (Some("index"), None, None) => bytes_response(
            INDEX.to_vec(),
            "application/json; charset=utf-8",
            "no-store",
            origin,
        ),
        (Some("t"), Some(id), None) => serve_thumb(app, id, origin),
        (Some("o"), Some(id), None) => serve_original(app, id, origin),
        _ => status(StatusCode::NOT_FOUND),
    }
}

pub fn protocol<R: Runtime>(
    ctx: UriSchemeContext<'_, R>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let app = ctx.app_handle().clone();
    let path = request.uri().path().to_owned();
    let origin = request.headers().get("origin").cloned();
    tauri::async_runtime::spawn(async move {
        responder.respond(serve(&app, &path, origin.as_ref()));
    });
}

#[tauri::command]
pub fn gallery_state(gallery: State<'_, Gallery>) -> GalleryState {
    gallery.state()
}

/// Asks for an icon library folder and connects it; `None` when cancelled.
#[tauri::command]
pub async fn gallery_connect(
    app: AppHandle,
    gallery: State<'_, Gallery>,
) -> Result<Option<GalleryState>, GalleryError> {
    let mut dialog = app
        .dialog()
        .file()
        .set_title(crate::text::text().pick_icon_library);
    if let Some(window) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&window);
    }
    let Some(picked) = dialog.blocking_pick_folder() else {
        return Ok(None);
    };
    let dir = picked
        .into_path()
        .map_err(|err| GalleryError::Failed(err.to_string()))?;
    if !valid_library(&dir, &gallery.items) {
        return Err(GalleryError::NotLibrary);
    }
    gallery.set_library(dir);
    Ok(Some(gallery.state()))
}

fn same_file(a: &Path, b: &Path) -> bool {
    match (fs::canonicalize(a), fs::canonicalize(b)) {
        (Ok(left), Ok(right)) => left == right,
        _ => false,
    }
}

fn copy_original(source: &Path, dest: &Path) -> Result<SavedOriginal, GalleryError> {
    if same_file(source, dest) {
        return Err(GalleryError::SameFile);
    }
    let bytes = fs::copy(source, dest).map_err(|err| GalleryError::Failed(err.to_string()))?;
    tracing::info!(bytes, "icon original saved");
    Ok(SavedOriginal {
        path: dest.display().to_string(),
        bytes,
    })
}

/// Whether `dest` is `library` itself or lies under it, where an export would
/// write into the source library.
fn inside_library(dest: &Path, library: &Path) -> bool {
    let (Ok(dest), Ok(library)) = (fs::canonicalize(dest), fs::canonicalize(library)) else {
        return false;
    };
    let dest = dest.to_string_lossy().to_lowercase();
    let library = library.to_string_lossy().to_lowercase();
    dest == library
        || dest.starts_with(&format!("{library}\\"))
        || dest.starts_with(&format!("{library}/"))
}

/// Copies the listed relative paths from the library into `dest_root`, keeping
/// the library's folder layout. A file gone from the library counts as missing;
/// an unsafe path or a failed copy counts as failed. `progress` runs after each
/// item with `(done, total)`.
fn export_originals(
    library: &Path,
    dest_root: &Path,
    paths: &[String],
    mut progress: impl FnMut(usize, usize),
) -> ExportCounts {
    let total = paths.len();
    let mut counts = ExportCounts::default();
    for (index, path) in paths.iter().enumerate() {
        if !safe_relative(path) {
            counts.failed += 1;
        } else {
            let source = library.join(path);
            if !source.is_file() {
                counts.missing += 1;
            } else {
                let dest = dest_root.join(path);
                let copied = dest
                    .parent()
                    .map_or(Ok(()), fs::create_dir_all)
                    .and_then(|()| fs::copy(&source, &dest).map(|_| ()));
                if copied.is_ok() {
                    counts.saved += 1;
                } else {
                    counts.failed += 1;
                }
            }
        }
        progress(index + 1, total);
    }
    counts
}

/// Saves one item's original file where the user picks, untouched; `None`
/// when cancelled.
#[tauri::command]
pub async fn gallery_save_original(
    app: AppHandle,
    gallery: State<'_, Gallery>,
    id: usize,
) -> Result<Option<SavedOriginal>, GalleryError> {
    let source = gallery.original(id)?;
    let file_name = source
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "icon.png".to_owned());
    let ext = source
        .extension()
        .and_then(|ext| ext.to_str())
        .map(str::to_ascii_lowercase)
        .unwrap_or_default();
    let mut dialog = app
        .dialog()
        .file()
        .set_title(crate::text::text().save_icon_original)
        .set_file_name(&file_name);
    dialog = match ext.as_str() {
        "webp" => dialog.add_filter("WebP", &["webp"]),
        "jpg" | "jpeg" => dialog.add_filter("JPEG", &["jpg", "jpeg"]),
        _ => dialog.add_filter("PNG", &["png"]),
    };
    if let Some(window) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&window);
    }
    let Some(picked) = dialog.blocking_save_file() else {
        return Ok(None);
    };
    let dest = picked
        .into_path()
        .map_err(|err| GalleryError::Failed(err.to_string()))?;
    copy_original(&source, &dest).map(Some)
}

/// Saves many items' original files into a folder the user picks, keeping the
/// library's folder layout; `None` when cancelled.
#[tauri::command]
pub async fn gallery_save_originals(
    app: AppHandle,
    gallery: State<'_, Gallery>,
    ids: Vec<usize>,
) -> Result<Option<SavedOriginals>, GalleryError> {
    let library = gallery
        .connected_library()
        .ok_or(GalleryError::NotConnected)?;
    let mut seen = HashSet::new();
    let mut paths = Vec::new();
    for id in ids {
        if !seen.insert(id) {
            continue;
        }
        let item = gallery.items.get(id).ok_or(GalleryError::InvalidId)?;
        if !safe_relative(&item.path) {
            return Err(GalleryError::InvalidId);
        }
        paths.push(item.path.clone());
    }
    if paths.is_empty() {
        return Err(GalleryError::InvalidId);
    }
    let mut dialog = app
        .dialog()
        .file()
        .set_title(crate::text::text().pick_export_folder);
    if let Some(window) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&window);
    }
    let Some(picked) = dialog.blocking_pick_folder() else {
        return Ok(None);
    };
    let dest_root = picked
        .into_path()
        .map_err(|err| GalleryError::Failed(err.to_string()))?;
    if inside_library(&dest_root, &library) {
        return Err(GalleryError::InsideLibrary);
    }
    let total = paths.len();
    let _ = app.emit("gallery-export", ExportProgress { done: 0, total });
    let app_handle = app.clone();
    let library_owned = library.clone();
    let dest_owned = dest_root.clone();
    let counts = tauri::async_runtime::spawn_blocking(move || {
        let mut last = 0;
        export_originals(&library_owned, &dest_owned, &paths, |done, total| {
            if done == total || done - last >= 25 {
                last = done;
                let _ = app_handle.emit("gallery-export", ExportProgress { done, total });
            }
        })
    })
    .await
    .map_err(|err| GalleryError::Failed(err.to_string()))?;
    tracing::info!(
        saved = counts.saved,
        missing = counts.missing,
        failed = counts.failed,
        "gallery originals exported"
    );
    Ok(Some(SavedOriginals {
        dir: dest_root.display().to_string(),
        saved: counts.saved,
        missing: counts.missing,
        failed: counts.failed,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_app_and_dev_origins_get_cors_headers() {
        let origin = |value: &'static str| HeaderValue::from_static(value);
        let cors = |value: &'static str| {
            bytes_response(vec![1], "image/png", "no-store", Some(&origin(value)))
                .headers()
                .get(ACCESS_CONTROL_ALLOW_ORIGIN)
                .cloned()
        };
        assert_eq!(
            cors("http://tauri.localhost"),
            Some(origin("http://tauri.localhost"))
        );
        assert_eq!(
            cors("http://localhost:5173"),
            Some(origin("http://localhost:5173"))
        );
        assert_eq!(cors("https://example.com"), None);
        assert_eq!(cors("http://localhost:5174"), None);
        assert_eq!(cors("null"), None);
        let response = bytes_response(vec![1], "image/png", "no-store", None);
        assert!(
            response
                .headers()
                .get(ACCESS_CONTROL_ALLOW_ORIGIN)
                .is_none()
        );
    }

    #[test]
    fn the_bundled_index_and_thumbnail_pack_agree() {
        let (rev, items) = parse_index();
        assert!(!rev.is_empty());
        assert!(items.len() > 30_000, "only {} items", items.len());
        for (id, item) in items.iter().enumerate() {
            assert!(safe_relative(&item.path), "item {id} has an unsafe path");
            assert!(item.length > 0, "item {id} has an empty thumbnail");
            assert!(
                item.offset + item.length <= THUMBS.len(),
                "item {id} points past the thumbnail pack"
            );
        }
        assert!(&THUMBS[items[0].offset..items[0].offset + 4] == b"RIFF");
    }

    #[test]
    fn unsafe_paths_are_refused() {
        for bad in [
            "",
            "/etc/passwd",
            "../a.png",
            "a/../../b.png",
            "a//b.png",
            "a/./b.png",
            "C:/x.png",
            "a\\b.png",
        ] {
            assert!(!safe_relative(bad), "{bad:?} must be refused");
        }
        for good in ["icon.png", "a/b.png", "a b/c d.webp"] {
            assert!(safe_relative(good), "{good:?} must be accepted");
        }
    }

    #[test]
    fn a_library_is_recognized_by_a_spread_of_its_files() {
        let dir = std::env::temp_dir().join(format!("moongazer-gallery-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let paths = [
            "a/one.png",
            "a/two.png",
            "b/three.png",
            "b/four.png",
            "c/five.png",
        ];
        let items: Vec<Item> = paths
            .iter()
            .enumerate()
            .map(|(index, path)| Item {
                path: (*path).to_owned(),
                offset: index,
                length: 1,
            })
            .collect();
        assert!(!valid_library(&dir, &items));
        for path in paths {
            let full = dir.join(path);
            fs::create_dir_all(full.parent().expect("a parent folder")).expect("temp dir");
            fs::write(&full, b"x").expect("temp file");
        }
        assert!(valid_library(&dir, &items));
        // One or two missing files do not unmount the library; most of them gone does.
        fs::remove_file(dir.join("c/five.png")).expect("remove probe");
        assert!(valid_library(&dir, &items));
        fs::remove_file(dir.join("b/four.png")).expect("remove probe");
        assert!(valid_library(&dir, &items));
        fs::remove_file(dir.join("b/three.png")).expect("remove probe");
        assert!(!valid_library(&dir, &items));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn originals_take_their_content_type_from_the_extension() {
        assert_eq!(content_type(Path::new("a/b.png")), "image/png");
        assert_eq!(content_type(Path::new("a/b.WEBP")), "image/webp");
        assert_eq!(content_type(Path::new("a/b.jpg")), "image/jpeg");
        assert_eq!(content_type(Path::new("a/b.jpeg")), "image/jpeg");
    }

    fn temp_dir(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("moongazer-gallery-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn gallery_with(items: Vec<Item>, library: Option<PathBuf>) -> Gallery {
        Gallery {
            items,
            library: Mutex::new(library),
            config: PathBuf::new(),
        }
    }

    #[test]
    fn originals_resolve_only_from_the_connected_library() {
        let root = temp_dir("resolve");
        let library = root.join("library");
        for index in 0..6 {
            let file = library.join(format!("a/icon{index}.png"));
            fs::create_dir_all(file.parent().expect("a parent")).expect("library folder");
            fs::write(&file, b"\x89PNG\r\n\x1a\noriginal").expect("original file");
        }
        let items: Vec<Item> = (0..6)
            .map(|index| Item {
                path: format!("a/icon{index}.png"),
                offset: index,
                length: 4,
            })
            .collect();
        let connected = gallery_with(items.clone(), Some(library.clone()));
        let source = library.join("a/icon0.png");
        assert_eq!(connected.original(0).expect("resolved"), source);
        assert!(matches!(
            connected.original(99),
            Err(GalleryError::InvalidId)
        ));
        let bytes = b"\x89PNG\r\n\x1a\noriginal";
        let dest = root.join("copy.png");
        let saved = copy_original(&source, &dest).expect("copied");
        assert_eq!(saved.bytes, bytes.len() as u64);
        assert_eq!(fs::read(&dest).expect("saved copy"), bytes);
        assert!(matches!(
            copy_original(&source, &source),
            Err(GalleryError::SameFile)
        ));
        let disconnected = gallery_with(items.clone(), None);
        assert!(matches!(
            disconnected.original(0),
            Err(GalleryError::NotConnected)
        ));
        // One file missing from a connected library: still connected, that item gone.
        fs::remove_file(library.join("a/icon2.png")).expect("remove original");
        assert!(matches!(
            connected.original(2),
            Err(GalleryError::MissingOriginal)
        ));
        // A folder with none of the icons is no library at all.
        let empty = gallery_with(items, Some(root.join("empty")));
        assert!(matches!(empty.original(0), Err(GalleryError::NotConnected)));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn exporting_originals_keeps_the_folder_layout_and_counts_failures() {
        let root = temp_dir("export");
        let library = root.join("library");
        let dest = root.join("out");
        fs::create_dir_all(library.join("a")).expect("library");
        fs::write(library.join("a/one.png"), b"one").expect("source");
        fs::write(library.join("a/two.png"), b"two").expect("source");
        let paths = vec![
            "a/one.png".to_owned(),
            "a/gone.png".to_owned(),
            "a/two.png".to_owned(),
            "../escape.png".to_owned(),
        ];
        let mut steps = Vec::new();
        let counts = export_originals(&library, &dest, &paths, |done, total| {
            steps.push((done, total));
        });
        assert_eq!(
            counts,
            ExportCounts {
                saved: 2,
                missing: 1,
                failed: 1
            }
        );
        assert_eq!(steps, vec![(1, 4), (2, 4), (3, 4), (4, 4)]);
        assert_eq!(fs::read(dest.join("a/one.png")).expect("copied"), b"one");
        assert_eq!(fs::read(dest.join("a/two.png")).expect("copied"), b"two");
        assert!(!dest.join("a/gone.png").exists());
        assert!(!root.join("escape.png").exists());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn an_export_folder_inside_the_library_is_refused() {
        let root = temp_dir("inside");
        let library = root.join("library");
        let nested = library.join("out");
        let outside = root.join("out");
        fs::create_dir_all(&nested).expect("nested");
        fs::create_dir_all(&outside).expect("outside");
        assert!(inside_library(&library, &library));
        assert!(inside_library(&nested, &library));
        assert!(!inside_library(&outside, &library));
        let _ = fs::remove_dir_all(&root);
    }
}
