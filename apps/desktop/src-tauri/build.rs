// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::path::Path;

fn main() {
    // tauri-build embeds icons/icon.ico in the exe but only reruns when
    // tauri.conf.json or the capabilities change, so new icons from
    // `cargo xtask icons` would otherwise keep the old ones in local builds.
    println!("cargo:rerun-if-changed=icons");
    println!("cargo::rustc-check-cfg=cfg(capture_pack)");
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

/// Passes on which upstream source the capture module is linked against: the
/// `source` of teyvatme-core in Cargo.lock, tag and commit. A capture pack
/// built from any other is refused when it is loaded.
///
/// Fork delta: this machine cannot reach github.com over the git protocol, so
/// the four unpublished teyvat.me-capture crates are patched to `vendor/` and
/// Cargo.lock names no `source` for them. The vendor tree is the same code at
/// the same commit, so the tag and commit the lock would name are passed on
/// here instead. Any other local replacement must be refused.
const CAPTURE_UPSTREAM_VENDOR: &str = "git+https://github.com/tawan475/teyvat.me-capture?tag=v1.18.9#5dcaf773cfbb08ad1e406e3002c0f4f9a4780c3f";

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
        // No `source` means a path patch; the vendored tree is the only one
        // this fork allows.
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
        "item-names.json",
    ]
    .iter()
    .all(|file| dir.join(file).is_file())
    {
        println!("cargo:rustc-cfg=capture_pack");
    }
}

/// The report's art, built into the exe: every file under `report-assets`,
/// keyed by its path without the extension (`hero/hdr_a17`, `char/aether`).
fn report_assets() {
    let dir = Path::new("report-assets");
    println!("cargo:rerun-if-changed={}", dir.display());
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
