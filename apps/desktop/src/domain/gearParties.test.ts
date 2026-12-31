// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, describe, expect, it } from "vitest"
import type { GameParty } from "./account"
import { ANY, buildsOf, CURRENT, EMPTY_GEAR, type GearData, type Party } from "./gear"
import { gearInParty, partiesOf } from "./gearParties"
import { BUNDLED_PARTY_PRESETS, setPartySource } from "./gearPartyPresets"
import type { Character } from "./good"

const hero = (key: string): Character => ({
  key,
  level: 90,
  ascension: 6,
  constellation: 0,
  talent: { auto: 1, skill: 1, burst: 1 },
})
const account = (parties?: GameParty[], currentParty?: number) => ({
  characters: ["HuTao", "Furina", "Bennett", "TravelerGeo", "TravelerAnemo"].map(hero),
  weapons: [],
  artifacts: [],
  parties,
  currentParty,
})
const inGame = (slot: number, characters: string[], name = ""): GameParty => ({
  slot,
  name,
  characters,
})
const saved = (more: Partial<Party> = {}): Party => ({
  id: "a",
  name: "",
  members: ["HuTao", "Furina"],
  builds: {},
  ...more,
})
const gear = (more: Partial<GearData> = {}): GearData => ({ ...EMPTY_GEAR, ...more })

describe("partiesOf", () => {
  it("lists the game's parties with the characters of the account", () => {
    const { game } = partiesOf(
      account(
        [
          inGame(1, ["Furina", "Traveler"], "Mine"),
          inGame(2, ["HuTao", "SomeTrialCharacter"]),
          inGame(3, ["Bennett", "Furina", "SomeTrialCharacter"]),
        ],
        3,
      ),
      gear(),
    )
    // The second has one of the account's left.
    expect(game).toMatchObject([
      { id: "game:1", slot: 1, name: "Mine", members: ["Furina", "TravelerGeo"], current: false },
      { id: "game:3", slot: 3, members: ["Bennett", "Furina"], current: true },
    ])
  })

  it("has none of the game's where they were not read", () => {
    expect(partiesOf(account(), gear())).toEqual({ saved: [], game: [] })
  })

  it("leaves out one of the game's that is saved, whatever the order", () => {
    const read = account([inGame(1, ["Furina", "HuTao"]), inGame(2, ["Furina", "Bennett"])], 1)
    const { saved: own, game } = partiesOf(read, gear({ parties: [saved()] }))
    expect(own).toMatchObject([{ id: "a", current: true }])
    expect(game.map(({ slot }) => slot)).toEqual([2])
  })

  it("takes the player's main, else the first ranked, else the first member", () => {
    const mainOf = (party: Partial<Party>, tiers: string[][] = []) =>
      partiesOf(account(), gear({ parties: [saved(party)], tiers })).saved[0]?.main
    expect(mainOf({})).toBe("HuTao")
    expect(mainOf({}, [["Bennett"], ["Furina"], ["HuTao"]])).toBe("Furina")
    expect(mainOf({ main: "HuTao" }, [["Furina"]])).toBe("HuTao")
    // One outside the party does not take a turn of its element's.
    expect(mainOf({}, [["Bennett", "HuTao", "Furina"]])).toBe("HuTao")
  })

  it("keeps a member's choices when the Traveler is saved with another element", () => {
    const party = saved({
      members: ["TravelerAnemo", "Gone", "HuTao"],
      main: "TravelerAnemo",
      builds: { TravelerAnemo: ANY },
    })
    const [shown] = partiesOf(account(), gear({ parties: [party] })).saved
    expect(shown).toMatchObject({
      members: ["TravelerGeo", "HuTao"],
      main: "TravelerGeo",
      builds: { TravelerGeo: ANY },
    })
  })

  it("goes back to the usual build where the party's is gone", () => {
    const parties = [saved({ builds: { HuTao: "deleted", Furina: CURRENT } })]
    const [shown] = partiesOf(account(), gear({ parties })).saved
    expect(shown?.builds).toEqual({ Furina: CURRENT })
  })
})

describe("gearInParty", () => {
  it("gears the members as the party has it and leaves the rest", () => {
    const usual = gear({ picked: { HuTao: ANY, Furina: ANY, Bennett: ANY } })
    const first = buildsOf(usual, "HuTao")[0]?.id ?? ""
    const { picked } = gearInParty(usual, { builds: { HuTao: first, Furina: CURRENT } })
    expect(picked).toEqual({ Furina: CURRENT, Bennett: ANY })
    expect(usual.picked).toEqual({ HuTao: ANY, Furina: ANY, Bennett: ANY })
  })
})

