// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Weapon } from "@/domain/good"
import { text } from "@/i18n"
import type { WeaponFilters, WeaponSort } from "@/stores/weaponListStore"
import { countWith, visibleWeapons, type WeaponRow, weaponRows } from "./order"

const weapon = (key: string, location = ""): Weapon => ({
  key,
  level: 1,
  ascension: 0,
  refinement: 1,
  location,
  lock: false,
})

type Fields = Partial<Pick<Weapon, "key" | "level" | "refinement" | "location">> &
  Pick<WeaponRow, "rarity" | "type">

let nextId = 0
function row(name: string, fields: Fields): WeaponRow {
  const { key = `Fake${name}`, level = 1, refinement = 1, location = "", ...rest } = fields
  return { id: nextId++, weapon: { ...weapon(key, location), level, refinement }, name, ...rest }
}

const names = (rows: WeaponRow[]) => rows.map(r => r.name)
const all: WeaponFilters = {
  type: null,
  rarity: null,
  equip: "all",
  level: null,
  refinement: null,
  query: "",
}
const filtered = (rows: WeaponRow[], change: Partial<WeaponFilters>) =>
  names(visibleWeapons(rows, { ...all, ...change }, "rarity", true))
const sorted = (rows: WeaponRow[], sort: WeaponSort = "rarity", desc = true) =>
  names(visibleWeapons(rows, all, sort, desc))

describe("weaponRows", () => {
  it("names unknown keys as not in the data and gives them no rarity or type", () => {
    const [only] = weaponRows([weapon("FakeBlade")])
    expect(only?.name).toBe(text.names.unknown("FakeBlade"))
    expect(only?.rarity).toBeUndefined()
    expect(only?.type).toBeUndefined()
  })

  it("names the wielder, any Traveler as the Traveler, and no one when unequipped", () => {
    const rows = weaponRows([
      weapon("FakeA", "FakeHero"),
      weapon("FakeB", "Traveler"),
      weapon("FakeC"),
    ])
    expect(rows.map(r => r.wielder?.name)).toEqual([
      text.names.unknown("FakeHero"),
      text.names.traveler,
      undefined,
    ])
  })

  it("gives the wielder's icon when the data has one, and none for the Traveler", () => {
    const [known, traveler] = weaponRows([weapon("FakeA", "Bennett"), weapon("FakeB", "Traveler")])
    expect(known?.wielder?.icon).toEqual(expect.any(String))
    expect(traveler?.wielder?.icon).toBeUndefined()
  })

  it("numbers the rows in the export's order", () => {
    expect(weaponRows([weapon("FakeA"), weapon("FakeA")]).map(r => r.id)).toEqual([0, 1])
  })
})

