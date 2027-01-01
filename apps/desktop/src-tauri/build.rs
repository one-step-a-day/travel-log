// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::path::Path;

fn main() {
    // tauri-build embeds icons/icon.ico in the exe but only reruns when
    // tauri.conf.json or the capabilities change, so new icons from
    // `cargo xtask icons` would otherwise keep the old ones in local builds.
    println!("cargo:rerun-if-changed=icons");
    println!("cargo::rustc-check-cfg=cfg(capture_pack)");
    config_values();
    upstream_source();
    capture_pack();
    report_assets();
    report_icons();
    // The exe's own imports load from System32 only, not from the folder it
    // sits in: it also runs elevated, as auto sync's capture mode. Dynamic
    // loads are covered at run time (`win::capture`). The linker flag is
    // MSVC-only, so other targets leave it out.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-arg-bin=moongazer=/DEPENDENTLOADFLAG:0x800");
    }
    tauri_build::build();
}

/// Passes on config values as tauri-build reads them: `tauri.conf.json`, with
/// `TAURI_CONFIG` (`tauri build --config`) merged over it. The capture mode
/// starts before Tauri and names its mutex after the identifier; the
/// publisher, which names the installer's registry key, is left out of the
/// config Tauri keeps at run time.
fn config_values() {
    let read = |text: &str, pointer: &str| {
        let config: serde_json::Value = serde_json::from_str(text).ok()?;
        config.pointer(pointer)?.as_str().map(str::to_owned)
    };
    let file = std::fs::read_to_string("tauri.conf.json").expect("tauri.conf.json is readable");
    let merged = std::env::var("TAURI_CONFIG").ok();
    for (name, pointer) in [
        ("MOONGAZER_IDENTIFIER", "/identifier"),
        ("MOONGAZER_PUBLISHER", "/bundle/publisher"),
    ] {
        let value = merged
            .as_deref()
            .and_then(|config| read(config, pointer))
            .or_else(|| read(&file, pointer))
            .expect("tauri.conf.json has the value");
        println!("cargo:rustc-env={name}={value}");
    }
}

/// Passes on which upstream source the capture module is linked against: the
/// `source` of teyvatme-core in Cargo.lock, tag and commit. A capture pack
/// built from any other is refused when it is loaded.
///
/// The upstream source the capture crates are pinned to; only a fallback for
/// when Cargo.lock names no source (a local path patch), which the fork's own
/// checkout never does now that it follows the upstream git dependency.
const CAPTURE_UPSTREAM_VENDOR: &str = "git+https://github.com/tawan475/teyvat.me-capture?tag=v1.18.13#100e660baee8daf92af2cba993d131ea953299d5";

fn upstream_source() {
    let manifest_dir = std::env::var("CARGO_MANIFEST_DIR").expect("Cargo sets CARGO_MANIFEST_DIR");
    let lock = Path::new(&manifest_dir).join("../../../Cargo.lock");
    println!("cargo:rerun-if-changed={}", lock.display());
    let text = std::fs::read_to_string(&lock).expect("the workspace has a Cargo.lock");
    let package = text
        .split("[[package]]")
        .find(|package| package.contains("name = \"teyvatme-core\""))
        .expect("Cargo.lock names teyvatme-core");
    let source = match package
        .split("source = \"")
        .nth(1)
        .and_then(|rest| rest.split('"').next())
    {
        Some(source) => source,
        // No `source` means a local path patch; fall back to the pinned tag.
        None => CAPTURE_UPSTREAM_VENDOR,
    };
    println!("cargo:rustc-env=CAPTURE_UPSTREAM={source}");
}

/// Builds the capture pack `cargo xtask pack` wrote into the exe. Without it
/// the build still compiles (as in CI), and auto sync says the pack is
/// missing. A folder that does not exist yet reruns this on every build.
fn capture_pack() {
    let dir = Path::new("capture-pack");
    println!("cargo:rerun-if-changed={}", dir.display());
    if [
        "pack.json",
        "gi.json",
        "game_data.gz",
        "commission-cities.json",
        "commission-rewards.json",
        "formula-items.json",
        "collectibles.json",
        "item-names.json",
    ]
    .iter()
    .all(|file| dir.join(file).is_file())
    {
        println!("cargo:rustc-cfg=capture_pack");
    }
}

/// The report's art, built into the exe: every file under `report-assets`,
/// keyed by its path without the extension (`hero-scene/s01_poster`, `char/aether`).
fn report_assets() {
    let dir = Path::new("report-assets");
    let out = std::env::var("OUT_DIR").expect("Cargo sets OUT_DIR");
    let mut files = Vec::new();
    collect_assets(dir, dir, &mut files);
    files.sort();
    let mut table = String::from("pub static REPORT_ASSETS: &[(&str, &[u8])] = &[\n");
    for (key, path) in files {
        table.push_str(&format!(
            "    ({key:?}, include_bytes!({:?})),\n",
            path.display().to_string()
        ));
    }
    table.push_str("];\n");
    std::fs::write(Path::new(&out).join("report_assets.rs"), table)
        .expect("the build directory is writable");
}

fn collect_assets(root: &Path, dir: &Path, files: &mut Vec<(String, std::path::PathBuf)>) {
    // Every folder is watched, not only the tree's root: adding a file to a
    // subfolder leaves the root's own timestamp alone.
    println!("cargo:rerun-if-changed={}", dir.display());
    let entries = std::fs::read_dir(dir).expect("report-assets is readable");
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_assets(root, &path, files);
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|stem| stem.to_str()) else {
            continue;
        };
        let relative = path.strip_prefix(root).expect("under report-assets");
        let folder = relative
            .parent()
            .map(|parent| parent.to_string_lossy().replace('\\', "/"))
            .unwrap_or_default();
        let key = if folder.is_empty() {
            stem.to_owned()
        } else {
            format!("{folder}/{stem}")
        };
        files.push((
            key,
            std::fs::canonicalize(&path).expect("report-assets is readable"),
        ));
    }
}

/// The report's item icons, built into the exe: every WebP under
/// `report-icons`, keyed by the item name it is filed under. `tools/report-icons/build.py`
/// writes them from the icon library.
fn report_icons() {
    let dir = Path::new("report-icons");
    println!("cargo:rerun-if-changed={}", dir.display());
    let out = std::env::var("OUT_DIR").expect("Cargo sets OUT_DIR");
    let mut files: Vec<(String, std::path::PathBuf)> = Vec::new();
    for entry in std::fs::read_dir(dir)
        .expect("report-icons is readable")
        .flatten()
    {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("webp") {
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|stem| stem.to_str()) else {
            continue;
        };
        files.push((
            stem.to_owned(),
            std::fs::canonicalize(&path).expect("report-icons is readable"),
        ));
    }
    files.sort();
    let mut table = String::from("pub static REPORT_ICONS: &[(&str, &[u8])] = &[\n");
    for (key, path) in files {
        table.push_str(&format!(
            "    ({key:?}, include_bytes!({:?})),\n",
            path.display().to_string()
        ));
    }
    table.push_str("];\n");
    std::fs::write(Path::new(&out).join("report_icons.rs"), table)
        .expect("the build directory is writable");
}
