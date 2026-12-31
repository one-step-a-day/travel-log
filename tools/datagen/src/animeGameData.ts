// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { download } from "./download.ts"
import { record } from "./tables.ts"

/** Game text by text hash. The dump leaves out empty texts, so a hash it lacks reads as empty. */
export type Text = (hash: unknown) => string

/** The maps are tens of MB, so a run reads each language once and passes the lookup around. */
export async function textMap(
  { repo, commit }: { repo: string; commit: string },
  language: string,
): Promise<Text> {
  // The game splits its text between two maps; each hash is in one.
  const paths = [`TextMap/TextMap${language}.json`, `TextMap/TextMap_Medium${language}.json`]
  const maps = await Promise.all(
    paths.map(async path => record(JSON.parse(await download(repo, commit, path)), path)),
  )
  return hash => {
    if (typeof hash !== "number") throw new Error(`text hash ${hash} is not a number`)
    for (const map of maps) {
      const text = map[hash]
      // The game writes line breaks as a backslash and n.
      if (typeof text === "string") return text.replaceAll("\\n", "\n")
    }
    return ""
  }
}
