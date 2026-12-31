// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { PartyPreset } from "./gearPartyPresets"
import { choicesOf, listedPresets, ownedOf, seatsOf, wantedChoices } from "./gearPartySeats"

/** An account with these characters, each with as many constellations. */
const own = (keys: readonly string[], constellation = 0) =>
  ownedOf(keys.map(key => ({ key, constellation })))

describe("seatsOf", () => {
  const picks = (...keys: string[]) => keys.map(character => ({ character }))
  const preset: PartyPreset = {
    id: "p",
    name: {},
    slots: [
      { id: "main", picks: picks("A") },
      { id: "one", picks: picks("B", "C", "D") },
      { id: "two", picks: picks("C", "B") },
      { id: "three", picks: picks("E", "D") },
    ],
  }
  const seated = (owned: string[], fixed = {}, wanted?: string) =>
    seatsOf(preset, own(owned), fixed, wanted).map(({ pick }) => pick?.character)

  it("seats the first picks the account has", () => {
    const seats = seatsOf(preset, own(["A", "B", "C", "D", "E"]))
    expect(seats.map(({ pick, rank }) => [pick?.character, rank])).toEqual([
      ["A", 0],
      ["B", 0],
      ["C", 0],
      ["E", 0],
    ])
    expect(seats.map(({ slot }) => slot.id)).toEqual(["main", "one", "two", "three"])
  })

  it("fills as many slots as it can before it looks at who is preferred", () => {
    // C is the earliest the account has for the second slot, and the only one for the third.
    expect(seated(["A", "C", "D", "E"])).toEqual(["A", "D", "C", "E"])
    expect(seated(["B", "C", "D"])).toEqual([undefined, "B", "C", "D"])
    // With as many empty either way, each stands where it is preferred.
    expect(seated(["A", "B", "D"])).toEqual(["A", "B", undefined, "D"])
    expect(seated(["A", "C"])).toEqual(["A", undefined, "C", undefined])
    expect(seated([])).toEqual([undefined, undefined, undefined, undefined])
  })

  it("has someone lead before it looks at who is preferred elsewhere", () => {
    const led: PartyPreset = {
      id: "led",
      name: {},
      slots: [
        { id: "main", picks: picks("A", "X") },
        { id: "one", picks: picks("X") },
      ],
    }
    const of = (owned: string[]) => seatsOf(led, own(owned)).map(({ pick }) => pick?.character)
    expect(of(["X"])).toEqual(["X", undefined])
    expect(of(["A", "X"])).toEqual(["A", "X"])
  })

  it("seats the character asked for where it is a pick", () => {
    expect(seated(["A", "B", "C", "D", "E"], {}, "D")).toEqual(["A", "B", "C", "D"])
    expect(seated(["A", "B", "C", "E"], {}, "Z")).toEqual(["A", "B", "C", "E"])
  })

  it("keeps the characters the player chose and seats the others around them", () => {
    expect(seated(["A", "B", "C", "D", "E"], { one: "C" })).toEqual(["A", "C", "B", "E"])
    expect(seated(["A", "B", "C", "D", "E"], { one: "D", three: "D" })).toEqual([
      "A",
      "D",
      "C",
      "E",
    ])
    // One that is no pick of the slot, or that the account lacks, is not a choice.
    expect(seated(["A", "B", "C", "E"], { one: "E", two: "D" })).toEqual(["A", "B", "C", "E"])
  })
})

