// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! One check per process and route, independent of the webview's visibility and the
//! software updater. Only the manifest is read by the background task.

use std::path::{Path, PathBuf};
use std::time::Duration;

use anyhow::{Result, ensure};
use reqwest::header::{CONTENT_TYPE, HeaderMap, HeaderValue};
use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex;

use super::{
    API_ROOT, Cached, Dataset, MAX_BYTES, Slot, now, read_json, request, store, valid_version,
};

const HOUR: u64 = 3600;

#[derive(Deserialize, Serialize)]
struct Entry {
    version: String,
}

#[derive(Deserialize, Serialize)]
struct Versions {
    #[serde(rename = "maps.spincrystals")]
    markers: Option<Entry>,
    #[serde(rename = "guides.characters")]
    guides: Option<Entry>,
    #[serde(rename = "gear.presets")]
    presets: Option<Entry>,
    #[serde(rename = "gear.teams")]
    teams: Option<Entry>,
    #[serde(rename = "zh.wishes")]
    zh_wishes: Option<Entry>,
    #[serde(rename = "en.wishes")]
    en_wishes: Option<Entry>,
    /// Kept in the file for a later version that knows them: its ETag covers them too, so the
    /// server would not send them again.
    #[serde(flatten)]
    others: serde_json::Map<String, serde_json::Value>,
}

impl Versions {
    fn get(&self, kind: Dataset) -> Option<&str> {
        match kind {
            Dataset::Spincrystals => self.markers.as_ref(),
            Dataset::Characters => self.guides.as_ref(),
            Dataset::Gear => self.presets.as_ref(),
            Dataset::Teams => self.teams.as_ref(),
            Dataset::ZhWishes => self.zh_wishes.as_ref(),
            Dataset::EnWishes => self.en_wishes.as_ref(),
        }
        .map(|entry| entry.version.as_str())
        .filter(|v| valid_version(v))
    }
}

#[derive(Deserialize, Serialize)]
struct Manifest {
    root: String,
    checked_at: u64,
    etag: Option<String>,
    data: Versions,
}

impl Manifest {
    fn valid(&self, root: &Url) -> bool {
        self.root == root.as_str()
            && [
                Dataset::Spincrystals,
                Dataset::Characters,
                Dataset::Gear,
                Dataset::Teams,
                Dataset::ZhWishes,
                Dataset::EnWishes,
            ]
            .into_iter()
            .any(|kind| self.data.get(kind).is_some())
    }

    fn read(path: &Path, root: &Url) -> Option<Self> {
        let stored = read_json::<Self>(path, MAX_BYTES).and_then(|stored| {
            ensure!(
                stored.as_ref().is_none_or(|m| m.valid(root)),
                "invalid manifest"
            );
            Ok(stored)
        });
        stored.unwrap_or_else(|err| {
            tracing::warn!(error = %format!("{err:#}"), "public manifest cache unreadable");
            None
        })
    }
}

struct State {
    current: Option<Manifest>,
    attempted_at: Option<u64>,
}

impl State {
    fn remaining(&self, stamp: u64) -> u64 {
        self.attempted_at
            .and_then(|then| stamp.checked_sub(then))
            .map_or(0, |age| HOUR.saturating_sub(age))
    }

    /// The manifest while it still tells what the server has.
    fn fresh(&self, stamp: u64) -> Option<&Manifest> {
        self.current.as_ref().filter(|current| {
            stamp
                .checked_sub(current.checked_at)
                .is_some_and(|age| age < HOUR)
        })
    }

    fn target(&self, kind: Dataset, cached: Option<&Cached>, stamp: u64) -> Option<String> {
        let current = self.fresh(stamp)?;
        let version = current.data.get(kind)?;
        // A page may have already fetched fresher data on a cache miss.
        if let Some(old) = cached
            && old.checked_at > current.checked_at
            && old.data.version() != version
        {
            return None;
        }
        Some(version.to_owned())
    }
}

pub(super) struct Service {
    /// Sends no device ID.
    pub(super) client: Client,
    /// Sends the device ID with every request; `None` on a PC that has none.
    pub(super) identified: Option<Client>,
    pub(super) root: Url,
    file: PathBuf,
    state: Mutex<State>,
    markers: Mutex<Slot>,
    guides: Mutex<Slot>,
    presets: Mutex<Slot>,
    teams: Mutex<Slot>,
    zh_wishes: Mutex<Slot>,
    en_wishes: Mutex<Slot>,
}

impl Service {
    pub(super) fn new(client: Client, root: Url, dir: PathBuf) -> Self {
        let file = dir.join("manifest.json");
        let current = Manifest::read(&file, &root);
        let attempted_at = current.as_ref().map(|m| m.checked_at);
        Self {
            client,
            identified: None,
            root,
            file,
            state: Mutex::new(State {
                current,
                attempted_at,
            }),
            markers: Mutex::default(),
            guides: Mutex::default(),
            presets: Mutex::default(),
            teams: Mutex::default(),
            zh_wishes: Mutex::default(),
            en_wishes: Mutex::default(),
        }
    }

