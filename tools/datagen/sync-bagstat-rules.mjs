// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Finish the generated game data for this fork, after
// `cargo xtask gen-data` has downloaded the upstream metadata:
// - the bag statistics rules, sections and chef dishes;
// - the item ids the bag statistics page judges items by;
// - the fork's two extra offerings and the cities they belong to.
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
const { download } = await import(source("download.ts"))
const { textMap } = await import(source("animeGameData.ts"))

const read = path => JSON.parse(readFileSync(path, "utf8"))
const namesPaths = [join(generated, "zh", "names.json"), join(generated, "en", "names.json")]
const zhNames = read(namesPaths[0])
const enNames = read(namesPaths[1])
if (
  JSON.stringify(Object.keys(zhNames.materials).sort()) !==
  JSON.stringify(Object.keys(enNames.materials).sort())
) {
  throw new Error("zh and en names.json hold different materials")
}

// The recipes name each character's speciality dish and who makes it; the hand-kept list keeps
// only what the recipes leave out (Escoffier's event dishes), so its entries yield to these.
const recipes = read(join(generated, "zh", "collection.json")).recipes ?? []
const recipeChefs = {}
for (const recipe of recipes) {
  const special = recipe.special
  const dish = special && zhNames.materials[special.dish]
  const chef = special && zhNames.characters[special.character]
  if (dish?.name && chef?.name) recipeChefs[dish.name] = chef.name
}
const chefDishes = { ...datagen.chefDishes, ...recipeChefs }

// Item ids: read from the pinned AnimeGameData material table, matching the metadata's entries
// by icon first so a name shared by several ids (a quest copy and the real item) picks the one
// the metadata describes.
const sources = read(join(here, "sources.json"))
const pin = sources.animeGameData
const rows = JSON.parse(
  await download(pin.repo, pin.commit, "ExcelBinOutput/MaterialExcelConfigData.json"),
)
const enText = await textMap(pin, "EN")
const zhText = await textMap(pin, "CHS")

function goodKey(name) {
  return name
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .split(" ")
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .join("")
}

const COLLECTED =
  /^MATERIAL_(GCG_\w+|NAMECARD|COSTUME|FLYCLOAK|PROFILE_FRAME|PHOTOGRAPH_POSE|AVATAR_TRACE|TPS_ACCESSORY|MUSIC_GAME_BOOK_THEME|AVATAR)$/
const candidates = new Map()
for (const row of rows) {
  if (COLLECTED.test(String(row.materialType))) continue
  const hash = row.nameTextMapHash
  const enName = enText(hash)
  const zhName = zhText(hash)
  if (datagen.unusedItem.test(zhName)) continue
  const key = goodKey(enName)
  if (!key || !zhName) continue
  const list = candidates.get(key) ?? []
  list.push({
    id: row.id,
    icon: typeof row.icon === "string" ? row.icon : "",
    quest: enText(row.typeDescTextMapHash) === "Quest Item",
  })
  candidates.set(key, list)
}

const ids = new Map()
for (const [key, meta] of Object.entries(zhNames.materials)) {
  const list = [...(candidates.get(key) ?? [])]
  if (list.length === 0) throw new Error(`no AnimeGameData material for ${key}`)
  list.sort(
    (a, b) =>
      Number(a.icon !== meta.icon) - Number(b.icon !== meta.icon) ||
      Number(a.quest) - Number(b.quest) ||
      a.id - b.id,
  )
  ids.set(key, list[0].id)
}

const rules = datagen.bagStatRules
// Chinese character name -> GOOD key. The report always writes in Chinese, whatever the UI's
// language, and resolves a speciality dish's chef sticker by the character's key.
const characterKeys = {}
for (const [key, meta] of Object.entries(zhNames.characters)) {
  if (meta.name) characterKeys[meta.name] = key
}
for (const [file, names] of [
  [namesPaths[0], zhNames],
  [namesPaths[1], enNames],
]) {
  names.bagStatRules = rules
  names.bagStatSections = sections.bagStatSections
  names.chefDishes = chefDishes
  names.characterKeys = characterKeys
  for (const [key, meta] of Object.entries(names.materials)) {
    meta.id = ids.get(key)
    // The rules match the game's Chinese names; the page shows the UI's language.
    meta.zhName = zhNames.materials[key].name
  }
  writeFileSync(file, JSON.stringify(names))
  console.log(
    `${file}: ${Object.keys(names.bagStatSections).length} sections, ` +
      `${Object.keys(names.chefDishes).length} chef dishes, ` +
      `${ids.size} material ids, ` +
      `${Object.keys(characterKeys).length} character keys, ` +
      `${Object.keys(rules.officialCategories).length} categories, ` +
      `${rules.typeWords.length} type words, ` +
      `${rules.excludedTypeWords.length} excluded, ` +
      `${Object.keys(rules.sectionOverrides).length} overrides`,
  )
}

// Offerings 16 and 19 and the cities they belong to; the upstream metadata leaves them out.
const OFFERING_TEXT = {
  zh: { 16: "摹忆中枢", 19: "影域解析装置" },
  en: { 16: "Memory Core", 19: "Shadow Realm Analyzer" },
}
for (const lang of ["zh", "en"]) {
  const file = join(generated, lang, "overview.json")
  const overview = read(file)
  // The Firmament's Temple of Space (city id 105) is explored together with
  // Mondstadt's Windrest Peak, so its area counts toward Mondstadt.
  for (const area of Object.values(overview.areas)) {
    if (area.city === 105) area.city = 1
  }
  Object.assign(overview.offerings, OFFERING_TEXT[lang])
  const add = (city, offering, first = false) => {
    if (!overview.cities[city]) throw new Error(`${lang} overview has no city ${city}`)
    const list = overview.cities[city].offerings
    if (list.includes(offering)) return
    if (first) list.unshift(offering)
    else list.push(offering)
  }
  add("1", 16)
  add("8", 19, true)
  writeFileSync(file, JSON.stringify(overview))
  console.log(`${file}: offerings 16 and 19 added`)
}