describe("a pick that takes constellations", () => {
  const preset: PartyPreset = {
    id: "p",
    name: {},
    slots: [
      { id: "main", picks: [{ character: "A" }] },
      { id: "one", picks: [{ character: "B" }, { character: "C", constellation: 2 }] },
      { id: "two", picks: [{ character: "D" }, { character: "TravelerDendro", constellation: 6 }] },
    ],
  }
  /** Who stands where, with the constellations of each character the account has. */
  const seated = (has: Record<string, number>, fixed = {}, wanted?: string) => {
    const owned = ownedOf(
      Object.entries(has).map(([key, constellation]) => ({ key, constellation })),
    )
    return seatsOf(preset, owned, fixed, wanted).map(({ pick }) => pick?.character)
  }

  it("is as one the account lacks until the character has them", () => {
    expect(seated({ A: 0, C: 1 })).toEqual(["A", undefined, undefined])
    expect(seated({ A: 0, C: 2 })).toEqual(["A", "C", undefined])
    expect(seated({ A: 0, C: 6 })).toEqual(["A", "C", undefined])
    // Not for the player to choose, nor a party of the character asked for.
    expect(seated({ A: 0, C: 1 }, { one: "C" })).toEqual(["A", undefined, undefined])
    const short = ownedOf([
      { key: "A", constellation: 0 },
      { key: "C", constellation: 1 },
    ])
    expect(listedPresets([preset], short, "C")).toEqual([])
    expect(listedPresets([preset], short)).toMatchObject([{ missing: 2 }])
  })

  it("can be chosen for its slot once the character has just as many", () => {
    expect(seated({ A: 0, B: 0, C: 2 })).toEqual(["A", "B", undefined])
    expect(seated({ A: 0, B: 0, C: 2 }, { one: "C" })).toEqual(["A", "C", undefined])
    expect(seated({ A: 0, B: 0, C: 2 }, {}, "C")).toEqual(["A", "C", undefined])
  })

  it("leaves the character free for a slot that takes none", () => {
    const both: PartyPreset = {
      id: "both",
      name: {},
      slots: [
        { id: "main", picks: [{ character: "A" }] },
        { id: "one", picks: [{ character: "B" }, { character: "C", constellation: 6 }] },
        { id: "two", picks: [{ character: "D" }, { character: "C" }] },
      ],
    }
    const seatedIn = (constellation: number, fixed = {}) =>
      seatsOf(both, own(["A", "C"], constellation), fixed).map(({ pick }) => pick?.character)
    expect(seatedIn(0)).toEqual(["A", undefined, "C"])
    expect(seatedIn(0, { one: "C" })).toEqual(["A", undefined, "C"])
    expect(seatedIn(6, { one: "C" })).toEqual(["A", "C", undefined])
    const choices = (constellation: number) =>
      both.slots.map(slot =>
        choicesOf(slot, own(["A", "C"], constellation)).map(({ pick }) => pick.character),
      )
    expect(choices(0)).toEqual([["A"], ["B"], ["D", "C"]])
    expect(choices(6)).toEqual([["A"], ["B", "C"], ["D", "C"]])
  })

  it("is met by the Traveler of its own element only", () => {
    expect(seated({ A: 0, TravelerDendro: 6 })).toEqual(["A", undefined, "TravelerDendro"])
    expect(seated({ A: 0, TravelerDendro: 5 })).toEqual(["A", undefined, undefined])
    // Constellations are an element's own: those of another say nothing.
    expect(seated({ A: 0, TravelerGeo: 6 })).toEqual(["A", undefined, undefined])
  })

  it("does not keep a party the account has no one to lead for", () => {
    const [main, ...rest] = preset.slots
    if (!main) throw new Error("no slot")
    const led = {
      ...preset,
      slots: [{ id: "main", picks: [{ character: "A", constellation: 1 }] }, ...rest],
    }
    const owned = (constellation: number) =>
      ownedOf([
        { key: "A", constellation },
        { key: "B", constellation: 0 },
      ])
    expect(listedPresets([led], owned(0))).toEqual([])
    expect(listedPresets([led], owned(1))).toMatchObject([{ missing: 1 }])
  })
})

describe("the Traveler in a recommended party", () => {
  const picks = (...keys: string[]) => keys.map(character => ({ character }))
  const preset: PartyPreset = {
    id: "p",
    name: {},
    slots: [
      { id: "main", picks: picks("A") },
      { id: "dendro", picks: picks("TravelerDendro", "B") },
      { id: "flex", picks: picks("TravelerAnemo", "C") },
    ],
  }
  const seated = (owned: string[], fixed = {}, wanted?: string) =>
    seatsOf(preset, own(owned), fixed, wanted).map(({ pick }) => pick?.character)

  it("is the one the account has, of any element, and stands in one slot only", () => {
    expect(seated(["A", "TravelerGeo", "C"])).toEqual(["A", "TravelerDendro", "C"])
    expect(seated(["A", "TravelerGeo"])).toEqual(["A", "TravelerDendro", undefined])
    // With someone else for the slot it is first for, it fills the other.
    expect(seated(["A", "TravelerGeo", "B"])).toEqual(["A", "B", "TravelerAnemo"])
    expect(seated(["A", "B", "C"])).toEqual(["A", "B", "C"])
  })

  it("can be chosen for a slot or asked for", () => {
    const owned = ["A", "TravelerGeo", "B", "C"]
    expect(seated(owned, { flex: "TravelerAnemo" })).toEqual(["A", "B", "TravelerAnemo"])
    expect(seated(owned, {}, "TravelerGeo")).toEqual(["A", "TravelerDendro", "C"])
    const listed = listedPresets([preset], own(["A", "TravelerGeo"]), "TravelerGeo")
    expect(listed).toMatchObject([{ missing: 1 }])
    expect(listedPresets([preset], own(["A"]), "TravelerGeo")).toEqual([])
  })
})

