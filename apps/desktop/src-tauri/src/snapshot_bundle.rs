// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Snapshot bundles: chosen snapshots' read times and the exports behind
//! them, written to the desktop as one JSON file, and brought back on another
//! device. Import looks for those files on the desktop itself, so a device
//! with none is told apart before the user picks anything.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use account::Export;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use storage::Outcome;
use tauri::{AppHandle, Manager, State};

use crate::snapshots::{SnapshotError, Storage, export_text, now_ms};

/// What the bundle's `format` says it is.
const FORMAT: &str = "TRAVEL_LOG_SNAPSHOTS";
const VERSION: u64 = 1;

#[derive(Deserialize, Serialize)]
struct Bundle {
    format: String,
    version: u64,
    #[serde(rename = "exportedAt")]
    exported_at: i64,
    snapshots: Vec<BundleEntry>,
}

#[derive(Deserialize, Serialize)]
struct BundleEntry {
    #[serde(rename = "takenAt")]
    taken_at: i64,
    export: Value,
}

/// Where a bundle went, and how many time points it holds.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BundleWritten {
    pub path: String,
    pub count: usize,
    pub bytes: usize,
}

/// One time point of a bundle found on this device.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BundlePoint {
    /// Where it sits in the bundle's own list; sent back when importing.
    pub index: usize,
    pub taken_at: i64,
    pub uid: Option<u64>,
    /// This device already holds a snapshot with the same content.
    pub existing: bool,
}

/// A bundle file found on the desktop.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FoundBundle {
    pub path: String,
    pub name: String,
    pub exported_at: i64,
    pub snapshots: Vec<BundlePoint>,
}

/// How many of the chosen time points were saved, and how many were here already.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BundleImported {
    pub added: usize,
    pub skipped: usize,
}

/// Writes the snapshots `ids` names (head rows too) to a bundle file on the
/// desktop under `file_name`.
#[tauri::command]
pub async fn export_snapshot_bundle(
    app: AppHandle,
    storage: State<'_, Storage>,
    ids: Vec<i64>,
    file_name: String,
) -> Result<BundleWritten, SnapshotError> {
    let desktop = desktop_dir(&app)?;
    write_bundle(&storage, &ids, &desktop, &file_name)
}

/// The bundles on the desktop whose names start with `prefix`, newest first;
/// each time point says whether this device already has its content.
#[tauri::command]
pub async fn scan_snapshot_bundles(
    app: AppHandle,
    storage: State<'_, Storage>,
    prefix: String,
) -> Result<Vec<FoundBundle>, SnapshotError> {
    let desktop = desktop_dir(&app)?;
    scan_bundles(&storage, &desktop, &prefix)
}

/// Saves the chosen time points (by their index in the bundle) of the bundle
/// at `path`; time points this device already has are skipped.
#[tauri::command]
pub async fn import_snapshot_bundle(
    storage: State<'_, Storage>,
    path: String,
    indices: Vec<usize>,
) -> Result<BundleImported, SnapshotError> {
    import_bundle(&storage, Path::new(&path), &indices)
}

fn desktop_dir(app: &AppHandle) -> Result<PathBuf, SnapshotError> {
    app.path()
        .desktop_dir()
        .map_err(|err| SnapshotError::Save(err.to_string()))
}

/// Reads and checks a bundle file; `None` for anything else, or a bundle of
/// a format version this app does not know.
fn read_bundle(path: &Path) -> Option<Bundle> {
    let bytes = std::fs::read(path).ok()?;
    let bundle: Bundle = serde_json::from_slice(&bytes).ok()?;
    (bundle.format == FORMAT && bundle.version == VERSION).then_some(bundle)
}

/// The export a bundle entry holds, checked as a Leyline export.
fn entry_export(entry: &BundleEntry) -> Result<Export, SnapshotError> {
    account::from_value(entry.export.clone()).map_err(SnapshotError::from)
}

/// When snapshot `id` was read: from its row, or for a head row from its batch.
fn snapshot_taken_at(storage: &Storage, id: i64) -> Result<Option<i64>, SnapshotError> {
    storage.with_db(|db| {
        if id < 0 {
            let Some(batch) = id.checked_neg() else {
                return Ok(None);
            };
            Ok(db.head(batch)?.map(|row| row.taken_at))
        } else {
            db.taken_at(id)
        }
    })
}

