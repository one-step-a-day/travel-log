// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use super::gear::service;
use super::*;

/// Made up, with keys out of order, text that is not ASCII and parts this app does not know.
const WISHES: &str = r#"{"standard":[10000003],"items":{"10000999":"c:FakeHero","10000003":"c:OtherHero"},
"banners":[{"type":301,"version":"99.1","phase":1,"from":4070908800000,"to":4072118400000,
"name":"\u793a\u4f8b\u7948\u613f","up5":[10000999],"up4":[10000998,10000997],
"futureField":{"b":[2,1],"a":null}}],
"ugcItems":{"200001":{"rank":4,"name":"\u793a\u4f8b"}},"futureTable":[]}"#;
const VERSION: &str = "e738041e93b22ab0e7fff573e5c4b28c919cc8941ec3e4d5d8ef160d40673ed2";
const ZH: Dataset = Dataset::ZhWishes;
const EN: Dataset = Dataset::EnWishes;

fn body() -> String {
    format!(
        r#"{{"retcode":0,"message":"OK","data":{{"version":"{VERSION}","updated_at":"2026-12-30T00:00:00Z","wishes":{WISHES}}}}}"#
    )
}

fn index(raw: &str) -> Index {
    serde_json::from_str::<Envelope>(raw).unwrap().data
}

#[test]
fn the_page_names_them_as_the_manifest_does() {
    for (name, kind) in [("\"zh.wishes\"", ZH), ("\"en.wishes\"", EN)] {
        let named = serde_json::from_str::<Dataset>(name).unwrap();
        assert_eq!(named.suffix(), kind.suffix());
    }
}

#[test]
fn the_version_covers_all_the_server_sent() {
    let raw = body();
    assert!(index(&raw).valid(ZH));
    assert!(index(&raw).valid(EN));
    assert!(!index(&raw).valid(Dataset::Gear));
    for (from, to) in [
        ("4072118400000", "4072118400001"),
        ("[10000998,10000997]", "[10000997,10000998]"),
        ("\"futureField\"", "\"otherField\""),
        ("\"futureTable\"", "\"otherTable\""),
    ] {
        assert!(!index(&raw.replace(from, to)).valid(ZH));
    }
    assert!(!index(&raw.replace(WISHES, "{}")).valid(ZH));
    // The page and the cache get every field too.
    let kept = serde_json::to_value(index(&raw)).unwrap();
    let sent = serde_json::from_str::<serde_json::Value>(WISHES).unwrap();
    assert!(kept["wishes"] == sent);
}

#[test]
fn each_language_has_its_own_address_and_copy() {
    tauri::async_runtime::block_on(async {
        let dir = tempfile::tempdir().unwrap();
        let (zh, en) = (dir.path().join(ZH.file()), dir.path().join(EN.file()));
        let (url, sent) = serve("200 OK", &body());
        let root = url.join("/global/v1/").unwrap();
        let listed = serde_json::json!({ "en.wishes": { "version": VERSION } });
        let service = service(&root, dir.path(), &listed);
        let latest = load_index(&service, Some(&en), EN, true, || {}).await;
        assert!(latest.ok().flatten().is_some());
        assert!(
            sent.join()
                .unwrap()
                .starts_with(&format!("GET /global/v1/en/wishes?version={VERSION} "))
        );
        assert_eq!(read(&en, EN).unwrap().data.version(), VERSION);
        // The manifest does not list the other, which nothing answers for now.
        for refresh in [false, true] {
            let none = load_index(&service, Some(&zh), ZH, refresh, || {}).await;
            assert!(none.is_ok_and(|index| index.is_none()));
        }
        assert!(!zh.exists());
    });
}
