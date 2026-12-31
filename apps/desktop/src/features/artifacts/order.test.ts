// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { artifactMarks } from "@/domain/artifactMark"
import type { Artifact, Character } from "@/domain/good"
import { text } from "@/i18n"
import type { ArtifactFilters } from "@/stores/artifactListStore"
import {
  type ArtifactRow,
  artifactRows,
  countWith,
  filtersFor,
  mainsLeft,
  setsLeft,
  visibleArtifacts,
} from "./order"

const artifact = (fields: Partial<Artifact> = {}): Artifact => ({
  setKey: "FakeSet",
  slotKey: "flower",
  level: 0,
  rarity: 5,
  mainStatKey: "hp",
  location: "",
  lock: false,
  substats: [],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
  ...fields,
})

let nextId = 0
function row(fields: Partial<Artifact> = {}, setName = "Fake"): ArtifactRow {
  return { id: nextId++, artifact: artifact(fields), setName }
}

const ids = (rows: ArtifactRow[]) => rows.map(r => r.id)
const all: ArtifactFilters = { slot: null, set: null, main: null, subs: [], equip: "all" }
const sub = (key: string) => ({ key, value: 1 })
const rowsOf = (artifacts: Artifact[], characters: Character[] = [], weights = {}) =>
  artifactRows({ artifacts, characters, weapons: [] }, { weights })

describe("artifactRows", () => {
  it("names unknown sets as not in the data", () => {
    const [only] = rowsOf([artifact({ setKey: "FakeSet" })])
    expect(only?.setName).toBe(text.names.unknown("FakeSet"))
  })

  it("names the wielder, any Traveler as the Traveler, and no one when unequipped", () => {
    const rows = rowsOf([
      artifact({ location: "FakeHero" }),
      artifact({ location: "Traveler" }),
      artifact(),
    ])
    expect(rows.map(r => r.wielder?.name)).toEqual([
      text.names.unknown("FakeHero"),
      text.names.traveler,
      undefined,
    ])
  })

  it("orders by level, then rarity, then set name, then slot, then the export's order", () => {
    const rows = rowsOf([
      artifact({ level: 16 }),
      artifact({ level: 20, rarity: 4 }),
      artifact({ level: 20, setKey: "FakeB" }),
      artifact({ level: 20, setKey: "FakeA", slotKey: "circlet" }),
      artifact({ level: 20, setKey: "FakeA", slotKey: "plume" }),
      artifact({ level: 20, setKey: "FakeA", slotKey: "plume" }),
    ])
    expect(ids(rows)).toEqual([4, 5, 3, 2, 1, 0])
  })

  it("scores the equipped pieces as the character's own page does, by the player's weights", () => {
    const character = {
      key: "HuTao",
      level: 90,
      constellation: 0,
      ascension: 6,
      talent: { auto: 1, skill: 1, burst: 1 },
    } satisfies Character
    const worn = [
      artifact({ location: "HuTao", level: 20, substats: [sub("critRate_"), sub("def")] }),
      artifact({ location: "HuTao", level: 20, slotKey: "sands", mainStatKey: "hp_" }),
    ]
    const pieces = [...worn, artifact({ level: 20 }), artifact({ location: "FakeHero" })]
    for (const weights of [undefined, { def: 100 }]) {
      const rows = rowsOf(pieces, [character], weights && { HuTao: weights })
      const marks = artifactMarks(character, undefined, worn, weights)?.pieces
      expect(marks).toHaveLength(2)
      expect([0, 1, 2, 3].map(id => rows.find(r => r.id === id)?.mark)).toEqual([
        ...(marks ?? []),
        undefined,
        undefined,
      ])
    }
  })
})

describe("filtersFor", () => {
  it("lets go of a set and a main stat these rows do not have, and of nothing else", () => {
    const rows = [row({ setKey: "FakeA", mainStatKey: "atk_" })]
    const here = { ...all, slot: "plume", set: "FakeA", main: "atk_", subs: ["hp"] } as const
    expect(filtersFor(rows, here)).toBe(here)
    expect(filtersFor(rows, { ...here, set: "FakeB" })).toEqual({ ...here, set: null })
    expect(filtersFor(rows, { ...here, main: "hp" })).toEqual({ ...here, main: null })
  })
})

describe("countWith", () => {
  it("counts what a change leaves with the other filters as they are", () => {
    const rows = [
      row({ slotKey: "plume", substats: [sub("hp")] }),
      row({ slotKey: "plume", substats: [sub("hp"), sub("def")], location: "FakeHero" }),
      row({ substats: [sub("hp"), sub("def")] }),
    ]
    const filters: ArtifactFilters = { ...all, slot: "plume", subs: ["hp"] }
    expect(countWith(rows, filters, {})).toBe(2)
    expect(countWith(rows, filters, { subs: ["hp", "def"] })).toBe(1)
    expect(countWith(rows, filters, { slot: null })).toBe(3)
    expect(countWith(rows, filters, { equip: "free" })).toBe(1)
  })
})

