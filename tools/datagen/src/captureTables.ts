// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Writes the game data tables the capture decoder's database is built from, taken from
// AnimeGameData at the commit pinned in sources.json and laid out as upstream's game data crate
// reads them: `<out>/manifest.json` naming the data set, and every file gzipped at
// `<out>/<path>.gz`. `cargo xtask pack` runs this, so a new game version needs no upstream release
// for its tables.
//
// usage: node src/captureTables.ts <upstream's game-data/manifest.json> <out>
// (`<out>` is emptied first.)
//
// Which tables to fetch is read from upstream's own pinned set, so the list follows the upstream
// version that is linked. Its scene point files are not taken from there: which scenes exist
// depends on the game version, so they are worked out from this data set as the crate does.
//
// Beside them it writes, for Moongazer's own decoder (`capture/commissions.rs`) and not read by
// upstream's crate, `<out>/commission-cities.json`, the city of every daily commission by id, and
// `<out>/commission-rewards.json`, Katheryne's reward for the day's commissions by Adventure Rank
// (`[lowest, highest, reward id]`); for `capture/formulas.rs`, `<out>/formula-items.json`, the
// crafting formula each item that teaches one does, by item id; for `capture/explore.rs`,
// `<out>/collectibles.json`, the items picking up an oculus or a regional collectible gives, by the
// gadget it lies in the world as, and the gadgets that are chests; and, for naming the items of
// wish records that come without an id (`capture/wishes.rs`), `<out>/item-names.json`, the names of every character and weapon
// by id, one map for each of `NAME_LANGUAGES`, as upstream's crate has the English ones.

import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { gzipSync } from "node:zlib"
import { textMap } from "./animeGameData.ts"
import { download, downloadIfPresent } from "./download.ts"
import { list, record } from "./tables.ts"

const POINTS = "BinOutput/Scene/Point/"
const AREAS = "ExcelBinOutput/WorldAreaConfigData.json"
const COMMISSIONS = "ExcelBinOutput/DailyTaskExcelConfigData.json"
/** About half of the 692 commissions 7.2 has: fewer means a field was renamed. */
const MIN_COMMISSIONS = 300
const LEVELS = "ExcelBinOutput/DailyTaskLevelExcelConfigData.json"
/** 7.2 has twelve, one for every five Adventure Ranks. */
const MIN_LEVELS = 10
const MATERIALS = "ExcelBinOutput/MaterialExcelConfigData.json"
/** 7.3 has 23 items that teach a crafting formula. */
const MIN_FORMULAS = 20
const GADGETS = "ExcelBinOutput/GadgetExcelConfigData.json"
const GATHERING = "ExcelBinOutput/GatherExcelConfigData.json"
const OFFERINGS = "ExcelBinOutput/OfferingLevelUpExcelConfigData.json"
/** The hints the oculi and the Key Sigils show as on the minimap, by the gadget table's number. The
 * other regional collectibles are what offerings, as the Frostbearing Tree's, take of what lies in
 * the world. */
const HINTS = new Set<unknown>([1, 13])
/** The items picking them up gives in 7.3: with one missing, a field was renamed. */
const COLLECTIBLES = {
  oculi: [107001, 107003, 107014, 107017, 107023, 107028, 107030, 107035],
  "Key Sigils": [100934, 100935, 100936, 100937, 100938],
  "Crimson Agates": [107010],
  Lumenspars: [107016],
  "Lumenstone Ore": [101644],
  "Plumes of Purifying Light": [107022],
  "Spirit Carp": [107026],
  "Mnemonic Clusters": [107033, 107034],
  "Shadow Wingdrops": [107036],
}
/** The gadgets that are crude chests in 7.3: the stone piles of Sumeru's desert, the metal boxes of
 * Fontaine, and what Natlan, Nod-Krai and Snezhnaya have of their own. They open as other chests
 * do. */
const CRUDE_CHESTS = [70217020, 70217026, 70217027, 73003003, 70217046, 73138056, 73176013]
/** What the game calls its chests, with how many gadgets of type `Chest` 7.3 has by that name: with
 * fewer, a field was renamed. Under the type are also spots to investigate, blossoms, weapons and
 * artifacts to take and the like. Gadgets of other types by these names are fakes, or of Miliastra
 * Wonderland. Upstream goes by `jsonName`, which leaves out 17 of these. */
const CHESTS = {
  "Common Chest": 37,
  "Exquisite Chest": 34,
  "Precious Chest": 29,
  "Luxurious Chest": 27,
  "Remarkable Chest": 6,
}
const ACHIEVEMENTS = "ExcelBinOutput/AchievementExcelConfigData.json"
/** What sets off the achievements for opening a region's chests, but for the oldest, which list no
 * others. They list the gadgets that count, some without a name; 7.3 has 102 of them. */
