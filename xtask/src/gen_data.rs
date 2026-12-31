// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! `cargo xtask gen-data [--update]`: writes the game data in
//! `apps/desktop/src/generated/` as the public Moongazer-Metadata repository
//! has it at the commit pinned in `tools/datagen/sources.json`, the UI font's
//! faces from Sarasa Gothic's release (`tools/datagen/src/font.ts`), and the
//! third-party notices next to them.
//! `--update` moves the pin to the latest commit first.

use std::path::Path;
use std::process::Command;

use anyhow::Result;

use crate::{notices, util};

pub fn run(root: &Path, update: bool) -> Result<()> {
    util::run(&mut command(root, update))?;
    util::run(&mut fork_command(root))?;
    util::run(&mut font_command(root))?;
    // The About page imports it.
    notices::write_app_json(root)
}

pub fn command(root: &Path, update: bool) -> Command {
    let mut node = util::node_tool("node", root);
    node.arg("tools/datagen/src/main.ts");
    if update {
        node.arg("--update");
    }
    node
}

/// Adds what this fork's data needs to the downloaded metadata: bag statistics rules, sections,
/// chef dishes, item ids and the two extra offerings.
pub fn fork_command(root: &Path) -> Command {
    let mut node = util::node_tool("node", root);
    node.arg("tools/datagen/sync-bagstat-rules.mjs");
    node
}

/// Writes the UI font's faces.
pub fn font_command(root: &Path) -> Command {
    let mut node = util::node_tool("node", root);
    node.arg("tools/datagen/src/font.ts");
    node
}