describe("setsLeft and mainsLeft", () => {
  const rows = [
    row({ setKey: "FakeB", mainStatKey: "critRate_", slotKey: "circlet" }),
    row({ setKey: "FakeA", mainStatKey: "fake_", slotKey: "circlet" }),
    row({ setKey: "FakeB", mainStatKey: "atk_", slotKey: "circlet" }),
    row({ setKey: "FakeC", mainStatKey: "hp" }),
  ]
  const counts = (list: { key: string; count: number }[]) => list.map(o => [o.key, o.count])

  it("list what the other filters leave with how many, sets by name, stats in their order", () => {
    const filters: ArtifactFilters = { ...all, slot: "circlet" }
    expect(counts(setsLeft(rows, filters))).toEqual([
      ["FakeA", 1],
      ["FakeB", 2],
    ])
    expect(counts(mainsLeft(rows, filters))).toEqual([
      ["atk_", 1],
      ["critRate_", 1],
      ["fake_", 1],
    ])
  })

  it("keep the one picked, which does not narrow its own list, even with none left", () => {
    const filters: ArtifactFilters = { ...all, slot: "circlet", set: "FakeC", main: "hp" }
    expect(counts(setsLeft(rows, { ...filters, main: null }))).toEqual([
      ["FakeA", 1],
      ["FakeB", 2],
      ["FakeC", 0],
    ])
    expect(counts(mainsLeft(rows, { ...filters, set: "FakeB" }))).toEqual([
      ["hp", 0],
      ["atk_", 1],
      ["critRate_", 1],
    ])
  })
})

describe("visibleArtifacts", () => {
  it("keeps only the chosen slot", () => {
    const rows = [row({ slotKey: "sands" }), row({ slotKey: "goblet" })]
    expect(visibleArtifacts(rows, { ...all, slot: "goblet" }, "level")).toEqual([rows[1]])
  })

  it("keeps only the chosen main stat, percentage and flat apart", () => {
    const rows = [row({ mainStatKey: "hp" }), row({ mainStatKey: "hp_" })]
    expect(visibleArtifacts(rows, { ...all, main: "hp_" }, "level")).toEqual([rows[1]])
  })

  it("keeps those that hold every chosen substat, activated or not", () => {
    const rows = [
      row({ substats: [sub("hp"), sub("atk_")] }),
      row({ substats: [sub("hp"), sub("atk")] }),
      row({ substats: [sub("atk_")], unactivatedSubstats: [sub("hp")] }),
    ]
    expect(visibleArtifacts(rows, { ...all, subs: ["hp"] }, "level")).toEqual(rows)
    expect(visibleArtifacts(rows, { ...all, subs: ["hp", "atk_"] }, "level")).toEqual([
      rows[0],
      rows[2],
    ])
  })

  it("keeps only the chosen set", () => {
    const rows = [row({ setKey: "FakeA" }), row({ setKey: "FakeB" })]
    expect(visibleArtifacts(rows, { ...all, set: "FakeA" }, "level")).toEqual([rows[0]])
  })

  it("keeps only unequipped artifacts when asked", () => {
    const rows = [row({ location: "FakeHero" }), row()]
    expect(visibleArtifacts(rows, { ...all, equip: "free" }, "level")).toEqual([rows[1]])
  })

  it("keeps only equipped artifacts when asked", () => {
    const rows = [row({ location: "FakeHero" }), row()]
    expect(visibleArtifacts(rows, { ...all, equip: "equipped" }, "level")).toEqual([rows[0]])
  })

  it("sorts by activated substats, most first, ties in the rows' order", () => {
    const rows = [
      row({ substats: [sub("hp"), sub("atk")], unactivatedSubstats: [sub("def")] }),
      row({ substats: [sub("hp"), sub("atk"), sub("def"), sub("enerRech_")] }),
      row({ substats: [sub("hp"), sub("atk"), sub("def")] }),
      row({ substats: [sub("hp"), sub("atk"), sub("def"), sub("critRate_")] }),
    ]
    expect(visibleArtifacts(rows, all, "substats")).toEqual([rows[1], rows[3], rows[2], rows[0]])
    expect(visibleArtifacts(rows, all, "level")).toEqual(rows)
  })

  it("sorts by acquisition, newest first, pieces without a guid last in the rows' order", () => {
    const rows = [
      row({ guid: "30064771073" }),
      row(),
      row({ guid: "30064771075" }),
      row({ guid: "18446744073709551000" }),
      row(),
    ]
    expect(visibleArtifacts(rows, all, "acquired")).toEqual([
      rows[3],
      rows[2],
      rows[0],
      rows[1],
      rows[4],
    ])
  })

  it("applies all filters together and keeps the rows' order", () => {
    const rows = [
      row({ slotKey: "plume", setKey: "FakeA" }),
      row({ slotKey: "flower", setKey: "FakeA" }),
      row({ slotKey: "plume", setKey: "FakeA", location: "FakeHero" }),
      row({ slotKey: "plume", setKey: "FakeB" }),
      row({ slotKey: "plume", setKey: "FakeA" }),
    ]
    const filters = { ...all, slot: "plume", set: "FakeA", equip: "free" } as const
    expect(visibleArtifacts(rows, filters, "level")).toEqual([rows[0], rows[4]])
  })
})
