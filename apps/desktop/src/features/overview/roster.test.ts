// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { parseAccount } from "@/domain/account"
import { artifactRoster, characterRoster, weaponRoster } from "./roster"

/** Parses a made-up export with only the given parts. */
const account = (parts: Record<string, unknown>) =>
  parseAccount({ format: "GOOD", version: 3, ...parts })

const character = (key: string, level: number) => ({
  key,
  level,
  ascension: 6,
  constellation: 0,
  talent: { auto: 1, skill: 1, burst: 1 },
})
const weapon = (key: string, level: number, refinement = 1) => ({
  key,
  level,
  ascension: 6,
  refinement,
  location: "",
  lock: false,
})
const artifact = (slotKey: string, rarity: number, level: number, location = "") => ({
  setKey: "FakeSet",
  slotKey,
  rarity,
  level,
  mainStatKey: "hp",
  location,
  lock: false,
  substats: [],
})

const count = (kinds: readonly { kind: string; count: number }[], kind: string) =>
  kinds.find(k => k.kind === kind)?.count

describe("characterRoster", () => {
  const roster = characterRoster(
    account({
      characters: [
        character("Diluc", 90),
        character("Furina", 100),
        character("Amber", 89),
        character("Bennett", 80),
        character("Xiangling", 79),
        character("Nahida", 70),
        character("FakeNewcomer", 1),
      ],
    }),
  )

  it("counts everyone, and by rarity those the data knows", () => {
    expect(roster.total).toBe(7)
    expect(roster.stars).toEqual([
      { star: 5, count: 3 },
      { star: 4, count: 3 },
    ])
  })

  it("puts each level in one of four bands that add up to everyone", () => {
    expect(roster.tiers).toEqual([2, 2, 2, 1])
  })

  it("counts by element in the game's order", () => {
    expect(roster.kinds.map(k => k.kind).slice(0, 2)).toEqual(["pyro", "hydro"])
    expect(count(roster.kinds, "pyro")).toBe(4)
    expect(count(roster.kinds, "hydro")).toBe(1)
    expect(count(roster.kinds, "dendro")).toBe(1)
    expect(count(roster.kinds, "geo")).toBe(0)
  })

  it("has no friendship count when the export has none", () => {
    expect(roster.side).toBeUndefined()
    const known = account({
      characters: [character("Diluc", 90)],
      leyline: 1,
      gi_characters: { Diluc: { friendship: 10 }, Amber: { friendship: 4 } },
    })
    expect(characterRoster(known).side).toBe(1)
  })
})

describe("weaponRoster", () => {
  const roster = weaponRoster(
    account({
      weapons: [
        weapon("SkywardHarp", 90, 1),
        weapon("TheStringless", 90, 5),
        weapon("WolfsGravestone", 80, 5),
        weapon("DullBlade", 1),
      ],
    }),
  )

  it("counts by rarity, refinement rank 5, level and type", () => {
    expect(roster.total).toBe(4)
    expect(roster.stars).toEqual([
      { star: 5, count: 2 },
      { star: 4, count: 1 },
      { star: 3, count: 0 },
    ])
    expect(roster.side).toBe(2)
    expect(roster.tiers).toEqual([2, 1, 0, 1])
    expect(count(roster.kinds, "bow")).toBe(2)
    expect(count(roster.kinds, "claymore")).toBe(1)
    expect(count(roster.kinds, "sword")).toBe(1)
    expect(count(roster.kinds, "catalyst")).toBe(0)
  })
})

describe("artifactRoster", () => {
  it("counts by rarity, enhancement, slot and whether equipped", () => {
    const roster = artifactRoster(
      account({
        artifacts: [
          artifact("flower", 5, 20, "Diluc"),
          artifact("plume", 5, 19),
          artifact("sands", 5, 16),
          artifact("goblet", 4, 15, "Amber"),
          artifact("circlet", 4, 1),
          artifact("flower", 3, 0),
        ],
      }),
    )
    expect(roster.total).toBe(6)
    expect(roster.stars).toEqual([
      { star: 5, count: 3 },
      { star: 4, count: 2 },
      { star: 3, count: 1 },
    ])
    expect(roster.lowerLeftOut).toBe(false)
    expect(roster.side).toBe(2)
    expect(roster.tiers).toEqual([1, 2, 2, 1])
    expect(count(roster.kinds, "flower")).toBe(2)
    expect(count(roster.kinds, "circlet")).toBe(1)
  })

  it("takes an export without any 4-star or 3-star artifact as filtered", () => {
    const roster = artifactRoster(account({ artifacts: [artifact("flower", 5, 20)] }))
    expect(roster.stars).toEqual([{ star: 5, count: 1 }])
    expect(roster.lowerLeftOut).toBe(true)
  })

  it("does not call an empty bag filtered", () => {
    const roster = artifactRoster(account({ artifacts: [] }))
    expect(roster.total).toBe(0)
    expect(roster.lowerLeftOut).toBe(false)
    expect(roster.stars).toHaveLength(3)
  })
})
