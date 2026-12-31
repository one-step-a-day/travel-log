// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! What an account's exports say of its past Imaginarium Theater seasons and
//! Spiral Abyss chambers. A login tells the running period only, so the
//! Challenges page finds the past ones in the older exports: those still
//! kept, and what was kept of those that are gone.

use std::time::Instant;

use account::abyss::Chambers;
use account::theater::Sight;
use serde::Serialize;
use tauri::State;

use crate::snapshots::{SnapshotError, Storage};

#[derive(Serialize)]
pub struct History {
    /// What each export said of the theater, by when it was read, the oldest first.
    theater: Vec<Sight>,
    /// The stars by chamber of each Abyss period, one entry a period.
    abyss: Vec<Chambers>,
}

/// What the exports of the account `uid` say: what was kept of the exports that are gone, and
/// what the kept exports of the snapshots `ids` (the account's) tell. Exports that do not parse,
/// or tell neither, are left out. Parsed here, as the material history is: the page would
/// otherwise load every export whole.
#[tauri::command]
pub async fn challenge_history(
    storage: State<'_, Storage>,
    uid: Option<u64>,
    ids: Vec<i64>,
) -> Result<History, SnapshotError> {
    // Read under the lock, parsed outside it: auto sync writes meanwhile.
    let (gone, kept) = storage.with_db(|db| {
        let gone = uid
            .map(|uid| anyhow::Ok((db.kept_theater(uid)?, db.kept_abyss(uid)?)))
            .transpose()?;
        Ok((gone.unwrap_or_default(), db.kept_exports(&ids)?))
    })?;
    tauri::async_runtime::spawn_blocking(move || {
        let started = Instant::now();
        let exports = kept.len();
        let (mut theater, mut abyss) = gone;
        let (seasons, periods) = (theater.len(), abyss.len());
        for export in &kept {
            let Ok(raw) = export.inflate() else {
                continue;
            };
            let told = account::challenges::told(&raw);
            theater.extend(told.theater.map(|theater| Sight {
                taken_at: export.taken_at,
                theater,
            }));
            if let Some(chambers) = told.abyss {
                account::abyss::add(&mut abyss, chambers);
            }
        }
        // Stable: at the same moment the kept export comes after, and stands.
        theater.sort_by_key(|sight| sight.taken_at);
        tracing::info!(
            exports,
            seasons,
            periods,
            theater = theater.len(),
            abyss = abyss.len(),
            ms = started.elapsed().as_millis(),
            "challenge history read"
        );
        History { theater, abyss }
    })
    .await
    .map_err(|err| SnapshotError::Storage(err.to_string()))
}