const OPENS_CHESTS = "TRIGGER_OPEN_WORLD_CHEST"
const MIN_COUNTED = 102
const AVATARS = "ExcelBinOutput/AvatarExcelConfigData.json"
const WEAPONS = "ExcelBinOutput/WeaponExcelConfigData.json"
/** 7.2 names 169 avatars (test bodies too) and 272 weapons. */
const MIN_NAMES = { characters: 100, weapons: 200 }
/** The languages besides English that files without item ids name items in: Simplified and
 * Traditional Chinese, Japanese, Korean.
 *
 * Fork delta: this machine's outbound path is limited to about 70 KB/s, and the
 * three languages besides Simplified Chinese cost roughly 150 MB of TextMap
 * downloads — close to an hour — for names only the wish records' id-less items
 * use. `CAPTURE_NAME_LANGUAGES` narrows the set (comma separated) so the pack
 * can be built from what is cached; `capture/wishes.rs` falls back to the game
 * data's own English names for a language the pack does not carry.
 */
const NAME_LANGUAGES = (process.env.CAPTURE_NAME_LANGUAGES ?? "CHS,CHT,JP,KR")
  .split(",")
  .map(language => language.trim())
  .filter(language => language !== "")

const [upstreamManifest, out] = process.argv.slice(2)
if (!upstreamManifest || !out || process.argv.length !== 4) {
  throw new Error("usage: node src/captureTables.ts <upstream's game-data/manifest.json> <out>")
}

const sources = JSON.parse(
  await readFile(join(import.meta.dirname, "..", "sources.json"), "utf8"),
) as { animeGameData: { repo: string; commit: string } }
const { repo, commit } = sources.animeGameData
const pinned = record(JSON.parse(await readFile(upstreamManifest, "utf8")), upstreamManifest)
const tables = Object.keys(record(pinned.files, "files")).filter(path => !path.startsWith(POINTS))
if (!tables.includes(AREAS)) throw new Error(`upstream no longer pins ${AREAS}`)

// A data set left over from another commit must not mix with this one.
await rm(out, { recursive: true, force: true })
const write = async (path: string, text: string) => {
  const file = join(out, `${path}.gz`)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, gzipSync(text))
}

await Promise.all(tables.map(async path => write(path, await download(repo, commit, path))))

// A scene an area is in may have no point file; the crate skips those too.
const areas = list(JSON.parse(await download(repo, commit, AREAS)), AREAS)
const scenes = [...new Set(areas.map(row => row.sceneID).filter(id => typeof id === "number"))]
const points = await Promise.all(
  scenes.map(async scene => {
    const path = `${POINTS}scene${scene}_point.json`
    const text = await downloadIfPresent(repo, commit, path)
    if (text !== undefined) await write(path, text)
    return text !== undefined
  }),
)

const cities: Record<number, number> = {}
for (const row of list(JSON.parse(await download(repo, commit, COMMISSIONS)), COMMISSIONS)) {
  if (typeof row.id === "number" && typeof row.cityId === "number") cities[row.id] = row.cityId
}
const commissions = Object.keys(cities).length
if (commissions < MIN_COMMISSIONS)
  throw new Error(`${COMMISSIONS}: only ${commissions} cities read`)
await writeFile(join(out, "commission-cities.json"), `${JSON.stringify(cities)}\n`)

const rewards: [number, number, number][] = []
for (const row of list(JSON.parse(await download(repo, commit, LEVELS)), LEVELS)) {
  const { minPlayerLevel: lowest, maxPlayerLevel: highest, scorePreviewRewardId: reward } = row
  if (typeof lowest === "number" && typeof highest === "number" && typeof reward === "number")
    rewards.push([lowest, highest, reward])
}
if (rewards.length < MIN_LEVELS) throw new Error(`${LEVELS}: only ${rewards.length} rewards read`)
await writeFile(join(out, "commission-rewards.json"), `${JSON.stringify(rewards)}\n`)

const materials = list(JSON.parse(await download(repo, commit, MATERIALS)), MATERIALS)
const formulas: Record<number, number> = {}
for (const row of materials) {
  for (const use of list(row.itemUse ?? [], "itemUse")) {
    if (typeof row.id !== "number" || use.useOp !== "ITEM_USE_UNLOCK_COMBINE") continue
    const formula = Number((use.useParam as unknown[])[0])
    if (!(formula > 0)) throw new Error(`${MATERIALS}: item ${row.id} names no formula`)
    formulas[row.id] = formula
  }
}
const taught = Object.keys(formulas).length
if (taught < MIN_FORMULAS) throw new Error(`${MATERIALS}: only ${taught} formula items read`)
await writeFile(join(out, "formula-items.json"), `${JSON.stringify(formulas)}\n`)

const gadgets = list(JSON.parse(await download(repo, commit, GADGETS)), GADGETS)
const hints = new Map(gadgets.map(row => [row.id, row.radarHintID]))
/** What an item that is used as it is got turns into, by its id: a Mnemonic Cluster into Memory
 * Factors. The game may name either as what was picked up. */
