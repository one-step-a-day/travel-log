// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Where updates come from: this build's configured primary source, and for
//! upstream releases only the CNB mirror (cnb.cool) as well. The mirror's
//! latest.json names its own copies of the files, so a download comes from
//! where the check went; the updater checks their signatures either way.
//! Fork builds keep their own GitHub Releases endpoint for every route and
//! never use upstream's mirror, so they cannot install an upstream package.

use std::time::{Duration, Instant};

use reqwest::Client;
use reqwest::header::RANGE;
use serde::Deserialize;
use tauri::Url;

/// tauri.conf.json lists this one: the chosen sources stand in for it.
const GITHUB_ENDPOINT: &str =
    "https://github.com/Moongazer-Project/Moongazer/releases/latest/download/latest.json";
/// The mirror marks a release its latest only once its files check out.
const CNB_ENDPOINT: &str =
    "https://cnb.cool/capybara_sea/moongazer/-/releases/latest/download/latest.json";
/// How long each source's check may take when there are two, and each request
/// of a speed sample.
pub const CHECK_TIMEOUT: Duration = Duration::from_secs(15);
/// A speed sample reads this much of a package, or what comes in time.
const SAMPLE_BYTES: u64 = 1 << 20;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Source {
    Github,
    Cnb,
}

/// The update source picked on the About page.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Route {
    Auto,
    Github,
    Cnb,
}

pub fn endpoint(source: Source) -> Url {
    let url = match source {
        Source::Github => GITHUB_ENDPOINT,
        Source::Cnb => CNB_ENDPOINT,
    };
    url.parse().expect("the endpoints are valid URLs")
}

/// Whether a URL points at a local test server, whose configured address is kept as is.
fn local(url: &Url) -> bool {
    matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "::1"))
}

/// The addresses to check. A local test server keeps its configured address.
/// A release uses its configured primary source (the fork's own GitHub
/// releases, or upstream's); the CNB mirror belongs to upstream, so only a
/// build configured for upstream's endpoint has that mirror.
pub fn endpoints(configured: &[String], route: Route) -> Vec<Url> {
    let parsed: Vec<Url> = configured
        .iter()
        .filter_map(|url| url.parse().ok())
        .collect();
    if parsed.is_empty() || parsed.iter().any(local) {
        return parsed;
    }
    let github = parsed[0].clone();
    let mirror = (github.as_str() == GITHUB_ENDPOINT).then(|| endpoint(Source::Cnb));
    match route {
        Route::Auto => match mirror {
            Some(cnb) => vec![github, cnb],
            None => vec![github],
        },
        Route::Github => vec![github],
        Route::Cnb => match mirror {
            Some(cnb) => vec![cnb],
            None => vec![github],
        },
    }
}

/// Orders the releases' plain x.y.z versions, so that 0.4.10 comes after 0.4.9.
pub fn version_key(version: &str) -> Vec<u64> {
    version
        .split('.')
        .map(|part| part.parse().unwrap_or(0))
        .collect()
}

/// How fast each of `urls` downloads, sampled all at once; none for one
/// whose sample failed.
pub async fn speeds(urls: Vec<Url>) -> Vec<Option<u64>> {
    let client = match client() {
        Ok(client) => client,
        Err(err) => {
            tracing::warn!(error = %err, "no client to sample downloads");
            return vec![None; urls.len()];
        }
    };
    let tasks: Vec<_> = urls
        .into_iter()
        .map(|url| {
            let client = client.clone();
            tauri::async_runtime::spawn(async move { sample(&client, url).await })
        })
        .collect();
    let mut speeds = Vec::with_capacity(tasks.len());
    for task in tasks {
        let sampled = task.await.map_err(|err| err.to_string()).and_then(|s| s);
        if let Err(err) = &sampled {
            tracing::warn!(error = %err, "download sample failed");
        }
        speeds.push(sampled.ok());
    }
    speeds
}

/// The fastest of `speeds`: the first on a tie, none when none came through.
pub fn fastest(speeds: &[Option<u64>]) -> Option<usize> {
    let mut best: Option<(usize, u64)> = None;
    for (index, speed) in speeds.iter().enumerate() {
        if let Some(speed) = *speed
            && best.is_none_or(|(_, top)| speed > top)
        {
            best = Some((index, speed));
        }
    }
    best.map(|(index, _)| index)
}

fn client() -> Result<Client, String> {
    // reqwest is built without a crypto provider; the updater installs ring.
    let _ = rustls::crypto::ring::default_provider().install_default();
    Client::builder()
        .user_agent(crate::user_agent::moongazer())
        .timeout(CHECK_TIMEOUT)
        .build()
        .map_err(|err| err.to_string())
}