describe("visibleWeapons", () => {
  it("keeps only the chosen type", () => {
    const rows = [row("A", { type: "sword" }), row("B", { type: "bow" }), row("C", {})]
    expect(filtered(rows, { type: "bow" })).toEqual(["B"])
  })

  it("keeps the names holding the search, in any case and either language", () => {
    const rows = [
      row("Aquila Favonia", {}),
      row("\u5929\u7a7a\u4e4b\u5203", {}),
      row("Skyward Blade", {}),
    ]
    expect(filtered(rows, { query: " aquila " })).toEqual(["Aquila Favonia"])
    expect(filtered(rows, { query: "\u5929\u7a7a" })).toEqual(["\u5929\u7a7a\u4e4b\u5203"])
    expect(filtered(rows, { query: "BLADE" })).toEqual(["Skyward Blade"])
  })

  it("keeps only unequipped weapons when asked", () => {
    const rows = [row("A", { location: "FakeHero" }), row("B", {})]
    expect(filtered(rows, { equip: "free" })).toEqual(["B"])
  })

  it("keeps only equipped weapons when asked", () => {
    const rows = [row("A", { location: "FakeHero" }), row("B", {})]
    expect(filtered(rows, { equip: "equipped" })).toEqual(["A"])
  })

  it("keeps only the chosen rarity", () => {
    const rows = [row("A", { rarity: 5 }), row("B", { rarity: 4 }), row("C", {})]
    expect(filtered(rows, { rarity: 4 })).toEqual(["B"])
  })

  it("keeps only weapons at or below their rarity's top level when asked", () => {
    const rows = [
      row("A", { rarity: 5, level: 90 }),
      row("B", { rarity: 5, level: 80 }),
      row("C", { rarity: 2, level: 70 }),
      row("D", { rarity: 1, level: 60 }),
      row("E", { level: 70 }),
    ]
    expect(filtered(rows, { level: "below" })).toEqual(["B", "D", "E"])
    expect(filtered(rows, { level: "max" })).toEqual(["A", "C"])
  })

  it("keeps only fully refined weapons or the others when asked", () => {
    const rows = [row("A", { refinement: 5 }), row("B", { refinement: 4 }), row("C", {})]
    expect(filtered(rows, { refinement: "max" })).toEqual(["A"])
    expect(filtered(rows, { refinement: "below" })).toEqual(["B", "C"])
  })

  it("sorts lowest first when asked, ties by name all the same", () => {
    const rows = [
      row("A", { rarity: 4, level: 90, refinement: 5 }),
      row("B", { rarity: 5, level: 20 }),
      row("C", { rarity: 4, level: 90, refinement: 1 }),
      row("D", { level: 90 }),
      row("F", { rarity: 4, level: 1 }),
      row("E", { rarity: 4, level: 1 }),
    ]
    expect(sorted(rows, "rarity", false)).toEqual(["D", "E", "F", "C", "A", "B"])
  })

  it("sorts by rarity, then level, then refinement, highest first", () => {
    const rows = [
      row("A", { rarity: 4, level: 90, refinement: 5 }),
      row("B", { rarity: 5, level: 20 }),
      row("C", { rarity: 4, level: 90, refinement: 1 }),
      row("D", { level: 90 }),
    ]
    expect(sorted(rows)).toEqual(["B", "A", "C", "D"])
  })

  it("sorts by level, then rarity, then refinement", () => {
    const rows = [
      row("A", { rarity: 4, level: 80, refinement: 5 }),
      row("B", { rarity: 5, level: 80 }),
      row("C", { rarity: 4, level: 90 }),
      row("D", { rarity: 4, level: 80, refinement: 2 }),
    ]
    expect(sorted(rows, "level")).toEqual(["C", "B", "A", "D"])
  })

  it("sorts by refinement, then rarity, then level", () => {
    const rows = [
      row("A", { rarity: 4, refinement: 5, level: 1 }),
      row("B", { rarity: 5, refinement: 1 }),
      row("C", { rarity: 4, refinement: 5, level: 90 }),
      row("D", { rarity: 5, refinement: 5 }),
    ]
    expect(sorted(rows, "refinement")).toEqual(["D", "C", "A", "B"])
  })

  it("breaks full ties by name and then by key", () => {
    const rows = [row("B", {}), row("A", { key: "FakeZ" }), row("A", {})]
    expect(visibleWeapons(rows, all, "rarity", true).map(r => [r.name, r.weapon.key])).toEqual([
      ["A", "FakeA"],
      ["A", "FakeZ"],
      ["B", "FakeB"],
    ])
  })

  it("leaves the given rows in their order", () => {
    const rows = [row("B", {}), row("A", {})]
    visibleWeapons(rows, all, "rarity", true)
    expect(names(rows)).toEqual(["B", "A"])
  })
})

describe("countWith", () => {
  const rows = [
    row("A", { type: "sword", rarity: 5 }),
    row("B", { type: "sword", rarity: 4 }),
    row("BB", { type: "bow", rarity: 4 }),
  ]

  it("counts what a choice leaves with the other filters and the search as they are", () => {
    const filters: WeaponFilters = { ...all, type: "sword", query: "b" }
    expect(countWith(rows, filters, { rarity: 4 })).toBe(1)
    expect(countWith(rows, filters, { rarity: 5 })).toBe(0)
  })

  it("counts another choice of a filter in place of the one picked", () => {
    expect(countWith(rows, { ...all, type: "sword" }, { type: "bow" })).toBe(1)
  })
})
