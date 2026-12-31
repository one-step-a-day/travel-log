// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, describe, expect, it } from "vitest"
import { BUNDLED_PRESETS, presetBuilds, setPresets } from "./gear"
import {
  BUNDLED_PARTY_PRESETS,
  partyPresetOf,
  partyPresets,
  partySourceFrom,
  pickFloor,
  SLOT_ROLES,
  setPartySource,
  slotRole,
} from "./gearPartyPresets"

const later = new Date(Date.parse(BUNDLED_PARTY_PRESETS.updatedAt) + 1000).toISOString()
const hutaoBuild = presetBuilds("HuTao")[0]?.id
const team = (more: Record<string, unknown> = {}) => ({
  id: "t",
  name: { zh: "x", en: "X" },
  slots: [
    { id: "main", picks: [{ character: "HuTao", build: hutaoBuild }] },
    { id: "hydro", picks: [{ character: "Xingqiu" }, { character: "Yelan", erFloor: 150 }] },
  ],
  ...more,
})
const from = (teams: readonly unknown[], updatedAt = later) =>
  partySourceFrom({ version: "next", updatedAt, teams })
/** The parties read from made-up data, as the server's would be. */
const read = (...teams: unknown[]) => {
  setPartySource(from(teams))
  return partyPresets()
}
const picksOf = (slot: unknown) =>
  read(team({ slots: [team().slots[0], slot] }))[0]?.slots[1]?.picks

afterEach(() => {
  setPartySource(BUNDLED_PARTY_PRESETS)
  setPresets(BUNDLED_PRESETS)
})

describe("the recommended parties that came with this version", () => {
  it("are all read, in their order", () => {
    const ids = BUNDLED_PARTY_PRESETS.teams.map(each => (each as { id: string }).id)
    expect(partyPresets().map(({ id }) => id)).toEqual(ids)
    expect(ids.length).toBeGreaterThan(0)
  })
})

describe("partySourceFrom", () => {
  it("takes the newer of the server's and those that came with this version", () => {
    expect(from([team()]).version).toBe("next")
    for (const time of [BUNDLED_PARTY_PRESETS.updatedAt, "2026-01-01T00:00:00Z", "soon"]) {
      expect(from([team()], time)).toBe(BUNDLED_PARTY_PRESETS)
    }
    const same = { version: BUNDLED_PARTY_PRESETS.version, updatedAt: later, teams: [team()] }
    expect(partySourceFrom(same)).toBe(BUNDLED_PARTY_PRESETS)
    expect(from([])).toBe(BUNDLED_PARTY_PRESETS)
  })
})