fn write_bundle(
    storage: &Storage,
    ids: &[i64],
    desktop: &Path,
    file_name: &str,
) -> Result<BundleWritten, SnapshotError> {
    if file_name.is_empty() || file_name.contains(['/', '\\', ':']) || file_name.contains("..") {
        return Err(SnapshotError::Save(format!(
            "invalid bundle file name: {file_name}"
        )));
    }
    let mut seen = HashSet::new();
    let mut entries = Vec::new();
    for &id in ids {
        if !seen.insert(id) {
            continue;
        }
        let Some(text) = export_text(storage, id)? else {
            continue;
        };
        let Some(taken_at) = snapshot_taken_at(storage, id)? else {
            continue;
        };
        let export: Value =
            serde_json::from_str(&text).map_err(|err| SnapshotError::Storage(err.to_string()))?;
        entries.push(BundleEntry { taken_at, export });
    }
    if entries.is_empty() {
        return Err(SnapshotError::NotKept);
    }
    entries.sort_by_key(|entry| entry.taken_at);
    let bundle = Bundle {
        format: FORMAT.to_owned(),
        version: VERSION,
        exported_at: now_ms(),
        snapshots: entries,
    };
    let bytes = serde_json::to_vec(&bundle).map_err(|err| SnapshotError::Save(err.to_string()))?;
    std::fs::create_dir_all(desktop).map_err(|err| SnapshotError::Save(err.to_string()))?;
    let path = desktop.join(file_name);
    std::fs::write(&path, &bytes).map_err(|err| SnapshotError::Save(err.to_string()))?;
    tracing::info!(
        snapshots = bundle.snapshots.len(),
        bytes = bytes.len(),
        "snapshot bundle exported"
    );
    Ok(BundleWritten {
        path: path.display().to_string(),
        count: bundle.snapshots.len(),
        bytes: bytes.len(),
    })
}

fn scan_bundles(
    storage: &Storage,
    desktop: &Path,
    prefix: &str,
) -> Result<Vec<FoundBundle>, SnapshotError> {
    if prefix.is_empty() {
        return Ok(Vec::new());
    }
    let Ok(reading) = std::fs::read_dir(desktop) else {
        return Ok(Vec::new());
    };
    let mut paths: Vec<PathBuf> = reading
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_file())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| {
                    name.starts_with(prefix) && name.to_ascii_lowercase().ends_with(".json")
                })
        })
        .collect();
    paths.sort();
    let mut found = Vec::new();
    for path in paths {
        let Some(bundle) = read_bundle(&path) else {
            continue;
        };
        let mut points = Vec::new();
        for (index, entry) in bundle.snapshots.iter().enumerate() {
            let Ok(export) = entry_export(entry) else {
                continue;
            };
            let existing = storage.with_db(|db| db.has_content(&export.content_hash))?;
            points.push(BundlePoint {
                index,
                taken_at: if entry.taken_at > 0 {
                    entry.taken_at
                } else {
                    export.taken_at().unwrap_or(bundle.exported_at)
                },
                uid: export.uid(),
                existing,
            });
        }
        if points.is_empty() {
            continue;
        }
        let name = path
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or_default()
            .to_owned();
        found.push(FoundBundle {
            path: path.display().to_string(),
            name,
            exported_at: bundle.exported_at,
            snapshots: points,
        });
    }
    found.sort_by(|a, b| {
        b.exported_at
            .cmp(&a.exported_at)
            .then_with(|| a.name.cmp(&b.name))
    });
    tracing::info!(bundles = found.len(), "snapshot bundles scanned");
    Ok(found)
}

fn import_bundle(
    storage: &Storage,
    path: &Path,
    indices: &[usize],
) -> Result<BundleImported, SnapshotError> {
    let bundle = read_bundle(path).ok_or_else(|| {
        SnapshotError::Invalid(format!("not a snapshot bundle: {}", path.display()))
    })?;
    let mut chosen: Vec<usize> = indices.to_vec();
    chosen.sort_unstable();
    chosen.dedup();
    let now = now_ms();
    let mut added = 0;
    let mut skipped = 0;
    for index in chosen {
        let entry = bundle.snapshots.get(index).ok_or_else(|| {
            SnapshotError::Invalid(format!("the bundle has no time point {index}"))
        })?;
        let raw = serde_json::to_vec(&entry.export)
            .map_err(|err| SnapshotError::Invalid(err.to_string()))?;
        let export = account::from_value(entry.export.clone())?;
        let taken_at = if entry.taken_at > 0 {
            entry.taken_at
        } else {
            export.taken_at().unwrap_or(now)
        };
        match storage.import_bundle_entry(&export, &raw, taken_at)? {
            Outcome::Saved { .. } => added += 1,
            Outcome::Duplicate { .. } => skipped += 1,
            Outcome::NeedsConfirmation { .. } => {}
        }
    }
    crate::retention::enforce(storage);
    tracing::info!(added, skipped, "snapshot bundle imported");
    Ok(BundleImported { added, skipped })
}

#[cfg(test)]
mod tests {
    use storage::Check;

    use super::*;

