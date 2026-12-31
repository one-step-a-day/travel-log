// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The whole classification pass over every material the two snapshots hold,
// judged together rather than one case at a time, so a change to any rule's
// order shows up as a list of items rather than one silent flip.
//
// ★ This records the report's own present answer, not an independent oracle.
//   The Python script the port was first checked against is no longer
//   reproducible — its input tables are gone — and an oracle that only repeats
//   the code under test proves nothing. What it does prove: no item is left
//   unplaced, every deciding rule is a known one, and no section appears that
//   the page has no chip for.

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import names from "@/generated/zh/names.json"
import { BAGSTAT_SECTIONS, type BagStatSection, sectionOf, UNSORTED } from "./bagstat"
import { BAG_STAT_RULES, BAG_STAT_SECTIONS, CHEF_DISHES, materialData } from "./names"

/** The rules a judgement may name; an unnamed judgement means nothing decided it. */
const RULE_NAMES = [
  "excluded",
  "trackedCurrency",
  "userOverride",
  "table",
  "talentBook",
  "monsterIdRange",
  "officialCategory",
  "typeFallback",
  "chefDish",
]

type Held = { takenAt: number; materials: Record<string, number> }
// The fixture is a snapshot export that is not part of this repository: point
// BAGSTAT_SNAPSHOTS at one to run these checks; without it the suite is skipped.
const path = process.env.BAGSTAT_SNAPSHOTS
const snapshots = (path === undefined ? {} : JSON.parse(readFileSync(path, "utf8"))) as Record<
  string,
  Held
>

/** The display name the generated table keys on; the key stands in when absent. */
const nameOf = (key: string): string => {
  const name = materialData(key).name
  return name !== "" ? name : key
}

/** Every material the bundled data names, by GOOD key. */
const materialNames = names.materials as Record<
  string,
  { name?: string; type?: number; id?: number }
>

/** The type texts, indexed the way the table's `type` field indexes them. */
const materialTypes = names.materialTypes as { name: string }[]

/** The quality prefixes the game puts on a cooked dish, and on nothing else. */
const DISH_PREFIXES = ["奇怪的", "美味的", "好吃的"]
const isSeasoned = (name: string | undefined): boolean =>
  name !== undefined && DISH_PREFIXES.some(prefix => name.startsWith(prefix))

/** Every key the two snapshots hold between them, the way the report reads them. */
const KEY_ORDER: readonly string[] = [
  ...new Set(Object.values(snapshots).flatMap(held => Object.keys(held.materials))),
].sort()

/** One judgement per key, made the way the page makes it: the same metadata. */
const judged = KEY_ORDER.map(key => ({
  key,
  hit: sectionOf({
    key,
    name: nameOf(key),
    type: materialData(key).type,
    id: materialData(key).id,
    sectionMap: BAG_STAT_SECTIONS,
    chefMap: CHEF_DISHES,
    rules: BAG_STAT_RULES,
  }),
}))

describe.skipIf(path === undefined)(
  "every material of the snapshots the page is built against",
  () => {
    it("is judged once, with a section and a known rule", () => {
      expect(KEY_ORDER.length).toBeGreaterThan(1500)
      for (const { key, hit } of judged) {
        // A judgement is a section, always: the fallback is `unsorted`, never a gap.
        expect(typeof hit.section, key).toBe("string")
        if (hit.source !== undefined) expect(RULE_NAMES, key).toContain(hit.source)
      }
    })

    it("places every material, and leaves none unplaced", () => {
      // An excluded kind is dropped from the report by design; it is not unplaced.
      const unplaced = judged
        .filter(({ hit }) => hit.section === UNSORTED && hit.source !== "excluded")
        .map(({ key }) => `${key} ${nameOf(key)}`)
      expect(unplaced).toEqual([])
    })

    it("shows no section the page has no chip for", () => {
      const known = new Set<string>([...BAGSTAT_SECTIONS, UNSORTED])
      const unknown = judged
        .filter(({ hit }) => !known.has(hit.section))
        .map(({ key, hit }) => `${key} ${nameOf(key)}: ${hit.section}`)
      expect(unknown).toEqual([])
    })

    it("files every cooked dish as a dish, whatever its id says", () => {
      // ★ The id range alone misfiles: four cooked dishes sit below 108000, beside
      //   the raw food, and showed up in the report's ingredient group. A cooked
      //   dish carries a quality prefix; a raw ingredient never does. This runs
      //   the rule over every food-typed material the bundled data names.
      //
      // A quality prefix alone is not the test: the game also names quest items
      // 奇怪的纸条 / 奇怪的石头. Only a food-typed item with the prefix is a dish.
      const foodTypeWord = "食物"
      const foods = Object.entries(materialNames).filter(([, entry]) => {
        const text = entry.type === undefined ? undefined : materialTypes[entry.type]?.name
        return text === foodTypeWord
      })
      const seasoned = foods.filter(([, entry]) => isSeasoned(entry.name))
      expect(seasoned.length).toBeGreaterThan(500)

      const misfiled = seasoned.filter(([key, entry]) => {
        const typeText = entry.type === undefined ? undefined : materialTypes[entry.type]?.name
        const hit = sectionOf({
          key,
          name: entry.name,
          type: typeText,
          id: entry.id,
          sectionMap: BAG_STAT_SECTIONS,
          chefMap: CHEF_DISHES,
          rules: BAG_STAT_RULES,
        })
        // A chef's speciality is its own section, which is a dish too.
        return hit.section !== "dish" && hit.section !== "chefDish"
      })
      expect(misfiled.map(([key]) => `${key} ${nameOf(key)}`)).toEqual([])
    })

    it("carries every section the icon library's taxonomy has", () => {
      // The library's own split, in this report's keys: the three ascension
      // families apart, so a drop can say whether it feeds a character, a weapon
      // or an artifact. A section falling out of the list fails this.
      const required: BagStatSection[] = ["charDevelop", "weaponDevelop", "artifactDevelop"]
      for (const section of required) expect(BAGSTAT_SECTIONS).toContain(section)
    })
  },
)
