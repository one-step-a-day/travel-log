// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import names from "@/generated/zh/names.json"
import { ANY, BY_WEIGHTS, EMPTY_GEAR } from "./gear"
import { soloGear } from "./gearSoloSearch"
import type { Artifact, Character } from "./good"
import { QUESTS } from "./quests"
import { characterStats } from "./stats"
import { GAIN_QUESTS, travelerGains } from "./travelerGains"

const finished = (...quests: number[]) =>
  travelerGains({ collections: { quests: new Set(quests) } })
const traveler: Character = {
  key: "TravelerAnemo",
  level: 90,
  ascension: 6,
  constellation: 0,
  talent: { auto: 1, skill: 1, burst: 1 },
}

describe("travelerGains", () => {
  it("goes by quests that are in the game's data", () => {
    const known = new Set(QUESTS.flatMap(quest => quest.quests))
    expect(GAIN_QUESTS.filter(quest => !known.has(quest))).toEqual([])
  })

  it("gives nothing before the quests, or when they were not read", () => {
    const none = { base: {}, stats: {} }
    expect(finished()).toEqual(none)
    expect(travelerGains({ collections: undefined })).toEqual(none)
  })

  it("raises the base stats, which percentages go by", () => {
    const before = characterStats(traveler, undefined, [])
    const stats = characterStats(traveler, undefined, [], finished(3006, 15035))
    if (!before || !stats) throw new Error("no stats for the Traveler")
    expect(stats.atk.base - before.atk.base).toBeCloseTo(10)
    // The ascension stat is 24% ATK.
    expect(stats.atk.total - before.atk.total).toBeCloseTo(12.4)
    expect(stats.hp.base - before.hp.base).toBeCloseTo(50)
    expect(stats.eleMas).toBe(15)
  })

  it("adds what each element resonated with gives after Song of the Welkin Moon: Act VIII", () => {
    const passives = Object.entries(names.characters).filter(([key]) => key.startsWith("Traveler"))
    expect(passives.length).toBe(7)
    for (const [, character] of passives) {
      expect("questPassive" in character && character.questPassive.quest).toBe(6017)
    }
    // As the game's attribute page showed a player: 2185 HP and 137 DEF more, and the rest below but
    // for the ATK, which theirs had more of from elsewhere.
    const before = characterStats(traveler, undefined, [], finished(15035))
    const stats = characterStats(traveler, undefined, [], finished(15035, 6017))
    if (!before || !stats) throw new Error("no stats for the Traveler")
    expect([stats.hp.base, stats.def.base].map(Math.round)).toEqual([10925, 683])
    expect(Math.round(stats.hp.total - before.hp.total)).toBe(2185)
    expect(Math.round(stats.def.total - before.def.total)).toBe(137)
    expect(stats.atk.total - before.atk.total).toBeCloseTo(stats.atk.base * 0.2)
    expect(stats.critRate_ - before.critRate_).toBeCloseTo(10)
    expect(stats.critDMG_ - before.critDMG_).toBeCloseTo(20)
    expect(stats.enerRech_ - before.enerRech_).toBeCloseTo(20)
    expect(stats.eleMas - before.eleMas).toBeCloseTo(60)
  })

  it("counts towards the panel and the damage a build goes by", () => {
    const flower: Artifact = {
      setKey: "GladiatorsFinale",
      slotKey: "flower",
      level: 20,
      rarity: 5,
      mainStatKey: "hp",
      location: "Traveler",
      lock: false,
      substats: [],
      unactivatedSubstats: [],
      astralMark: false,
      elixirCrafted: false,
    }
    const nowWith = (...quests: number[]) => {
      const account = { characters: [traveler], weapons: [], artifacts: [flower] }
      const source = { ...account, travelerGains: finished(...quests) }
      const gear = { ...EMPTY_GEAR, picked: { TravelerAnemo: ANY } }
      return soloGear(source, gear, "TravelerAnemo", { lend: false, expected: false })?.member.now
    }
    const [before, now] = [nowWith(), nowWith(6017)]
    if (!before || !now) throw new Error("not geared")
    expect(now.kind).not.toBe(BY_WEIGHTS)
    expect(now.stats.enerRech_ - before.stats.enerRech_).toBeCloseTo(20)
    expect(now.stats.critRate_ - before.stats.critRate_).toBeCloseTo(10)
    expect((now.critRate ?? 0) - (before.critRate ?? 0)).toBeCloseTo(10)
    expect(now.autoCap).toBeCloseTo(before.autoCap ?? 0)
    expect(now.value).toBeGreaterThan(before.value)
  })
})