/// The source a package comes from, by its host.
pub fn source_of(url: &Url) -> Source {
    if url.host_str() == Some("cnb.cool") {
        Source::Cnb
    } else {
        Source::Github
    }
}

/// A request's error without its address, which for a download carries a
/// long signed query.
fn describe(err: reqwest::Error) -> String {
    err.without_url().to_string()
}

/// Bytes a second over the first part of `url`, timed from the first bytes
/// on: connecting and redirects take about as long on any source, and would
/// hide a fast one's speed in so short a sample. What came before the time
/// ran out counts too.
async fn sample(client: &Client, url: Url) -> Result<u64, String> {
    let mut response = client
        .get(url)
        .header(RANGE, format!("bytes=0-{}", SAMPLE_BYTES - 1))
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(describe)?;
    // Some(when the first bytes came, bytes since)
    let mut timed: Option<(Instant, u64)> = None;
    let mut total = 0u64;
    loop {
        match response.chunk().await {
            Ok(Some(chunk)) => {
                total += chunk.len() as u64;
                match timed.as_mut() {
                    None => timed = Some((Instant::now(), 0)),
                    Some((_, read)) => *read += chunk.len() as u64,
                }
                if total >= SAMPLE_BYTES {
                    break;
                }
            }
            Ok(None) => break,
            Err(err) if err.is_timeout() && total > 0 => break,
            Err(err) => return Err(describe(err)),
        }
    }
    match timed {
        Some((first, read)) if read > 0 => {
            let seconds = first.elapsed().as_secs_f64().max(0.001);
            // Whole bytes a second: a fraction of one says nothing more.
            Ok((read as f64 / seconds) as u64)
        }
        _ => Err("too little came to time".to_owned()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_release_checks_the_picked_sources() {
        let release = [GITHUB_ENDPOINT.to_owned()];
        let both = endpoints(&release, Route::Auto);
        assert_eq!(both, [endpoint(Source::Github), endpoint(Source::Cnb)]);
        assert_eq!(endpoints(&release, Route::Cnb), [endpoint(Source::Cnb)]);
        assert!(endpoints(&[], Route::Auto).is_empty());
    }

    #[test]
    fn the_newest_version_and_the_fastest_source_win() {
        assert!(version_key("0.4.10") > version_key("0.4.9"));
        assert!(version_key("0.5.0") > version_key("0.4.12"));
        assert_eq!(fastest(&[Some(300), Some(900)]), Some(1));
        assert_eq!(fastest(&[None, Some(1)]), Some(1));
        assert_eq!(fastest(&[Some(5), Some(5)]), Some(0));
        assert_eq!(fastest(&[None, None]), None);
    }

    #[test]
    fn the_release_config_lists_the_github_endpoint() {
        // Otherwise the release would keep its configured address and ignore
        // the chosen route without a word. The dev branch lists none: no updates.
        // The fork lists its own repository's latest.json, which is kept as is.
        const FORK_ENDPOINT: &str =
            "https://github.com/one-step-a-day/travel-log/releases/latest/download/latest.json";
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("tauri.conf.json");
        let listed = &config["plugins"]["updater"]["endpoints"];
        assert!(
            *listed == serde_json::json!([GITHUB_ENDPOINT])
                || *listed == serde_json::json!([FORK_ENDPOINT])
                || *listed == serde_json::json!([]),
            "{listed}"
        );
    }

    #[test]
    fn the_fork_endpoint_is_not_routed_to_upstreams_mirror() {
        let fork = [
            "https://github.com/one-step-a-day/travel-log/releases/latest/download/latest.json"
                .to_owned(),
        ];
        let github: Url = fork[0].parse().unwrap();
        assert_eq!(endpoints(&fork, Route::Auto), std::slice::from_ref(&github));
        assert_eq!(
            endpoints(&fork, Route::Github),
            std::slice::from_ref(&github)
        );
        assert_eq!(endpoints(&fork, Route::Cnb), [github]);
    }

    #[test]
    fn a_build_with_its_own_address_keeps_it() {
        let local = ["http://127.0.0.1:8000/latest.json".to_owned()];
        let picked = endpoints(&local, Route::Cnb);
        assert_eq!(picked.len(), 1);
        assert_eq!(picked[0].as_str(), local[0]);
        assert_eq!(source_of(&picked[0]), Source::Github);
        assert_eq!(source_of(&endpoint(Source::Cnb)), Source::Cnb);
    }
}
