// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Rewrite the two `names.json` files' `bagStatRules` and `bagStatSections` from
// the data generator's sources, so the two cannot drift apart. The full datagen
// step needs the network to fetch the pinned game data; this needs only the
// repository, which is what makes it usable while offline.
//
// Run from the repository root:
//   node tools/datagen/sync-bagstat-rules.mjs
//
// `bagstatSections.ts` itself is generated from the icon library by
// `build-bagstat-sections.py` beside this file, and must be regenerated there
// first when the library changes.

import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..", "..")
const generated = join(root, "apps", "desktop", "src", "generated")

const source = path => pathToFileURL(join(here, "src", path)).href
const datagen = await import(source("manual.ts"))
const sections = await import(source("bagstatSections.ts"))

/**
 * The rules carry Chinese texts only. The English twin keeps the same object —
 * these are the patterns the rules match, not wording to be translated — so
 * both files stay in step and the app's two language paths agree. The section
 * table keys on display names, which the English twin keeps in Chinese for the
 * same reason: it is the name `sectionOf` looks an item up by.
 */
for (const file of [join(generated, "names.json"), join(generated, "en", "names.json")]) {
  const names = JSON.parse(readFileSync(file, "utf8"))
  names.bagStatRules = datagen.bagStatRules
  names.bagStatSections = sections.bagStatSections
  writeFileSync(file, JSON.stringify(names))
  const rules = names.bagStatRules
  console.log(
    `${file}: ${Object.keys(names.bagStatSections).length} sections, ` +
      `${Object.keys(rules.officialCategories).length} categories, ` +
      `${rules.typeWords.length} type words, ` +
      `${rules.excludedTypeWords.length} excluded, ` +
      `${Object.keys(rules.sectionOverrides).length} overrides`,
  )
}
