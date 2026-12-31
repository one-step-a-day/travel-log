// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use super::*;

/// Made up, with keys out of order, text that is not ASCII and a field this app does not know.
const TEAMS: &str = r#"[{"slots":[{"picks":[{"character":"FakeHero","build":"fake-001"}],"id":"main"},
{"id":"support","picks":[{"character":"AnotherHero","erFloor":180,"erFloorAt":[{"constellation":4,"erFloor":150},{"constellation":6}]},
{"character":"ThirdHero","erFloor":0,"futureField":{"b":[2,1],"a":null}}]}],
"name":{"zh":"\u793a\u4f8b\u961f\u4f0d\u00b7\u300c\u6ee1\u300d","en":"Fake Party"},"id":"fake-party-1"},
{"id":"fake-party-2","name":{"zh":"\u7b2c\u4e8c\u652f","en":"Second"},
"slots":[{"id":"main","picks":[{"character":"AnotherHero"}]},{"id":"second","picks":[{"character":"FakeHero"}]}]}]"#;
const VERSION: &str = "95ed90411553ea38c1b5597eef3a5bb47b7a5ad4fad119669318e93bd591e725";
const KIND: Dataset = Dataset::Teams;

fn body() -> String {
    format!(
        r#"{{"retcode":0,"message":"OK","data":{{"version":"{VERSION}","updated_at":"2026-12-25T00:00:00Z","teams":{TEAMS}}}}}"#
    )
}

fn index(raw: &str) -> Index {
    serde_json::from_str::<Envelope>(raw).unwrap().data
}

fn service(root: &Url, dir: &Path, listed: &serde_json::Value) -> manifest::Service {
    store(
        &dir.join("manifest.json"),
        &serde_json::json!({
            "root": root.as_str(), "etag": null, "checked_at": now(), "data": listed,
        }),
    )
    .unwrap();
    manifest::Service::new(client(), root.clone(), dir.into())
}

#[test]
fn the_version_covers_the_order_and_all_the_server_sent() {
    let raw = body();
    assert!(index(&raw).valid(KIND));
    assert!(!index(&raw).valid(Dataset::Gear));
    for (from, to) in [
        ("\"b\":[2,1]", "\"b\":[1,2]"),
        ("\"futureField\"", "\"otherField\""),
        ("\"erFloor\":180", "\"erFloor\":181"),
        ("\\u6ee1", "\\u7a7a"),
    ] {
        assert!(!index(&raw.replace(from, to)).valid(KIND));
    }
    assert!(!index(&raw.replace(TEAMS, "[]")).valid(KIND));
    // The order of the parties is part of what the version names.
    let sent = serde_json::from_str::<Vec<serde_json::Value>>(TEAMS).unwrap();
    let turned = serde_json::to_string(&sent.iter().rev().collect::<Vec<_>>()).unwrap();
    assert!(!index(&raw.replace(TEAMS, &turned)).valid(KIND));
    // The page and the cache get every field too.
    let kept = serde_json::to_value(index(&raw)).unwrap();
    assert!(kept["teams"] == serde_json::Value::Array(sent));
}

#[test]
fn they_are_read_where_the_manifest_lists_them() {
    tauri::async_runtime::block_on(async {
        let (url, sent) = serve("200 OK", &body());
        let root = url.join("/global/v1/").unwrap();
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(KIND.file());
        let listed = serde_json::json!({ "gear.teams": { "version": VERSION } });
        let service = service(&root, dir.path(), &listed);
        let latest = load_index(&service, Some(&path), KIND, true, || {}).await;
        assert!(latest.ok().flatten().is_some());
        assert!(
            sent.join()
                .unwrap()
                .starts_with(&format!("GET /global/v1/gear/teams?version={VERSION} "))
        );
        assert_eq!(read(&path, KIND).unwrap().data.version(), VERSION);
    });
}

#[test]
fn a_server_that_does_not_list_them_is_not_asked() {
    tauri::async_runtime::block_on(async {
        // Nothing answers here, so a request would fail.
        let root = Url::parse("http://127.0.0.1:9/global/v1/").unwrap();
        let dir = tempfile::tempdir().unwrap();
        let listed = serde_json::json!({ "gear.presets": { "version": VERSION } });
        let service = service(&root, dir.path(), &listed);
        let path = dir.path().join(KIND.file());
        let none = load_index(&service, Some(&path), KIND, true, || {}).await;
        assert!(none.is_ok_and(|index| index.is_none()));
    });
}
