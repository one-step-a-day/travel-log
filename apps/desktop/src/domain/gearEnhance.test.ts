// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { ANY, EMPTY_GEAR } from "./gear"
import {
  enhanceRows,
  expNeeded,
  fodderExp,
  guidsOf,
  isAnyonesSeed,
  isAsked,
  lowPicked,
  lowWorn,
  settleOf,
  stockOf,
  tickedOf,
  toKeep,
} from "./gearEnhance"
import { goesOn, seedsOf } from "./gearSeedSearch"
import type { CharacterSeeds, Seed } from "./gearSeeds"
import { type Artifact, type Character, SLOTS, type SlotKey, type Substat } from "./good"

const MAINS = {
  flower: "hp",
  plume: "atk",
  sands: "atk_",
  goblet: "pyro_dmg_",
  circlet: "critRate_",
}
let nextGuid = 100
const piece = (slotKey: SlotKey, more: Partial<Artifact> = {}): Artifact => ({
  setKey: "CrimsonWitchOfFlames",
  slotKey,
  level: 20,
  rarity: 5,
  mainStatKey: MAINS[slotKey],
  location: "",
  lock: false,
  substats: [],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
  guid: String(nextGuid++),
  ...more,
})
const seed = (artifact: Artifact, chance: number, more: Partial<Seed> = {}): Seed => ({
  artifact,
  chance,
  ...(chance > 0 && { gain: { by: 1 } }),
  ...more,
})
const found = (five: Artifact[], seeds: Seed[]): CharacterSeeds => ({
  by: ANY,
  kind: "damage",
  five,
  slots: five.map(current => ({
    slot: current.slotKey,
    current,
    seeds: seeds.filter(({ artifact }) => artifact.slotKey === current.slotKey),
  })),
})

describe("enhanceRows", () => {
  const five = SLOTS.map(slot => piece(slot))
  it("lists each slot's piece suggested below its highest level, then those worth levelling", () => {
    const flower = piece("flower", { level: 8 })
    const likely = piece("flower", { level: 0 })
    const less = piece("flower", { level: 0 })
    const low = piece("flower", { level: 0 })
    const sands = piece("sands", { level: 0 })
    const rows = enhanceRows(
      found(
        [flower, ...five.slice(1)],
        [seed(less, 0.2), seed(likely, 0.5), seed(low, 0.01), seed(sands, 0.3)],
      ),
      0.05,
    )
    expect(rows.map(({ artifact }) => artifact)).toEqual([flower, likely, less, sands])
    expect(rows.map(({ first }) => first)).toEqual([false, true, false, true])
    expect(rows[0]?.seed).toBeUndefined()
  })
  it("leaves out pieces the game cannot be told of", () => {
    const unknown = piece("flower", { level: 0, guid: undefined })
    expect(enhanceRows(found(five, [seed(unknown, 0.5)]), 0.05)).toEqual([])
  })
  it("ticks the first of each slot until the player says otherwise", () => {
    const [a, b] = [piece("flower", { level: 0 }), piece("flower", { level: 0 })]
    const rows = enhanceRows(found(five, [seed(a, 0.5), seed(b, 0.4)]), 0.05)
    expect(tickedOf(rows, {}).map(({ artifact }) => artifact)).toEqual([a])
    const ticks = { [a.guid ?? ""]: false, [b.guid ?? ""]: true }
    expect(tickedOf(rows, ticks).map(({ artifact }) => artifact)).toEqual([b])
  })
})

it("never asks whether an elixir's piece goes on", () => {
  expect(isAsked(piece("flower"))).toBe(true)
  expect(isAsked(piece("flower", { elixirCrafted: true }))).toBe(false)
})

describe("what levelling takes and what there is", () => {
  it("takes a 5-star piece's whole EXP from level 0, less from further on", () => {
    expect(expNeeded([piece("flower", { level: 0 })])).toBe(270_475)
    expect(expNeeded([piece("flower", { level: 16 }), piece("plume")])).toBe(117_175)
  })
  it("gives a piece's own EXP and four fifths of what went into it", () => {
    expect(fodderExp({ rarity: 3, level: 0 })).toBe(1260)
    expect(fodderExp({ rarity: 4, level: 4 })).toBe(2520 + Math.floor(13_050 * 0.8))
  })
  it("counts the pieces below 5 stars neither locked nor worn, and the bottles", () => {
    const artifacts = [
      piece("flower", { rarity: 3, level: 0 }),
      piece("flower", { rarity: 4, level: 0 }),
      piece("flower", { rarity: 4, level: 0, lock: true }),
      piece("flower", { rarity: 4, level: 0, location: "HuTao" }),
      piece("flower", { level: 0 }),
    ]
    const materials = new Map([
      ["Mora", 500_000],
      ["SanctifyingUnction", 3],
      ["SanctifyingEssence", 2],
    ])
    expect(stockOf({ artifacts, materials })).toEqual({
      pieces: 2,
      exp: 1260 + 2520 + 3 * 2500 + 2 * 10_000,
      mora: 500_000,
    })
    expect(stockOf({ artifacts: [], materials: new Map() })).toEqual({
      pieces: 0,
      exp: 0,
      mora: undefined,
    })
  })
})