    /// reqwest fixes a client's headers when it is built, so there are two to pick from.
    pub(super) fn client(&self, identified: bool) -> &Client {
        self.identified
            .as_ref()
            .filter(|_| identified)
            .unwrap_or(&self.client)
    }

    pub(super) fn installed(&self, kind: Dataset) -> &Mutex<Slot> {
        match kind {
            Dataset::Spincrystals => &self.markers,
            Dataset::Characters => &self.guides,
            Dataset::Gear => &self.presets,
            Dataset::Teams => &self.teams,
            Dataset::ZhWishes => &self.zh_wishes,
            Dataset::EnWishes => &self.en_wishes,
        }
    }

    /// Whether a manifest that is still good leaves the index out.
    pub(super) fn lacks(&self, kind: Dataset) -> bool {
        self.state.try_lock().is_ok_and(|state| {
            state
                .fresh(now())
                .is_some_and(|current| current.data.get(kind).is_none())
        })
    }

    async fn fetch(&self, state: &mut State, clock: impl FnOnce() -> u64) -> Result<()> {
        let etag = state.current.as_ref().and_then(|m| m.etag.as_deref());
        let url = self.root.join("manifest")?;
        let client = self.client(crate::report::on());
        let response = request::<Versions>(client, url, etag).await;
        let stamp = clock();
        state.attempted_at = Some(stamp);
        if let Some((data, etag)) = response? {
            let next = Manifest {
                root: self.root.to_string(),
                checked_at: stamp,
                etag,
                data,
            };
            ensure!(next.valid(&self.root), "empty manifest");
            state.current = Some(next);
        } else if let Some(old) = &mut state.current {
            old.checked_at = stamp;
        }
        if let Some(current) = &state.current
            && let Err(err) = store(&self.file, current)
        {
            tracing::warn!(error = %format!("{err:#}"), "public manifest not cached");
        }
        Ok(())
    }

    /// Startup, the timer and a visible page can all reach the deadline at once.
    pub(super) async fn check(&self, mut clock: impl FnMut() -> u64) -> bool {
        let mut state = self.state.lock().await;
        if state.remaining(clock()) > 0 {
            return false;
        }
        if let Err(err) = self.fetch(&mut state, clock).await {
            // Keep the old ETag for the next poll. Pages use individual validation meanwhile.
            tracing::warn!(error = %format!("{err:#}"), "public manifest unavailable");
        }
        true
    }

    async fn check_notifying(&self, notify: impl FnOnce()) {
        if self.check(now).await {
            notify();
        }
    }

    pub(super) async fn target(
        &self,
        kind: Dataset,
        cached: Option<&Cached>,
        notify: impl FnOnce(),
    ) -> Option<String> {
        if cached.is_none() {
            // A first download has no local content to compare and must not wait for discovery.
            return self.state.try_lock().ok()?.target(kind, None, now());
        }
        self.check_notifying(notify).await;
        self.state.lock().await.target(kind, cached, now())
    }
}

pub(super) fn notify(app: &AppHandle) {
    let _ = app.emit("public-manifest-checked", ());
}

/// The status the server answered an error report with; `None` when no answer came.
pub(crate) async fn post_errors(app: &AppHandle, body: Vec<u8>) -> Option<u16> {
    let service = app.try_state::<Service>()?;
    let url = service.root.join("errors").ok()?;
    post(service.identified.as_ref()?, url, body).await
}

pub(super) async fn post(client: &Client, url: Url, body: Vec<u8>) -> Option<u16> {
    let request = client
        .post(url)
        .header(CONTENT_TYPE, "application/json")
        .body(body);
    Some(request.send().await.ok()?.status().as_u16())
}

pub(super) const DEVICE_HEADER: &str = "x-moongazer-id";

/// A client for the app's own server, which tells the device by `device` on every request.
pub(super) fn client(device: Option<&'static str>) -> reqwest::ClientBuilder {
    let mut headers = HeaderMap::new();
    if let Some(id) = device {
        headers.insert(DEVICE_HEADER, HeaderValue::from_static(id));
    }
    Client::builder()
        .user_agent(crate::user_agent::moongazer())
        .default_headers(headers)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
}

pub fn start(app: &AppHandle, dir: PathBuf) {
    let root = Url::parse(API_ROOT).expect("the built-in public API root is a valid URL");
    // reqwest is built without a crypto provider, and the first install wins.
    let _ = rustls::crypto::ring::default_provider().install_default();
    let plain = match client(None).build() {
        Ok(plain) => plain,
        Err(err) => {
            let error = format!("{:#}", anyhow::Error::from(err));
            tracing::warn!(error, "public data client unavailable");
            return;
        }
    };
    let mut service = Service::new(plain, root, dir);
    service.identified = crate::device::id().and_then(|id| client(Some(id)).build().ok());
    app.manage(service);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let service = app.state::<Service>();
        loop {
            service.check_notifying(|| notify(&app)).await;
            // Recheck the wall clock after suspend, without polling the network every minute.
            let wait = service.state.lock().await.remaining(now()).clamp(1, 60);
            tokio::time::sleep(Duration::from_secs(wait)).await;
        }
    });
}