describe("choicesOf", () => {
  it("shows the picks the account lacks and leaves out those it has too few constellations for", () => {
    const slot = {
      id: "s",
      picks: [
        { character: "A" },
        { character: "B", constellation: 2 },
        { character: "C", constellation: 6 },
        { character: "D" },
        { character: "E", constellation: 1 },
      ],
    }
    const owned = ownedOf([
      { key: "A", constellation: 0 },
      { key: "B", constellation: 2 },
      { key: "C", constellation: 5 },
    ])
    expect(choicesOf(slot, owned).map(({ pick, has }) => [pick.character, has])).toEqual([
      ["A", true],
      ["B", true],
      ["D", false],
      ["E", false],
    ])
  })
})

describe("wantedChoices", () => {
  const led: PartyPreset = {
    id: "led",
    name: {},
    slots: [
      { id: "main", picks: [{ character: "A" }] },
      { id: "one", picks: [{ character: "B" }, { character: "C", constellation: 2 }] },
      { id: "two", picks: [{ character: "TravelerDendro" }] },
    ],
  }
  // No one to lead it: who else stands in it is not to ask for.
  const other: PartyPreset = {
    id: "other",
    name: {},
    slots: [
      { id: "main", picks: [{ character: "X" }] },
      { id: "one", picks: [{ character: "D" }] },
    ],
  }
  const keys = ["A", "B", "C", "D", "TravelerGeo"]

  it("has those that can stand in a party the account has someone to lead", () => {
    expect(wantedChoices([led, other], own(keys), keys)).toEqual(["A", "B", "TravelerGeo"])
    expect(wantedChoices([led, other], own(keys, 2), keys)).toEqual(["A", "B", "C", "TravelerGeo"])
    expect(wantedChoices([other], own(keys), keys)).toEqual([])
  })
})

describe("listedPresets", () => {
  const picks = (...keys: string[]) => keys.map(character => ({ character }))
  const party = (id: string, ...slots: string[][]): PartyPreset => ({
    id,
    name: {},
    slots: slots.map((keys, at) => ({ id: `s${at}`, picks: picks(...keys) })),
  })
  const presets = [
    party("short", ["A"], ["X"], ["Y"]),
    party("second", ["B", "A"], ["C"]),
    party("whole", ["A"], ["B"]),
    party("none", ["X"], ["Y"]),
    party("alike", ["A"], ["B"]),
  ]
  const ids = (owned: string[], wanted?: string) =>
    listedPresets(presets, own(owned), wanted).map(({ preset, missing }) => [preset.id, missing])

  it("lists those the account has someone to lead, the ones it fills best first", () => {
    expect(ids(["A", "B", "C"])).toEqual([
      ["second", 0],
      ["whole", 0],
      ["alike", 0],
      ["short", 2],
    ])
    expect(ids(["A", "C"])).toEqual([
      ["second", 0],
      ["whole", 1],
      ["alike", 1],
      ["short", 2],
    ])
    // Without the one a party is built around, it is not that party.
    expect(ids(["B", "C"])).toEqual([["second", 0]])
    expect(ids(["C"])).toEqual([])
    expect(ids([])).toEqual([])
  })

  it("lists only those the character asked for stands in", () => {
    expect(ids(["A", "B", "C"], "C")).toEqual([["second", 0]])
    expect(ids(["A", "B"], "A")).toEqual([
      ["whole", 0],
      ["alike", 0],
      ["second", 1],
      ["short", 2],
    ])
  })
})
