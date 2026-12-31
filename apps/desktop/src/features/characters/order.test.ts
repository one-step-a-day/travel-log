// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Character } from "@/domain/good"
import { type CharacterFilters, NO_FILTERS } from "@/stores/characterListStore"
import { countWith, type ListInfos, visibleCharacters } from "./order"

function character(key: string, level: number, constellation = 0): Character {
  return {
    key,
    level,
    ascension: 6,
    constellation,
    talent: { auto: 1, skill: 1, burst: 1 },
  }
}

const none: ListInfos = new Map()
const keys = (list: readonly Character[]) => list.map(c => c.key)
const filtered = (
  list: readonly Character[],
  change: Partial<CharacterFilters>,
  infos: ListInfos = none,
) => keys(visibleCharacters(list, { ...NO_FILTERS, ...change }, "level", infos))

describe("visibleCharacters", () => {
  // Bundled names, for their element, weapon and rarity.
  const known = [character("HuTao", 90), character("Xiangling", 80), character("Amber", 70)]

  it("keeps every character without filters, those the data lacks included", () => {
    expect(filtered([...known, character("FakeHeroA", 1)], {})).toHaveLength(4)
  })

  it("keeps the chosen element, weapon type and rarity", () => {
    expect(filtered(known, { element: "pyro" })).toHaveLength(3)
    expect(filtered(known, { element: "hydro" })).toEqual([])
    expect(filtered(known, { weapon: "polearm" })).toEqual(["HuTao", "Xiangling"])
    expect(filtered(known, { weapon: "polearm", rarity: 4 })).toEqual(["Xiangling"])
  })

  it("counts 90 and past as the top level", () => {
    const roster = [character("A", 100), character("B", 90), character("C", 89)]
    expect(filtered(roster, { level: "max" })).toEqual(["A", "B"])
    expect(filtered(roster, { level: "below" })).toEqual(["C"])
  })

  it("keeps friendship 10 or below it, and neither for a character without one", () => {
    const roster = [character("A", 3), character("B", 2), character("C", 1)]
    const infos: ListInfos = new Map([
      ["A", { friendship: 10 }],
      ["B", { friendship: 9 }],
      ["C", {}],
    ])
    expect(filtered(roster, {}, infos)).toEqual(["A", "B", "C"])
    expect(filtered(roster, { friendship: "max" }, infos)).toEqual(["A"])
    expect(filtered(roster, { friendship: "below" }, infos)).toEqual(["B"])
  })

  it("keeps C6 or the others", () => {
    const roster = [character("A", 2, 6), character("B", 1, 5)]
    expect(filtered(roster, { constellation: "max" })).toEqual(["A"])
    expect(filtered(roster, { constellation: "below" })).toEqual(["B"])
  })

  it("sorts by artifact score, highest first, the characters without one last", () => {
    const mark = (total: number) => ({ mark: { total, grade: "B" } })
    const infos: ListInfos = new Map([
      ["FakeHeroA", mark(12.5)],
      ["FakeHeroC", mark(40)],
      ["FakeHeroD", mark(12.5)],
    ])
    const party = [
      character("FakeHeroA", 90),
      character("FakeHeroB", 90),
      character("FakeHeroC", 20),
      character("FakeHeroD", 80),
      character("FakeHeroE", 1),
    ]
    expect(keys(visibleCharacters(party, NO_FILTERS, "mark", infos))).toEqual([
      "FakeHeroC",
      "FakeHeroA",
      "FakeHeroD",
      "FakeHeroB",
      "FakeHeroE",
    ])
  })
})

describe("countWith", () => {
  it("counts what a choice leaves with the other filters and the search as they are", () => {
    const roster = [
      character("FakeHeroA", 90, 6),
      character("FakeHeroB", 90),
      character("Other", 90, 6),
    ]
    const filters: CharacterFilters = { ...NO_FILTERS, constellation: "max", query: "fakehero" }
    expect(countWith(roster, filters, none, { level: "max" })).toBe(1)
    expect(countWith(roster, filters, none, { constellation: "below" })).toBe(1)
    expect(countWith(roster, filters, none, { level: "below" })).toBe(0)
  })
})