describe("a party made from a recommended one", () => {
  const first = buildsOf(EMPTY_GEAR, "HuTao")[0]?.id ?? ""
  const teams = [
    {
      id: "t",
      name: {},
      slots: [
        { id: "main", picks: [{ character: "HuTao", build: first, erFloor: 110 }] },
        {
          id: "hydro",
          picks: [
            { character: "Furina", erFloor: 160, erFloorAt: [{ constellation: 4, erFloor: 0 }] },
            { character: "Bennett" },
          ],
        },
        // Any Traveler of the account's stands in it.
        { id: "flex", picks: [{ character: "TravelerDendro", erFloor: 150 }] },
      ],
    },
  ]
  const later = new Date(Date.parse(BUNDLED_PARTY_PRESETS.updatedAt) + 1000).toISOString()
  const made = (members: string[], slots: Record<string, string>, team = "t") =>
    saved({ members, from: { team, slots } })
  const shown = (party: Party, read = account()) => {
    setPartySource({ version: "next", updatedAt: later, teams })
    return partiesOf(read, gear({ parties: [party] })).saved[0]
  }

  afterEach(() => setPartySource(BUNDLED_PARTY_PRESETS))

  it("goes by what its slots ask of the members in them", () => {
    const party = made(["HuTao", "Furina", "TravelerAnemo"], {
      HuTao: "main",
      Furina: "hydro",
      TravelerAnemo: "flex",
    })
    // The Traveler is the one the account shows, in the slot it was saved in.
    expect(shown(party)).toMatchObject({
      from: { team: "t", slots: { HuTao: "main", Furina: "hydro", TravelerGeo: "flex" } },
      floors: { HuTao: 110, Furina: 160, TravelerGeo: 150 },
    })
  })

  it("goes by a slot's first Traveler for the account's, whatever the element", () => {
    const [team] = teams
    if (!team) throw new Error("no party")
    const flex = [
      { character: "TravelerDendro", erFloor: 150 },
      { character: "TravelerGeo", erFloor: 120 },
    ]
    const slots = team.slots.map(slot => (slot.id === "flex" ? { ...slot, picks: flex } : slot))
    setPartySource({ version: "own", updatedAt: later, teams: [{ ...team, slots }] })
    const party = made(["HuTao", "TravelerAnemo"], { TravelerAnemo: "flex" })
    expect(partiesOf(account(), gear({ parties: [party] })).saved[0]?.floors).toEqual({
      TravelerGeo: 150,
    })
  })

  it("takes a Traveler of another element than the pick's for one without constellations", () => {
    const [team] = teams
    if (!team) throw new Error("no party")
    const steps = [{ constellation: 2, erFloor: 120 }]
    const read = account()
    const characters = read.characters.map(each => ({ ...each, constellation: 6 }))
    const floorsWith = (character: string) => {
      const flex = [{ character, erFloor: 150, erFloorAt: steps }]
      const slots = team.slots.map(slot => (slot.id === "flex" ? { ...slot, picks: flex } : slot))
      setPartySource({ version: character, updatedAt: later, teams: [{ ...team, slots }] })
      const party = made(["HuTao", "TravelerGeo"], { TravelerGeo: "flex" })
      return partiesOf({ ...read, characters }, gear({ parties: [party] })).saved[0]?.floors
    }
    expect(floorsWith("TravelerDendro")).toEqual({ TravelerGeo: 150 })
    expect(floorsWith("TravelerGeo")).toEqual({ TravelerGeo: 120 })
  })

  it("keeps a member in a slot whose pick takes more constellations than it has", () => {
    const [team] = teams
    if (!team) throw new Error("no party")
    // As when the data came to ask for them after the party was saved.
    const hydro = [
      { character: "Furina" },
      { character: "Bennett", constellation: 6, erFloor: 200 },
    ]
    const slots = team.slots.map(slot => (slot.id === "hydro" ? { ...slot, picks: hydro } : slot))
    setPartySource({ version: "asks", updatedAt: later, teams: [{ ...team, slots }] })
    const party = made(["HuTao", "Bennett"], { HuTao: "main", Bennett: "hydro" })
    expect(partiesOf(account(), gear({ parties: [party] })).saved[0]).toMatchObject({
      members: ["HuTao", "Bennett"],
      from: { team: "t", slots: { HuTao: "main", Bennett: "hydro" } },
      floors: { HuTao: 110, Bennett: 200 },
    })
  })

  it("asks what the member's constellation needs", () => {
    const read = account()
    const characters = read.characters.map(each =>
      each.key === "Furina" ? { ...each, constellation: 4 } : each,
    )
    const party = made(["HuTao", "Furina"], { Furina: "hydro" })
    expect(shown(party, { ...read, characters })?.floors).toEqual({ Furina: 0 })
  })

  it("asks nothing of a member in no slot, in one it is no pick of, or one that asks nothing", () => {
    expect(shown(made(["HuTao", "Furina"], { HuTao: "main" }))?.floors).toEqual({ HuTao: 110 })
    expect(shown(made(["HuTao", "Furina"], { Furina: "main" }))?.floors).toEqual({})
    expect(shown(made(["HuTao", "Bennett"], { Bennett: "hydro" }))?.floors).toEqual({})
  })

  it("is as any party once the recommended one is gone, and keeps its slots for its return", () => {
    const gone = shown(made(["HuTao", "Furina"], { HuTao: "main" }, "other"))
    expect(gone).toMatchObject({ from: { team: "other", slots: { HuTao: "main" } }, floors: {} })
    expect(shown(saved())).not.toHaveProperty("floors")
  })

  it("gears its members by what it asks, in the copy for the party only", () => {
    const party = shown(made(["HuTao", "Furina"], { HuTao: "main", Furina: "hydro" }))
    if (!party) throw new Error("no party")
    const usual = gear()
    const own = gearInParty(usual, party)
    expect(own.floors).toBe(party.floors)
    // Whichever build the member is geared by: the slot asks, not the build.
    expect(buildsOf(own, "HuTao").length).toBeGreaterThan(1)
    expect(buildsOf(own, "HuTao").every(({ erFloor }) => erFloor === 110)).toBe(true)
    expect(buildsOf(own, "Furina").every(({ erFloor }) => erFloor === 160)).toBe(true)
    expect(usual).not.toHaveProperty("floors")
    expect(gearInParty(usual, { builds: {} })).not.toHaveProperty("floors")
  })
})