    /// A synthetic Leyline export; `weapons` gives each one its own content.
    fn leyline(weapons: usize) -> String {
        let weapon = serde_json::json!({
            "key": "FakeBlade", "level": 1, "ascension": 0, "refinement": 1,
            "location": "", "lock": false, "gi_guid": "101"
        });
        serde_json::json!({
            "format": "GOOD", "version": 3, "source": "Moongazer", "leyline": 1,
            "timestamp": 1_000 + weapons,
            "weapons": vec![weapon; weapons],
            "gi_player": {"uid": 111_111_111}
        })
        .to_string()
    }

    /// Saves `text` as a snapshot read at `taken_at`; its id.
    fn save(storage: &Storage, text: &str, taken_at: i64) -> i64 {
        let export = account::parse(text.as_bytes()).unwrap();
        storage
            .with_db(|db| {
                let outcome = db.import(
                    &export,
                    text.as_bytes(),
                    taken_at,
                    1,
                    Check::Confirmed,
                    None,
                )?;
                Ok(match outcome {
                    Outcome::Saved { snapshot } => snapshot.id,
                    other => panic!("unexpected outcome {other:?}"),
                })
            })
            .unwrap()
    }

    fn scratch(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("travel-log-bundle-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn a_bundle_keeps_the_read_times_and_comes_back_on_another_device() {
        let desktop = scratch("roundtrip");
        let first = leyline(1);
        let second = leyline(2);
        let source = Storage::in_memory();
        let (one, two) = (save(&source, &first, 5_000), save(&source, &second, 9_000));

        // Given back to front: the bundle sorts them by read time.
        let written = write_bundle(&source, &[two, one], &desktop, "snap_a.json").unwrap();
        assert_eq!(written.count, 2);
        assert!(Path::new(&written.path).is_file());

        // Not a bundle, or not under the prefix: left out of the scan.
        std::fs::write(desktop.join("snap_other.json"), "{\"hello\": 1}").unwrap();
        std::fs::write(desktop.join("elsewhere.json"), "{}").unwrap();

        let target = Storage::in_memory();
        let found = scan_bundles(&target, &desktop, "snap_").unwrap();
        assert_eq!(found.len(), 1);
        let bundle = &found[0];
        assert_eq!(bundle.name, "snap_a.json");
        assert_eq!(
            bundle
                .snapshots
                .iter()
                .map(|point| (point.index, point.taken_at, point.uid, point.existing))
                .collect::<Vec<_>>(),
            vec![
                (0, 5_000, Some(111_111_111), false),
                (1, 9_000, Some(111_111_111), false)
            ]
        );

        // The first time point alone; then the bundle again, which skips it.
        let done = import_bundle(&target, Path::new(&bundle.path), &[0]).unwrap();
        assert_eq!((done.added, done.skipped), (1, 0));
        let again = import_bundle(&target, Path::new(&bundle.path), &[0, 1, 1]).unwrap();
        assert_eq!((again.added, again.skipped), (1, 1));

        // The read times are the bundle's, not the exports' own timestamps.
        let times: Vec<i64> = target
            .with_db(|db| db.list())
            .unwrap()
            .into_iter()
            .map(|row| row.taken_at)
            .collect();
        assert_eq!(times, vec![9_000, 5_000]);

        let rescan = scan_bundles(&target, &desktop, "snap_").unwrap();
        assert!(rescan[0].snapshots.iter().all(|point| point.existing));

        let _ = std::fs::remove_dir_all(&desktop);
    }

    #[test]
    fn a_bundle_refuses_paths_and_empty_picks() {
        let desktop = scratch("guards");
        let storage = Storage::in_memory();
        let one = save(&storage, &leyline(1), 1_000);
        assert!(matches!(
            write_bundle(&storage, &[], &desktop, "snap_a.json"),
            Err(SnapshotError::NotKept)
        ));
        for bad in ["", "..\\snap.json", "sub/snap.json", "c:snap.json"] {
            assert!(matches!(
                write_bundle(&storage, &[one], &desktop, bad),
                Err(SnapshotError::Save(_))
            ));
        }
        assert!(scan_bundles(&storage, &desktop, "").unwrap().is_empty());
        assert!(matches!(
            import_bundle(&storage, &desktop.join("missing.json"), &[0]),
            Err(SnapshotError::Invalid(_))
        ));
        let _ = std::fs::remove_dir_all(&desktop);
    }

    /// A desktop folder that does not exist holds no bundles.
    #[test]
    fn a_scan_without_a_desktop_finds_nothing() {
        let storage = Storage::in_memory();
        assert!(
            scan_bundles(&storage, Path::new(""), "snap_")
                .unwrap()
                .is_empty()
        );
    }
}
