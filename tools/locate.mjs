// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Finds the source of the places an error report gives of the page ("index-Ab12Cd34.js:1:23456"):
//
//   git checkout <the report's version>
//   pnpm install --frozen-lockfile
//   cargo xtask gen-data
//   node tools/locate.mjs "<the error's source and message, or places from them>"
//
// It builds the page once more, with source maps, into .temp/. A script's name holds a hash of
// what is in it, so the same name is the same script as the release's.

import { execSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { SourceMap } from "node:module"
import { dirname, join, relative, resolve } from "node:path"

const root = resolve(import.meta.dirname, "..")
const out = join(root, ".temp/source-maps")
const mapOf = script => join(out, "assets", `${script}.map`)

const places = [
  ...process.argv
    .slice(2)
    .join(" ")
    .matchAll(/([\w.-]+\.js):(\d+):(\d+)/g),
]
if (places.length === 0) {
  console.error('usage: node tools/locate.mjs "index-Ab12Cd34.js:1:23456 ..."')
  process.exit(2)
}
if (places.some(([, script]) => !existsSync(mapOf(script)))) {
  execSync(
    `pnpm exec vite build --logLevel error --sourcemap hidden --emptyOutDir --outDir "${out}"`,
    {
      cwd: join(root, "apps/desktop"),
      stdio: ["ignore", "ignore", "inherit"],
    },
  )
}
for (const [place, script, line, column] of places) {
  const map = mapOf(script)
  if (!existsSync(map)) {
    console.error(
      `${place}: this checkout builds another script, so it is not the report's version`,
    )
    process.exitCode = 1
    continue
  }
  // A stack counts lines and columns from 1, a source map from 0.
  const found = new SourceMap(JSON.parse(readFileSync(map, "utf8"))).findEntry(line - 1, column - 1)
  const source = found.originalSource
    ? `${relative(root, resolve(dirname(map), found.originalSource)).replaceAll("\\", "/")}:${found.originalLine + 1}:${found.originalColumn + 1}`
    : "not in any source"
  console.log(`${place}  ${source}  ${found.name ?? ""}`.trimEnd())
}
