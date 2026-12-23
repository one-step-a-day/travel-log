// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The page's other classification, judged without the real snapshots: whichever
// grouping is asked for, the rows are the same and only the blocks they are
// drawn in change.

import { describe, expect, it } from "vitest"
import { BAGSTAT_SECTIONS, type BagStatSection, type Region, UNSORTED } from "@/domain/bagstat"
import { MATERIAL_TABS, type MaterialTab, materialData } from "@/domain/names"
import { materialRow, tabGroups } from "@/features/materials/order"
import { text } from "@/i18n"
import {
  type BagStatRow,
  bagstatBranchGroups,
  bagstatGroups,
  groupCounts,
  visibleBagstatRows,
} from "./compare"

function row(
  key: string,
  section: BagStatSection | typeof UNSORTED,
  tab: MaterialTab,
  delta = 0,
  region?: Region,
): BagStatRow {
  return { key, name: key, section, tab, region, start: 10, end: 10 + delta, delta }
}

const rows = [
  row("SweetFlower", "ingredient", "food", 3),
  row("Qingxin", "specialty", "specialty", -2, "liyue"),
  row("Cecilia", "specialty", "specialty", 5, "mondstadt"),
  row("IronChunk", "ore", "material"),
  row("SlimeCondensate", "monster", "material", 7),
  row("Mora", "currency", "currency", 1000),
  row("HeroWit", "charDevelop", "develop", 1),
  row("MysteriousLetter", "quest", "other", -1),
  row("Unknown", UNSORTED, "other"),
]

describe("the author's broad tabs as the page's grouping", () => {
  it("draws one block per tab, in the author's own order", () => {
    const groups = bagstatGroups(rows, "tabs")
    // No item of this bag falls under the item tab, so that block is not drawn.
    expect(groups.map(group => group.tab)).toEqual([
      "develop",
      "currency",
      "specialty",
      "food",
      "material",
      "other",
    ])
    expect(groups.map(group => group.key)).toEqual(groups.map(group => group.tab))
  })

  it("does not split a tab further by region", () => {
    // The sections split a specialty by region; a tab is the whole tab, so the
    // two specialties of two regions sit in one block.
    const groups = bagstatGroups(rows, "tabs")
    expect(groups.every(group => group.region === undefined)).toBe(true)
    const specialty = groups.find(group => group.tab === "specialty")
    expect(specialty?.rows.map(row => row.key)).toEqual(["Qingxin", "Cecilia"])
  })

  it("adds each block's movements up", () => {
    for (const group of bagstatGroups(rows, "tabs")) {
      expect(group.net).toBe(group.rows.reduce((sum, row) => sum + row.delta, 0))
      expect(group.up).toBe(group.rows.filter(row => row.delta > 0).length)
      expect(group.down).toBe(group.rows.filter(row => row.delta < 0).length)
    }
  })

  it("counts every tab for the chips, and a tab's count is what its chip shows", () => {
    const counts = groupCounts(rows, "tabs")
    expect([...counts.keys()]).toEqual([...MATERIAL_TABS])
    // A tab the bag holds nothing of keeps its chip and shows 0.
    expect(counts.get("item")).toBe(0)
    expect([...counts.values()].reduce((sum, n) => sum + n, 0)).toBe(rows.length)
    for (const [tab, count] of counts) {
      expect(visibleBagstatRows(rows, { tab: tab as MaterialTab })).toHaveLength(count)
    }
  })
})

