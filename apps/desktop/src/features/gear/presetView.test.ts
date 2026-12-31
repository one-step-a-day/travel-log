// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, describe, expect, it, vi } from "vitest"
import { CURRENT, EMPTY_GEAR, type GearBuild, type GearData } from "@/domain/gear"
import type { PartyPreset } from "@/domain/gearPartyPresets"
import { listedPresets, ownedOf, seatsOf } from "@/domain/gearPartySeats"
import { useGearStore } from "@/stores/gearStore"
import { savePreset } from "./parties"
import { pickedBy } from "./picking"
import { byLead, gearedIn } from "./presetView"

vi.mock("@/lib/backend", async importOriginal => ({
  ...(await importOriginal<object>()),
  saveGearData: vi.fn(async () => {}),
}))

/** An account with these characters, none with a constellation. */
const own = (keys: readonly string[]) => ownedOf(keys.map(key => ({ key, constellation: 0 })))
const picks = (...keys: string[]) => keys.map(character => ({ character }))

beforeEach(() => {
  // A made-up UID.
  useGearStore.setState({ uid: 100000001, data: EMPTY_GEAR, status: "ready" })
})

describe("byLead", () => {
  const party = (id: string, ...slots: string[][]): PartyPreset => ({
    id,
    name: {},
    slots: slots.map((keys, at) => ({ id: `s${at}`, picks: picks(...keys) })),
  })
  const presets = [
    party("a-short", ["A"], ["X"]),
    party("b-whole", ["B"], ["C"]),
    party("a-whole", ["A"], ["C"]),
    party("either", ["X", "B"], ["A"]),
  ]
  const grouped = (owned: string[], wanted?: string) =>
    byLead(listedPresets(presets, own(owned), wanted)).map(({ lead, parties }) => [
      lead,
      ...parties.map(({ preset }) => preset.id),
    ])

  it("puts a lead's parties together, where the first of them is listed", () => {
    // Listed as b-whole, a-whole, either, a-short: B's come first, and all of them.
    expect(grouped(["A", "B", "C"])).toEqual([
      ["B", "b-whole", "either"],
      ["A", "a-whole", "a-short"],
    ])
    expect(grouped(["A", "C"])).toEqual([["A", "a-whole", "a-short"]])
    expect(grouped([])).toEqual([])
  })

  it("goes by who stands first, not by who a party is meant for", () => {
    // Asked for, A stands second in the party X is meant to lead: B leads it.
    expect(grouped(["A", "B"], "A")).toEqual([
      ["B", "either"],
      ["A", "a-short", "a-whole"],
    ])
  })
})

describe("gearedIn", () => {
  const build = (id: string): GearBuild => ({
    id,
    name: "",
    sets: [],
    mains: { sands: [], goblet: [], circlet: [] },
  })
  // Builds of the test's own: the default ones change with the data.
  const gear: GearData = {
    ...EMPTY_GEAR,
    builds: {
      HuTao: [build("usual"), build("other")],
      Xingqiu: [build("only")],
      TravelerGeo: [build("geo")],
    },
  }
  const keys = ["HuTao", "Xingqiu", "TravelerGeo"]
  const preset: PartyPreset = {
    id: "t",
    name: {},
    slots: [
      { id: "main", picks: [{ character: "HuTao", build: "other" }] },
      // A build the character's list does not have.
      { id: "sub", picks: [{ character: "Xingqiu", build: "gone" }] },
      { id: "flex", picks: [{ character: "TravelerDendro", build: "dendro" }] },
    ],
  }
  const of = (data: GearData, at: number) => {
    const pick = preset.slots[at]?.picks[0]
    if (!pick) throw new Error("no such pick")
    const { key, by } = gearedIn(data, keys, pick)
    return [key, by]
  }

  it("is by the build the pick names, while the character has it", () => {
    expect(of(gear, 0)).toEqual(["HuTao", "other"])
    expect(of(gear, 1)).toEqual(["Xingqiu", "only"])
    // What the player gears it by counts where the pick's build does not.
    const kept = { ...gear, picked: { Xingqiu: CURRENT, HuTao: CURRENT } }
    expect(of(kept, 0)).toEqual(["HuTao", "other"])
    expect(of(kept, 1)).toEqual(["Xingqiu", CURRENT])
  })

  it("is the account's own Traveler, which has no build of another element's", () => {
    expect(of(gear, 2)).toEqual(["TravelerGeo", "geo"])
  })

  it("is what the saved party gears its members by", () => {
    const seats = seatsOf(preset, own(keys))
    savePreset(gear, preset, seats, keys)
    const [party] = useGearStore.getState().data.parties
    if (!party) throw new Error("nothing saved")
    expect(party.builds).toEqual({ HuTao: "other" })
    for (const { pick } of seats) {
      if (!pick) throw new Error("an empty slot")
      const { key, by } = gearedIn(gear, keys, pick)
      expect(party.members).toContain(key)
      expect(party.builds[key] ?? pickedBy(gear, key)).toBe(by)
    }
  })
})
