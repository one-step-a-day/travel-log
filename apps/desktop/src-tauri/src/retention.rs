// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! How long snapshots are kept: the most days of them the app holds on to,
//! which it keeps to as each snapshot is saved, and deleting the ones the
//! page picks out.
//!
//! Fork addition.

use std::collections::HashSet;

use storage::Db;
use tauri::State;

use crate::snapshots::{SnapshotError, Storage, now_ms};

/// The setting that holds the most days of snapshots; empty keeps them all.
pub(crate) const KEY: &str = "snapshot_keep_days";

/// A day in milliseconds.
const DAY_MS: i64 = 24 * 60 * 60 * 1000;

/// The most days of snapshots kept; null keeps them all.
#[tauri::command]
pub fn snapshot_keep_days(storage: State<'_, Storage>) -> Option<u32> {
    keep_days(&storage)
}

/// Sets the most days of snapshots kept; null keeps them all.
#[tauri::command]
pub fn set_snapshot_keep_days(
    storage: State<'_, Storage>,
    days: Option<u32>,
) -> Result<(), SnapshotError> {
    // A zero-day limit would delete every older snapshot on the next save.
    let value = days.map_or_else(String::new, |days| days.max(1).to_string());
    storage.set_setting(KEY, &value)
}

/// Deletes the snapshots `ids` names, each with what its session held of it.
/// How many of them were there.
#[tauri::command]
pub fn delete_snapshots(
    storage: State<'_, Storage>,
    ids: Vec<i64>,
) -> Result<usize, SnapshotError> {
    storage.with_db(|db| delete_listed(db, &ids))
}

/// Deletes the snapshots older than the stored limit, when there is one: as
/// each snapshot is saved, so the app never holds more than it says.
pub fn enforce(storage: &Storage) {
    let Some(days) = keep_days(storage) else {
        return;
    };
    let before = now_ms() - i64::from(days) * DAY_MS;
    let gone = storage.with_db(|db| {
        let ids = older_than(db, before)?;
        for id in &ids {
            db.delete(*id)?;
        }
        Ok(ids.len())
    });
    match gone {
        Ok(0) => {}
        Ok(snapshots) => tracing::info!(snapshots, days, "snapshots over the limit deleted"),
        Err(err) => tracing::error!(error = ?err, "deleting the snapshots over the limit failed"),
    }
}

/// The stored limit; `None` keeps every snapshot.
pub fn keep_days(storage: &Storage) -> Option<u32> {
    storage.setting(KEY)?.trim().parse().ok()
}

/// Snapshots read before this time are past the stored keep-days limit;
/// `None` while every snapshot is kept.
pub fn expires_before(storage: &Storage) -> Option<i64> {
    let days = keep_days(storage)?;
    Some(now_ms() - i64::from(days) * DAY_MS)
}

/// The snapshots `ids` names that are listed, deleted; how many they were.
fn delete_listed(db: &mut Db, ids: &[i64]) -> anyhow::Result<usize> {
    let listed: HashSet<i64> = db
        .list()?
        .into_iter()
        .filter(|snapshot| snapshot.id > 0)
        .map(|snapshot| snapshot.id)
        .collect();
    let unique: HashSet<i64> = ids.iter().copied().collect();
    let mut gone = 0;
    for id in unique {
        if listed.contains(&id) {
            db.delete(id)?;
            gone += 1;
        }
    }
    Ok(gone)
}

/// The snapshots taken before `before`; a head row is no snapshot.
fn older_than(db: &Db, before: i64) -> anyhow::Result<Vec<i64>> {
    Ok(db
        .list()?
        .into_iter()
        .filter(|snapshot| snapshot.id > 0 && snapshot.taken_at < before)
        .map(|snapshot| snapshot.id)
        .collect())
}

#[cfg(test)]
mod tests {
    use storage::{Check, Outcome};

    use super::*;

    /// A synthetic Leyline file; `taken_at` makes its content unique.
    fn export_text(taken_at: i64, uid: u64) -> String {
        format!(
            r#"{{"format": "GOOD", "version": 3, "source": "Teyvat.me", "leyline": 1,
                "timestamp": {taken_at}, "characters": [], "weapons": [], "artifacts": [],
                "materials": {{"Mora": {taken_at}}}, "gi_player": {{"uid": {uid}}}}}"#
        )
    }

    /// Saves a snapshot taken at `taken_at`; its id.
    fn save(db: &mut Db, taken_at: i64) -> i64 {
        let text = export_text(taken_at, 7);
        let export = account::parse(text.as_bytes()).expect("the export parses");
        match db
            .import(
                &export,
                text.as_bytes(),
                taken_at,
                taken_at,
                Check::Mark,
                None,
            )
            .expect("the snapshot is saved")
        {
            Outcome::Saved { snapshot } => snapshot.id,
            other => panic!("expected a saved snapshot, got {other:?}"),
        }
    }

    fn saved_ids(db: &Db) -> Vec<i64> {
        db.list()
            .expect("the list reads")
            .into_iter()
            .filter(|snapshot| snapshot.id > 0)
            .map(|snapshot| snapshot.id)
            .collect()
    }

    #[test]
    fn only_the_snapshots_named_are_deleted() {
        let mut db = Db::open_in_memory().expect("the database opens");
        let first = save(&mut db, 1_000);
        let second = save(&mut db, 2_000);
        // A head row's id and one that was never there go untouched.
        let gone = delete_listed(&mut db, &[second, -3, 999]).expect("the snapshots are deleted");
        assert_eq!(gone, 1);
        assert_eq!(saved_ids(&db), [first]);
    }

    #[test]
    fn a_repeated_id_is_deleted_and_counted_once() {
        let mut db = Db::open_in_memory().expect("the database opens");
        let first = save(&mut db, 1_000);
        let second = save(&mut db, 2_000);
        let gone =
            delete_listed(&mut db, &[first, first, second]).expect("the snapshots are deleted");
        assert_eq!(gone, 2);
        assert!(saved_ids(&db).is_empty());
    }

    #[test]
    fn only_the_snapshots_older_than_the_limit_are_listed() {
        let mut db = Db::open_in_memory().expect("the database opens");
        let old = save(&mut db, 1_000);
        let new = save(&mut db, 5_000);
        assert_eq!(older_than(&db, 3_000).expect("the list reads"), [old]);
        assert_eq!(
            older_than(&db, 1_000).expect("the list reads"),
            Vec::<i64>::new()
        );
        assert_eq!(older_than(&db, 9_000).expect("the list reads"), [new, old]);
    }
}