describe("our own sections as the page's grouping", () => {
  it("keeps the sections, with a specialty split by region, when nothing is asked", () => {
    const groups = bagstatGroups(rows)
    expect(groups.map(group => group.key)).toEqual([
      "ingredient",
      "specialty/mondstadt",
      "specialty/liyue",
      "ore",
      "monster",
      "quest",
      "charDevelop",
      "currency",
      UNSORTED,
    ])
    expect(groups.map(group => group.region)).toEqual([
      undefined,
      "mondstadt",
      "liyue",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
  })

  it("counts the sections and the unsorted rows for the chips", () => {
    const counts = groupCounts(rows)
    expect([...counts.keys()]).toEqual([...BAGSTAT_SECTIONS, UNSORTED])
    expect(counts.get(UNSORTED)).toBe(1)
    expect(counts.get("specialty")).toBe(2)
    expect([...counts.values()].reduce((sum, n) => sum + n, 0)).toBe(rows.length)
  })
})

describe("the two groupings over one set of rows", () => {
  it("holds every row once, whichever is asked for", () => {
    const tabs = bagstatGroups(rows, "tabs").flatMap(group => group.rows.map(row => row.key))
    const sections = bagstatGroups(rows).flatMap(group => group.rows.map(row => row.key))
    expect(tabs).toHaveLength(rows.length)
    expect([...tabs].sort()).toEqual([...sections].sort())
  })

  it("filters by the classification the page is on", () => {
    // The chips of one classification say nothing about the other: a section
    // filter keeps the section's rows, a tab filter the tab's.
    expect(visibleBagstatRows(rows, { section: "specialty" }).map(row => row.key)).toEqual([
      "Qingxin",
      "Cecilia",
    ])
    expect(visibleBagstatRows(rows, { tab: "material" }).map(row => row.key)).toEqual([
      "IronChunk",
      "SlimeCondensate",
    ])
    // Unchanged rows are still dropped by the box, whichever chip is pressed.
    expect(visibleBagstatRows(rows, { tab: "material", onlyChanged: true })).toHaveLength(1)
  })
})

describe("the game-type branches inside the chips", () => {
  const branchRow = (
    key: string,
    type: string | undefined,
    typeOrder: number | undefined,
    delta = 0,
  ): BagStatRow => ({
    key,
    name: key,
    type,
    typeOrder,
    section: UNSORTED,
    tab: "material",
    start: 10,
    end: 10 + delta,
    delta,
  })

  it("splits by game type in the types' own order, untyped last, keeping row order inside a branch", () => {
    const groups = bagstatBranchGroups(
      [
        branchRow("Untyped", undefined, undefined, 2),
        branchRow("OreB", "Forging ore", 12, -1),
        branchRow("FoodA", "Ingredient", 3, 4),
        branchRow("MatA", "Monster drop", 20, 5),
        branchRow("OreA", "Forging ore", 12, 1),
      ],
      "No type",
    )
    expect(groups.map(group => group.title)).toEqual([
      "Ingredient",
      "Forging ore",
      "Monster drop",
      "No type",
    ])
    expect(groups.map(group => group.rows.map(r => r.key))).toEqual([
      ["FoodA"],
      ["OreB", "OreA"],
      ["MatA"],
      ["Untyped"],
    ])
    expect(new Set(groups.map(group => group.key)).size).toBe(groups.length)
  })

  it("merges types sharing a display name into one block and totals their movement", () => {
    const groups = bagstatBranchGroups(
      [
        branchRow("A", "Shared", 4, 5),
        branchRow("B", "Shared", 7, -2),
        branchRow("C", "Shared", 4, 0),
      ],
      "No type",
    )
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ title: "Shared", net: 3, up: 1, down: 1 })
    expect(groups[0]?.rows.map(r => r.key)).toEqual(["A", "B", "C"])
  })

  it("gathers currency into one untitled block in its tab's place, ordered like the bag's currency", () => {
    const currencyRow = (
      key: string,
      type: string,
      typeOrder: number,
      rarity: number,
      delta: number,
    ): BagStatRow => ({
      ...branchRow(key, type, typeOrder, delta),
      tab: "currency",
      rarity,
    })
    const groups = bagstatBranchGroups(
      [
        currencyRow("RareLow", "Rare currency", 9, 3, 1),
        branchRow("Ore", "Forging ore", 12, -2),
        currencyRow("Common", "Common currency", 8, 3, 100),
        currencyRow("RareHigh", "Rare currency", 9, 5, -5),
        branchRow("Wit", "Character EXP", 0, 1),
      ],
      "No type",
      { bagOrder: true },
    )
    expect(groups.map(group => group.title)).toEqual(["Character EXP", undefined, "Forging ore"])
    expect(new Set(groups.map(group => group.key)).size).toBe(3)
    expect(groups[1]?.rows.map(r => r.key)).toEqual(["Common", "RareHigh", "RareLow"])
    expect(groups[1]).toMatchObject({ net: 96, up: 2, down: 1 })
  })

  it("pulls speciality dishes into their own branch right after regular dishes, ordered by rarity then name under bagOrder", () => {
    const foodRow = (
      key: string,
      section: BagStatSection,
      type: string,
      typeOrder: number,
      rarity: number,
      delta: number,
    ): BagStatRow => ({
      ...branchRow(key, type, typeOrder, delta),
      section,
      tab: "food",
      rarity,
    })
    const arriving = [
      foodRow("PotA", "item", "Potion", 26, 3, 1),
      foodRow("ChefLow", "chefDish", "Food", 25, 4, 2),
      foodRow("PlainLow", "dish", "Food", 25, 4, 5),
      foodRow("ChefHigh", "chefDish", "Food", 25, 5, -1),
      foodRow("PlainHigh", "dish", "Food", 25, 5, 3),
    ]
    const kept = bagstatBranchGroups(arriving, "No type")
    expect(kept.map(group => group.title)).toEqual([
      "Food",
      text.bagstat.sections.chefDish,
      "Potion",
    ])
    expect(kept.map(group => group.rows.map(r => r.key))).toEqual([
      ["PlainLow", "PlainHigh"],
      ["ChefLow", "ChefHigh"],
      ["PotA"],
    ])
    expect(kept[1]).toMatchObject({ net: 1, up: 1, down: 1 })
    expect(new Set(kept.map(group => group.key)).size).toBe(kept.length)

    const bagOrder = bagstatBranchGroups(arriving, "No type", { bagOrder: true })
    expect(bagOrder.map(group => group.rows.map(r => r.key))).toEqual([
      ["PlainHigh", "PlainLow"],
      ["ChefHigh", "ChefLow"],
      ["PotA"],
    ])
  })

  it("matches the materials page's branches and row order for every tab and for all", () => {
    const keys = [
      "IronChunk",
      "WhiteIronChunk",
      "SlimeCondensate",
      "SlimeSecretions",
      "SweetFlower",
      "Mora",
      "Primogem",
      "IntertwinedFate",
      "HeroWit",
      "TeachingsOfFreedom",
      "AWholeBunchOfUntypedKey",
    ]
    // Counts differ so a movement sort and the bag's rarity-then-name order disagree.
    const now = new Map(keys.map((key, i) => [key, 100 + i * 7]))
    const before = new Map(keys.map((key, i) => [key, 100 + ((i * 13) % 29)]))
    const matRows = keys.map(key => materialRow(key, { materials: now }, { materials: before }))
    const bagRows: BagStatRow[] = matRows.map(row => {
      const meta = materialData(row.key)
      return {
        key: row.key,
        name: row.name,
        rarity: meta.rarity,
        type: meta.type,
        typeOrder: meta.typeOrder,
        section: UNSORTED,
        tab: meta.tab,
        start: 10,
        end: row.count,
        delta: row.change ?? 0,
      }
    })
    // Arriving in movement order, as rows built for changes do; bagOrder still
    // has to lay them out exactly as the bag's page does.
    const arriving = [...bagRows].sort((a, b) => b.delta - a.delta)

    const noType = text.materials.noType
    for (const tab of MATERIAL_TABS) {
      const expected = tabGroups(
        matRows.filter(row => row.change !== 0),
        tab,
      )
      const branch = bagstatBranchGroups(
        arriving.filter(row => row.tab === tab && row.delta !== 0),
        noType,
        { bagOrder: true },
      )
      expect(branch.map(group => group.title)).toEqual(expected.map(group => group.title))
      for (let i = 0; i < expected.length; i++) {
        expect(branch[i]?.rows.map(r => r.key)).toEqual(expected[i]?.rows.map(r => r.key))
      }
    }

    const expectedAll = MATERIAL_TABS.flatMap(tab => tabGroups(matRows, tab))
    const branchAll = bagstatBranchGroups(arriving, noType, { bagOrder: true })
    expect(branchAll.map(group => group.title)).toEqual(expectedAll.map(group => group.title))
    expect(branchAll.map(group => group.rows.map(r => r.key))).toEqual(
      expectedAll.map(group => group.rows.map(r => r.key)),
    )
  })
})