const turnsInto = new Map(
  materials
    .filter(row => row.useOnGain === true)
    .map(row => [
      row.id,
      list(row.itemUse ?? [], "itemUse")
        .filter(use => use.useOp === "ITEM_USE_ADD_ITEM")
        .map(use => Number((use.useParam as unknown[])[0])),
    ]),
)
const offered = new Set(
  list(JSON.parse(await download(repo, commit, OFFERINGS)), OFFERINGS).flatMap(row =>
    list(row.consumeItemConfigVec, "consumeItemConfigVec").map(({ id }) => id),
  ),
)
const collectibles: Record<number, number[]> = {}
for (const row of list(JSON.parse(await download(repo, commit, GATHERING)), GATHERING)) {
  const { gadgetId: gadget, itemId: item } = row
  if (typeof gadget !== "number" || typeof item !== "number") continue
  const items = [item, ...(turnsInto.get(item) ?? [])]
  if (HINTS.has(hints.get(gadget)) || items.some(id => offered.has(id)))
    collectibles[gadget] = [...new Set([...(collectibles[gadget] ?? []), ...items])]
}
const given = new Set(Object.values(collectibles).flat())
for (const [kind, items] of Object.entries(COLLECTIBLES)) {
  const missing = items.filter(id => !given.has(id))
  if (missing.length > 0) throw new Error(`${GATHERING}: nothing gives ${kind} (${missing})`)
}
const crudeChests = gadgets
  .filter(({ jsonName }) => typeof jsonName === "string" && jsonName.includes("CrudeChest"))
  .map(row => row.id)
const unnamed = CRUDE_CHESTS.filter(id => !crudeChests.includes(id))
if (unnamed.length > 0) throw new Error(`${GADGETS}: no crude chest is named (${unnamed})`)
const chests = new Set(crudeChests)
const english = await textMap({ repo, commit }, "EN")
const chestNames = new Map(
  gadgets
    .filter(row => row.type === "Chest")
    .map(({ id, interactNameTextMapHash: hash }) => [id, hash ? english(hash) : ""]),
)
for (const [name, least] of Object.entries(CHESTS)) {
  const named = [...chestNames.keys()].filter(id => chestNames.get(id) === name)
  if (named.length < least) throw new Error(`${GADGETS}: only ${named.length} named ${name}`)
  for (const id of named) chests.add(id)
}
const achievements = list(JSON.parse(await download(repo, commit, ACHIEVEMENTS)), ACHIEVEMENTS)
const counted = new Set(
  achievements
    .map(row => record(row.triggerConfig, "triggerConfig"))
    .filter(trigger => trigger.triggerType === OPENS_CHESTS)
    .flatMap(trigger =>
      String((trigger.paramList as unknown[])[0])
        .split(";")
        .map(Number),
    ),
)
const others = [...counted].filter(id => !chestNames.has(id))
if (others.length > 0) throw new Error(`${ACHIEVEMENTS}: not of type Chest (${others})`)
if (counted.size < MIN_COUNTED)
  throw new Error(`${ACHIEVEMENTS}: only ${counted.size} chests counted`)
for (const id of counted) chests.add(id)
await writeFile(
  join(out, "collectibles.json"),
  `${JSON.stringify({ items: collectibles, chests: [...chests] })}\n`,
)

// Every row with a name, test entries too, as upstream reads its English ones.
type Names = { characters: Record<number, string>; weapons: Record<number, string> }
const items = {
  characters: list(JSON.parse(await download(repo, commit, AVATARS)), AVATARS),
  weapons: list(JSON.parse(await download(repo, commit, WEAPONS)), WEAPONS),
}
const names: Names[] = []
for (const language of NAME_LANGUAGES) {
  const text = await textMap({ repo, commit }, language)
  const named: Names = { characters: {}, weapons: {} }
  for (const kind of ["characters", "weapons"] as const) {
    for (const row of items[kind]) {
      const name = text(row.nameTextMapHash)
      if (typeof row.id === "number" && name !== "") named[kind][row.id] = name
    }
    const count = Object.keys(named[kind]).length
    if (count < MIN_NAMES[kind]) throw new Error(`${language} names only ${count} ${kind}`)
  }
  names.push(named)
}
await writeFile(join(out, "item-names.json"), `${JSON.stringify(names)}\n`)

// The crate takes the id for the data set's name and requires 40 hex digits, as a commit id is.
await writeFile(join(out, "manifest.json"), `${JSON.stringify({ id: commit })}\n`)
console.log(
  `${tables.length} tables, ${points.filter(Boolean).length} scene point files, ` +
    `${commissions} commission cities, ${rewards.length} commission rewards, ` +
    `${taught} formula items, ${Object.keys(collectibles).length} collectible gadgets, ` +
    `${chests.size} chests and ` +
    `item names in ${NAME_LANGUAGES.join(", ")} of ${repo}@${commit}`,
)
