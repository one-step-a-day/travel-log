// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The page's other classification, judged without the real snapshots: whichever
// grouping is asked for, the rows are the same and only the blocks they are
// drawn in change.

import { describe, expect, it } from "vitest"
import { BAGSTAT_SECTIONS, type BagStatSection, type Region, UNSORTED } from "@/domain/bagstat"
import { MATERIAL_TABS, type MaterialTab } from "@/domain/names"
import { type BagStatRow, bagstatGroups, groupCounts, visibleBagstatRows } from "./compare"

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