describe("what to keep", () => {
  const five = SLOTS.map(slot => piece(slot, { lock: true }))
  it("has the pieces kept, worth levelling for anyone and ticked, each once, locked or not", () => {
    const kept = piece("plume")
    const locked = piece("plume", { lock: true })
    const between = piece("flower", { level: 0 })
    const below = piece("flower", { level: 0 })
    const along = piece("flower", { level: 0 })
    const ticked = piece("sands", { level: 0 })
    const all = [
      found(five, [seed(between, 0.06), seed(below, 0.04)]),
      found(five, [seed(between, 0.3), seed(along, 0, { together: { by: 1 } })]),
    ]
    expect(toKeep([kept, locked, between], all, 0.05, [ticked, between])).toEqual([
      kept,
      locked,
      between,
      along,
      ticked,
    ])
    expect(isAnyonesSeed(between, all, 0.05)).toBe(true)
    expect(isAnyonesSeed(below, all, 0.05)).toBe(false)
    expect(isAnyonesSeed(along, all, 0.05)).toBe(true)
  })
  it("tells the pieces below 5 stars a build picks from those worn and not locked", () => {
    const worn = piece("flower", { rarity: 4, location: "HuTao" })
    const picked = piece("plume", { rarity: 4 })
    const pickedLocked = piece("plume", { rarity: 4, lock: true })
    const pickedWorn = piece("sands", { rarity: 4, location: "HuTao", lock: true })
    const artifacts = [
      worn,
      picked,
      pickedLocked,
      pickedWorn,
      piece("goblet", { rarity: 4 }),
      piece("circlet", { location: "HuTao" }),
      piece("circlet", { rarity: 4, guid: undefined }),
    ]
    const isPicked = (artifact: Artifact) => artifact !== worn && artifact.rarity < 5
    // Locked or not: the one not locked holds the start back, both are checked as it starts.
    expect(lowPicked(artifacts, isPicked).slice(0, 2)).toEqual([picked, pickedLocked])
    expect(lowPicked(artifacts, isPicked)).not.toContain(pickedWorn)
    expect(lowWorn(artifacts)).toEqual([worn])
    expect(guidsOf(artifacts)).toHaveLength(artifacts.length - 1)
  })
})

describe("the mark of a piece levelling stopped at", () => {
  const five = SLOTS.map(slot => piece(slot, { lock: true }))
  const stopped = piece("flower", { level: 8 })
  const at = { guid: stopped.guid ?? "", level: 8 }
  const all = [found(five, [seed(stopped, 0.08)])]

  it("waits for the account to have the piece as it was left", () => {
    const before = { ...stopped, level: 4 }
    expect(settleOf(at, [{ artifact: before, keep: false }], [], 0.05)).toBe("wait")
  })
  it("says nothing of a piece the account no longer has", () => {
    expect(settleOf(at, [{ artifact: piece("flower"), keep: false }], all, 0.05)).toBe("gone")
  })
  it("leaves a piece tidying keeps, or worth levelling for anyone by the job's chance", () => {
    expect(settleOf(at, [{ artifact: stopped, keep: true }], [], 0.05)).toBe("useful")
    expect(settleOf(at, [{ artifact: stopped, keep: false }], all, 0.05)).toBe("useful")
  })
  it("lets go of one of use to no one", () => {
    expect(settleOf(at, [{ artifact: stopped, keep: false }], [], 0.05)).toBe("dropped")
    // Under a higher chance than it has for anyone.
    expect(settleOf(at, [{ artifact: stopped, keep: false }], all, 0.1)).toBe("dropped")
  })
})

describe("goesOn", () => {
  const hero: Character = {
    key: "HuTao",
    level: 90,
    ascension: 6,
    constellation: 0,
    talent: { auto: 1, skill: 1, burst: 1 },
  }
  const crit = (rate: number, damage: number): Substat[] => [
    { key: "critRate_", value: rate },
    { key: "critDMG_", value: damage },
  ]
  const worn = SLOTS.map(slot => piece(slot, { location: "HuTao", substats: crit(7, 14) }))
  const gear = { ...EMPTY_GEAR, picked: { HuTao: ANY } }
  const account = (artifacts: Artifact[]) => ({ characters: [hero], weapons: [], artifacts })
  const rolls = (rate: number, damage: number) => [
    ...crit(rate, damage),
    { key: "hp_", value: 5.3 },
    { key: "eleMas", value: 21 },
  ]

  it("goes on with a piece likely to do more, and stops one that no longer can", () => {
    const good = piece("sands", { level: 4, substats: rolls(7.8, 15.6) })
    const spoilt = piece("sands", { level: 16, substats: rolls(2.7, 5.4) })
    const artifacts = [...worn, good, spoilt]
    expect(goesOn(account(artifacts), gear, "HuTao", good, 0.05)).toBe(true)
    expect(goesOn(account(artifacts), gear, "HuTao", spoilt, 0.05)).toBe(false)
  })
  it("goes on with the piece suggested itself", () => {
    const strong = piece("sands", { level: 16, substats: rolls(14, 28) })
    const artifacts = [...worn, strong]
    expect(seedsOf(account(artifacts), gear, "HuTao")?.five).toContain(strong)
    expect(goesOn(account(artifacts), gear, "HuTao", strong, 0.05)).toBe(true)
  })
  it("tries no other piece than the one asked about", () => {
    const asked = piece("sands", { level: 4, substats: rolls(3.5, 7) })
    const other = piece("sands", { level: 4, substats: rolls(3.5, 7) })
    const seeds = seedsOf(account([...worn, asked, other]), gear, "HuTao", asked)
    expect(seeds?.slots.flatMap(slot => slot.seeds).map(({ artifact }) => artifact)).toEqual([
      asked,
    ])
  })
  it("stops for a character without a score", () => {
    expect(goesOn(account(worn), gear, "Nobody", worn[0] as Artifact, 0.05)).toBe(false)
  })
})