describe("partyPresets", () => {
  it("leaves out the fields it does not know and keeps the rest", () => {
    const [party] = read(team({ future: [1], name: { zh: "x", en: "X", ja: 5 } }))
    expect(party).toEqual(team())
    const hydro = { id: "hydro", note: "x", picks: [{ character: "Xingqiu", weapon: "y" }] }
    expect(picksOf(hydro)).toEqual([{ character: "Xingqiu" }])
  })

  it("leaves out a pick it cannot use as meant, and a slot's second mention of a character", () => {
    const usable = { character: "Yelan", erFloor: 0, erFloorAt: [{ constellation: 1 }] }
    const picks = [
      { character: "FutureHero" },
      { build: hutaoBuild },
      { character: "Xingqiu", build: hutaoBuild },
      { character: "Xingqiu", erFloor: -1 },
      { character: "Xingqiu", erFloor: 120.5 },
      { character: "Xingqiu", erFloorAt: "none" },
      { character: "Xingqiu", erFloorAt: [{ erFloor: 100 }] },
      // A prerequisite that cannot be read is not taken for none.
      { character: "Xingqiu", constellation: 0 },
      { character: "Xingqiu", constellation: 7 },
      { character: "Xingqiu", constellation: 1.5 },
      { character: "Xingqiu", constellation: "2" },
      { character: "Xingqiu", constellation: null },
      // Constellations the game does not have, twice, or the more first.
      { character: "Xingqiu", erFloorAt: [{ constellation: 7 }] },
      { character: "Xingqiu", erFloorAt: [{ constellation: 2 }, { constellation: 2, erFloor: 1 }] },
      { character: "Xingqiu", erFloorAt: [{ constellation: 4 }, { constellation: 1 }] },
      "Xingqiu",
      usable,
      { character: "Yelan" },
    ]
    expect(picksOf({ id: "hydro", picks })).toEqual([usable])
  })

  it("keeps the constellations a pick takes", () => {
    const picks = [{ character: "Xingqiu" }, { character: "Yelan", constellation: 6, erFloor: 150 }]
    expect(picksOf({ id: "hydro", picks })).toEqual(picks)
  })

  it("takes an empty list of constellations for none, as the default builds do", () => {
    const picks = [
      { character: "Xingqiu", erFloorAt: [] },
      { character: "Yelan", erFloor: 150, erFloorAt: [] },
    ]
    expect(picksOf({ id: "hydro", picks })).toEqual([
      { character: "Xingqiu" },
      { character: "Yelan", erFloor: 150 },
    ])
  })

  it("keeps a slot's first Traveler only: any element stands for them all", () => {
    const picks = [
      { character: "TravelerDendro" },
      { character: "Xingqiu" },
      { character: "TravelerPyro", erFloor: 150 },
    ]
    expect(picksOf({ id: "hydro", picks })).toEqual(picks.slice(0, 2))
  })

  it("leaves out a party that lost a slot or is not one, then goes by the rest", () => {
    const [main, hydro] = team().slots
    const bad = [
      team({ id: "a", slots: [main, { id: "hydro", picks: [{ character: "FutureHero" }] }] }),
      team({ id: "b", slots: [main] }),
      team({ id: "c", slots: [main, hydro, hydro] }),
      team({ id: "d", slots: [main, { ...hydro, id: 5 }] }),
      team({ id: "e", slots: [main, { id: "hydro" }] }),
      team({ id: "f", slots: Array.from({ length: 5 }, (_, at) => ({ ...hydro, id: `s${at}` })) }),
      team({ id: "" }),
      team({ id: 7 }),
      "t",
    ]
    expect(read(...bad, team(), team({ name: {} })).map(({ id }) => id)).toEqual(["t"])
    expect(read(team({ name: "x" }))[0]?.name).toEqual({})
  })

  it("goes by those that came with this version where none of the server's can be used", () => {
    const own = partyPresets()
    expect(read(team({ slots: [] }), "t")).toEqual(own)
  })

  it("drops the picks geared by a default build that is gone", () => {
    expect(read(team())[0]?.slots[0]?.picks).toHaveLength(1)
    const { HuTao: _, ...rest } = BUNDLED_PRESETS.byCharacter
    setPresets({ version: "other", updatedAt: later, byCharacter: rest })
    // Its first slot has no pick left, so the party is not listed: those bundled stand in.
    expect(partyPresetOf("t")).toBeUndefined()
  })
})

describe("slotRole", () => {
  it("is the first word of a slot's id, while that is a role", () => {
    expect(slotRole({ id: "main" })).toBe("main")
    expect(slotRole({ id: "buff-2" })).toBe("buff")
    expect(slotRole({ id: "apply-hydro-2" })).toBe("apply")
    for (const role of SLOT_ROLES) expect(slotRole({ id: `${role}-3` })).toBe(role)
  })

  it("is none for a word this version does not know", () => {
    expect(slotRole({ id: "healer" })).toBeUndefined()
    expect(slotRole({ id: "mainly" })).toBeUndefined()
    expect(slotRole({ id: "2-main" })).toBeUndefined()
    expect(slotRole({ id: "" })).toBeUndefined()
    // Not a role, though every object has it.
    expect(slotRole({ id: "constructor" })).toBeUndefined()
  })
})

describe("pickFloor", () => {
  it("is the pick's own at a constellation, none where it leaves that to the build", () => {
    expect(pickFloor({ character: "a" }, 6)).toBeUndefined()
    expect(pickFloor({ character: "a", erFloorAt: [] }, 6)).toBeUndefined()
    expect(pickFloor({ character: "a", erFloor: 0 }, 0)).toBe(0)
    const steps = [{ constellation: 2, erFloor: 120 }, { constellation: 6 }]
    const pick = { character: "a", erFloor: 160, erFloorAt: steps }
    expect([0, 1, 2, 5, 6].map(constellation => pickFloor(pick, constellation))).toEqual([
      160, 160, 120, 120, 0,
    ])
    // Steps alone take the build's place too: below the first of them, the party asks for none.
    expect(pickFloor({ character: "a", erFloorAt: steps }, 0)).toBe(0)
    // A step below the constellations a pick takes is the one its character has reached.
    const taking = {
      character: "a",
      constellation: 6,
      erFloorAt: [{ constellation: 1, erFloor: 210 }],
    }
    expect(pickFloor(taking, 6)).toBe(210)
  })
})
