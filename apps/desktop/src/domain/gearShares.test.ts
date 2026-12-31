// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { BY_WEIGHTS, type GearGoal, goalOf, type LimitStat, presetBuilds } from "./gear"
import { type Judge, judgeOf, readPieces, type Sum, statPlaces } from "./gearJudge"
import { changeShares, makeupOf, type Share, sharesOf } from "./gearShares"
import { type Artifact, SLOTS, type SlotKey, type Substat } from "./good"

const MAINS = {
  flower: "hp",
  plume: "atk",
  sands: "atk_",
  goblet: "pyro_dmg_",
  circlet: "critRate_",
}
const five = (
  setKey: (slot: SlotKey) => string,
  substats: Substat[],
  mains: Partial<Record<SlotKey, string>> = {},
): Artifact[] =>
  SLOTS.map(slotKey => ({
    setKey: setKey(slotKey),
    slotKey,
    level: 20,
    rarity: 5,
    mainStatKey: mains[slotKey] ?? MAINS[slotKey],
    location: "",
    lock: false,
    substats,
    unactivatedSubstats: [],
    astralMark: false,
    elixirCrafted: false,
  }))
const all = (setKey: string) => () => setKey
/** Five pieces of five sets. */
const none = (slot: SlotKey) => `NoSet${slot}`
const stats = (values: Record<string, number>): Substat[] =>
  Object.entries(values).map(([key, value]) => ({ key, value }))

const bearer = (key: string, worn: readonly Artifact[]) => {
  const talent = { auto: 9, skill: 9, burst: 9 }
  const character = { key, level: 90, ascension: 6, constellation: 0, talent }
  return { character, weapon: undefined, worn, expected: false }
}
function judgeFor(key: string, worn: readonly Artifact[], goal: GearGoal = {}): Judge {
  const judge = judgeOf(bearer(key, worn), goal)
  if (!judge) throw new Error(`no judge for ${key}`)
  return judge
}
const total = (shares: readonly Share[] | undefined) =>
  shares?.reduce((sum, { amount }) => sum + amount, 0) ?? Number.NaN
const of = (shares: readonly Share[] | undefined, key: Share["key"]) =>
  shares?.find(share => share.key === key)?.amount
/** Equal but for rounding in numbers this large. */
const same = (a: number, b: number) =>
  expect(Math.abs(a - b)).toBeLessThan(1e-6 * Math.max(1, Math.abs(b)))

const LOW = five(all("GladiatorsFinale"), stats({ critRate_: 3, atk_: 5, enerRech_: 5 }))
const HIGH = five(
  all("CrimsonWitchOfFlames"),
  stats({ critRate_: 5, critDMG_: 20, eleMas: 20, enerRech_: 5 }),
)

