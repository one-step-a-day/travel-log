// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Writes the game data the frontend imports into apps/desktop/src/generated: the files the public
// Moongazer-Metadata repository lists in its manifest.json at the commit pinned in sources.json,
// laid out as they are there. The pin has the manifest's hash and the manifest each file's, and
// nothing is written unless every file is right. gearVersions.json and wishVersions.json, next to
// them, say which default builds, recommended parties and wish banners these are.
// `--update` first moves the pin to the latest commit there, and AnimeGameData's, which
// captureTables.ts reads, to the one that data was generated from: both are of one game version.
//
// usage: node src/main.ts [--update]

import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { CACHE, download, latestCommit } from "./download.ts"
import { record } from "./tables.ts"

type Sources = {
  /** `committedAt` is the time of the commit, `manifest` the SHA-256 of its manifest.json. */
  metadata: { repo: string; branch: string; commit: string; committedAt: string; manifest: string }
  animeGameData: { repo: string; commit: string }
}

const SOURCES = join(import.meta.dirname, "..", "sources.json")
const OUTPUT = join(import.meta.dirname, "..", "..", "..", "apps", "desktop", "src", "generated")
const FORMAT = 1

const args = process.argv.slice(2)
const update = args[0] === "--update"
if (args.length > (update ? 1 : 0)) throw new Error("usage: node src/main.ts [--update]")

const sources = JSON.parse(await readFile(SOURCES, "utf8")) as Sources
const { metadata, animeGameData } = sources
if (update) {
  Object.assign(metadata, await latestCommit(metadata.repo, metadata.branch))
  const text = await download(metadata.repo, metadata.commit, "manifest.json")
  metadata.manifest = sha256(text)
}

const manifest = record(
  JSON.parse(await downloadChecked("manifest.json", metadata.manifest)),
  "manifest.json",
)
if (manifest.format !== FORMAT) {
  throw new Error(`manifest.json has format ${manifest.format}, not ${FORMAT}`)
}
if (update) {
  animeGameData.commit = String(record(manifest.sources, "sources").animeGameData)
  if (!/^[0-9a-f]{40}$/.test(animeGameData.commit)) {
    throw new Error("manifest.json names no AnimeGameData commit")
  }
}

const listed = { ...record(manifest.files, "files"), ...record(manifest.code, "code") }
const files = new Map(
  await Promise.all(
    Object.entries(listed).map(async ([name, value]) => {
      const file = record(value, name)
      const path = String(file.path)
      return [path, await downloadChecked(path, String(file.sha256))] as const
    }),
  ),
)
const gearVersions = {
  presets: versionOf("gear/presets.json"),
  teams: versionOf("gear/teams.json"),
}
const wishVersions = {
  zh: versionOf("zh/wishes.json"),
  en: versionOf("en/wishes.json"),
}

if (update) await writeFile(SOURCES, `${JSON.stringify(sources, null, 2)}\n`)
for (const [path, text] of files) {
  await mkdir(dirname(join(OUTPUT, path)), { recursive: true })
  await writeFile(join(OUTPUT, path), text)
}
await writeFile(join(OUTPUT, "gearVersions.json"), `${JSON.stringify(gearVersions, null, 2)}\n`)
await writeFile(join(OUTPUT, "wishVersions.json"), `${JSON.stringify(wishVersions, null, 2)}\n`)
console.log(`wrote ${files.size} files of ${metadata.repo}@${metadata.commit}`)

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex")
}

/** A file at the pinned commit, once it is known to be the one meant. */
async function downloadChecked(path: string, hash: string): Promise<string> {
  const text = await download(metadata.repo, metadata.commit, path)
  const found = sha256(text)
  if (found !== hash) {
    throw new Error(
      `${path} of ${metadata.repo} has SHA-256 ${found}, not ${hash}; ` +
        `delete ${join(CACHE, metadata.repo.replace("/", "-"))} to download it again`,
    )
  }
  return text
}

/**
 * What the app tells these from the server's by. The version is the one the server works out for
 * the same content. The app goes by the server's only if they changed after `updatedAt`: the time
 * of the commit will do, as nothing in it changed later than that.
 */
function versionOf(path: string): { version: string; updatedAt: string } {
  const text = files.get(path)
  if (text === undefined) throw new Error(`manifest.json lists no ${path}`)
  return { version: sha256(canonical(JSON.parse(text))), updatedAt: metadata.committedAt }
}

/** JSON as the server hashes it: keys sorted, no spaces, text left unescaped. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (typeof value !== "object" || value === null) return JSON.stringify(value)
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`
}