describe("the makeup of an entry's number", () => {
  it.each([
    ["Arlecchino", "damage"],
    ["HuTao", "damage"],
    ["Furina", "damage"],
    ["Bennett", "heal"],
    ["Zhongli", "shield"],
    ["KukiShinobu", "damage"],
  ])("adds up to what %s does", key => {
    const judge = judgeFor(key, LOW)
    const { now, next, change } = makeupOf(judge, LOW, HIGH)
    const [before, after] = [readPieces(judge, LOW).value, readPieces(judge, HIGH).value]
    expect(before).toBeGreaterThan(0)
    same(total(now), before)
    same(total(next), after)
    same(total(change), after - before)
  })

  it("averages what a stat adds over every order", () => {
    const pieces = five(none, stats({ eleMas: 20, critDMG_: 20 }))
    const at = (sum: Sum, stat: LimitStat) =>
      statPlaces(stat).reduce((amount, place) => amount + (sum[place] ?? 0), 0)
    const judge: Judge = {
      ...judgeFor("Furina", pieces),
      value: sum => at(sum, "eleMas") * at(sum, "critDMG_"),
    }
    const shares = sharesOf(judge, pieces)
    // 100 mastery by 50% or by 150%; 100% CRIT DMG by no mastery or by 100.
    expect(of(shares, "base")).toBe(0)
    same(of(shares, "eleMas") ?? 0, 10000)
    same(of(shares, "critDMG_") ?? 0, 5000)
    same(of(shares, "critRate_") ?? 0, 0)
    same(total(shares), 15000)
  })

  it("leaves out what the pieces do not have", () => {
    const pieces = five(none, stats({ critRate_: 3 }))
    const judge = judgeFor("HuTao", pieces)
    const keys = sharesOf(judge, pieces).map(({ key }) => key)
    expect(keys).not.toContain("eleMas")
    expect(keys).not.toContain("sets")
    expect(sharesOf(judge, LOW).map(({ key }) => key)).toContain("sets")
  })

  it("gives nothing to CRIT Rate past 100%", () => {
    const [full, past] = [20, 30].map(rate => five(none, stats({ critRate_: rate })))
    if (!full || !past) throw new Error("no pieces")
    const judge = judgeFor("HuTao", full)
    expect(readPieces(judge, full).critRate).toBeGreaterThan(100)
    const shares = sharesOf(judge, past)
    same(total(shares), readPieces(judge, past).value)
    same(of(shares, "critRate_") ?? 0, of(sharesOf(judge, full), "critRate_") ?? 0)
    same(of(changeShares(judge, full, past), "critRate_") ?? 0, 0)
  })

  it("gives nothing to CRIT for Kokomi, whose talents take her CRIT Rate away", () => {
    const pieces = five(none, stats({ critRate_: 5, critDMG_: 20, hp_: 5 }), {
      goblet: "hydro_dmg_",
      circlet: "heal_",
    })
    const { character } = bearer("SangonomiyaKokomi", pieces)
    const judge = presetBuilds(character.key)
      .map(build => judgeFor(character.key, pieces, goalOf(character, build)))
      .find(each => readPieces(each, pieces).kind === "damage")
    if (!judge) throw new Error("no damage build")
    const shares = sharesOf(judge, pieces)
    same(total(shares), readPieces(judge, pieces).value)
    same(of(shares, "critRate_") ?? 0, 0)
    same(of(shares, "critDMG_") ?? 0, 0)
    expect(of(shares, "elemental")).toBeGreaterThan(0)
  })

  it("tells the change by the stats that changed", () => {
    const more = five(all("GladiatorsFinale"), stats({ critRate_: 3, atk_: 5, critDMG_: 10 }))
    const change = changeShares(judgeFor("HuTao", LOW), LOW, more)
    expect(change.map(({ key }) => key)).toEqual(["critDMG_", "enerRech_"])
    expect(of(change, "critDMG_")).toBeGreaterThan(0)
  })

  it("has no change for the same pieces", () => {
    expect(Object.keys(makeupOf(judgeFor("HuTao", LOW), LOW, [...LOW].reverse()))).toEqual(["now"])
  })
})

describe("the makeup of points", () => {
  const weights = { atk: 75, cpct: 100, cdmg: 100, dmg: 100, recharge: 55 }
  it.each<[string, string, GearGoal]>([
    ["stat weights", "HuTao", {}],
    ["the build's own weights", "HuTao", { weights }],
    ["Energy Recharge past what is asked for", "RaidenShogun", { weights, erFloor: 110 }],
  ])("adds up with %s", (_, key, more) => {
    const goal = { entry: BY_WEIGHTS, ...more }
    const judge = judgeFor(key, LOW, goal)
    const { now, next, change } = makeupOf(judge, LOW, HIGH)
    const [before, after] = [readPieces(judge, LOW).value, readPieces(judge, HIGH).value]
    expect(before).toBeGreaterThan(0)
    same(total(now), before)
    same(total(next), after)
    same(total(change), after - before)
    expect(of(now, "base")).toBeUndefined()
    expect(of(now, "sets")).toBeUndefined()
  })

  it("tells the DMG Bonus of another element from the character's own", () => {
    const [pyro, anemo] = ["pyro_dmg_", "anemo_dmg_"].map(goblet => five(none, [], { goblet }))
    if (!pyro || !anemo) throw new Error("no pieces")
    const judge = judgeFor("Varka", pyro, { entry: BY_WEIGHTS, weights })
    const { now, next, change } = makeupOf(judge, pyro, anemo)
    same(total(now), readPieces(judge, pyro).value)
    expect(of(now, "otherElement")).toBeGreaterThan(0)
    expect(of(next, "elemental")).toBeGreaterThan(0)
    same(total(change), 0)
    expect(of(change, "otherElement")).toBeLessThan(0)
  })

  it("adds up with CRIT Rate past 100%", () => {
    const past = five(none, stats({ critRate_: 40 }))
    const judge = judgeFor("HuTao", past, { entry: BY_WEIGHTS })
    expect(readPieces(judge, past).critRate).toBeGreaterThan(100)
    same(total(sharesOf(judge, past)), readPieces(judge, past).value)
  })
})
