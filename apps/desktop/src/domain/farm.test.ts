// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { claimedBosses, farmNeeds, WEEKLY_KEYS } from "@/domain/farm"
import { CHINA } from "@/domain/gameTime"
import type { Goal, MaterialTotal } from "@/domain/plan"
import { CHARACTER_EXP, type DomainDay } from "@/domain/planner"

const [A, B, C] = ["a", "b", "c"].map(id => ({ id }) as Goal) as [Goal, Goal, Goal]

const total = (key: string, short: number, ...goals: Goal[]): [string, MaterialTotal] => [
  key,
  { key, need: short + 2, have: 2, made: 0, converted: 0, spentElsewhere: 0, goals },
]

/** Open on Mondays and Thursdays, on Tuesdays and Fridays, on Wednesdays and Saturdays. */
const MONDAY = "TeachingsOfFreedom"
const TUESDAY = "TeachingsOfResistance"
const WEDNESDAY = "TeachingsOfBallad"
const TAIL = "TailOfBoreas"
const PLUME = "DvalinsPlume"
const PRISM = "LightningPrism"

/** Short of one of each, the goals' order the opposite of the order to spend in. */
const ALL = new Map([
  total("Mora", 1e6),
  total(PRISM, 3, A),
  total(WEDNESDAY, 9),
  total(TUESDAY, 9),
  total(MONDAY, 9),
  total(TAIL, 1),
])

type Options = Partial<Parameters<typeof farmNeeds>[2]>

type Cards = Parameters<typeof farmNeeds>[0]
/** The goals' cards, in order, each short of whatever total names it. */
const cardsOf = (totals: ReadonlyMap<string, MaterialTotal>): Cards =>
  [A, B, C].map(goal => ({
    goal,
    lines: [...totals.values()]
      .filter(each => each.goals.includes(goal))
      .map(({ key }) => ({ ...{ key, need: 1, have: 0, made: 0, bag: 0 }, used: new Map() })),
  }))

/** The day's needs on `weekday`, every domain open in the first week of a wish phase. */
function onDay(
  weekday: number,
  totals = ALL,
  options: Options = {},
  phase = false,
  cards = cardsOf(totals),
) {
  const day = (n: number): DomainDay => ({ weekday: n % 7, allOpen: phase ? 1 : undefined })
  return farmNeeds(cards, totals, {
    ...{ worldLevel: 9, convertWeekly: false, zone: CHINA, claimed: new Set<string>() },
    ...{ today: day(weekday), tomorrow: day(weekday + 1) },
    ...options,
  })
}
const ids = (weekday: number, totals = ALL, options: Options = {}, phase = false) =>
  onDay(weekday, totals, options, phase).needs.map(need => need.id)

describe("the order to spend resin in", () => {
  it("puts a weekday's domains before the weekly bosses, then the world bosses and blossoms", () => {
    const open = [MONDAY, TUESDAY, WEDNESDAY, MONDAY, TUESDAY]
    open.forEach((domain, weekday) => {
      expect(ids(weekday)).toEqual([domain, TAIL, PRISM, "Mora"])
      expect(onDay(weekday).afterWeekly).toBe(2)
    })
  })

  it("puts the weekly bosses first on Saturday, whose domains are open on Sunday too", () => {
    expect(ids(5)).toEqual([TAIL, WEDNESDAY, PRISM, "Mora"])
    expect(onDay(5).afterWeekly).toBe(1)
  })

  it("puts the weekly bosses first on Sunday, then the domains Monday closes", () => {
    expect(ids(6)).toEqual([TAIL, WEDNESDAY, TUESDAY, MONDAY, PRISM, "Mora"])
  })

  it("puts the weekly bosses before domains that stay open in a wish phase's first week", () => {
    expect(ids(0, ALL, {}, true)).toEqual([TAIL, WEDNESDAY, TUESDAY, MONDAY, PRISM, "Mora"])
  })

  it("puts alike ones by the first goal short of them, a goal's EXP and Mora after its boss", () => {
    const totals = new Map([
      ...[total(WEDNESDAY, 9, B), total(TUESDAY, 9, A), total("Mora", 1e6, A, B)],
      ...[total(CHARACTER_EXP, 9, B), total("EverflameSeed", 3, B), total(PRISM, 3, A)],
    ])
    expect(ids(6, totals)).toEqual([
      ...[TUESDAY, WEDNESDAY, PRISM, "Mora", "EverflameSeed", CHARACTER_EXP],
    ])
  })

  it("says where a weekly boss would come when the plan needs none", () => {
    const totals = new Map([...ALL].filter(([key]) => key !== TAIL))
    expect(ids(0, totals)).toEqual([MONDAY, PRISM, "Mora"])
    expect(onDay(0, totals).afterWeekly).toBe(1)
    expect(onDay(6, totals).afterWeekly).toBe(0)
  })
})

describe("what there is to farm", () => {
  it("joins a series' tiers and a boss's drops, and counts their claims", () => {
    const totals = new Map([
      total("TeachingsOfFreedom", 4, A),
      total("GuideToFreedom", 3, A, B), // 4 + 9 = 13 / 10.12
      total(TAIL, 1, B),
      total("RingOfBoreas", 2, C), // 2 × 3 / 2.4
      total(PLUME, 1, C),
    ])
    const needs = onDay(0, totals).needs
    expect(needs.map(need => [need.id, need.runs, need.goals.map(g => g.id).join("")])).toEqual([
      ["TeachingsOfFreedom", 2, "ab"],
      [TAIL, 3, "bc"],
      [PLUME, 2, "c"],
    ])
  })

  it("leaves out what is there already, what is not known yet and what costs no resin", () => {
    const totals = new Map([
      total(MONDAY, 0),
      total("?book:2", 4),
      total("Cecilia", 4),
      total("SlimeCondensate", 4),
    ])
    expect(ids(0, totals)).toEqual([])
  })

  it("leaves out the sources the planner's settings leave out", () => {
    const gem = new Map([...ALL, total("AgnidusAgateSliver", 3, B), total(CHARACTER_EXP, 1)])
    const without = (...skips: NonNullable<Options["skips"]>) => ids(0, gem, { skips })
    expect(without()).toEqual([MONDAY, TAIL, PRISM, "AgnidusAgateSliver", CHARACTER_EXP, "Mora"])
    expect(without("mora")).not.toContain("Mora")
    expect(without("exp")).not.toContain(CHARACTER_EXP)
    expect(without("domain")).not.toContain(MONDAY)
    expect(without("worldBoss")).toEqual([MONDAY, TAIL, CHARACTER_EXP, "Mora"])
  })

  it("lists a gem only for a goal no boss is farmed for", () => {
    const gems = (goal: Goal) =>
      ids(0, new Map([total(PRISM, 3, A), total("VajradaAmethystChunk", 3, goal)]))
    expect(gems(A)).toEqual([PRISM])
    expect(gems(B)).toEqual([PRISM, "VajradaAmethystSliver"])
  })

  it("does not count a goal with enough of its own", () => {
    const totals = new Map([total(PRISM, 3, A, B), total("VajradaAmethystChunk", 3, A, B)])
    const cards = cardsOf(totals).map(card =>
      card.goal === B ? { ...card, lines: card.lines.map(l => ({ ...l, have: l.need })) } : card,
    )
    const { needs } = onDay(0, totals, {}, false, cards)
    expect(needs.map(need => [need.id, need.goals])).toEqual([[PRISM, [A]]])
  })

  it("leaves out the weekly bosses claimed this week", () => {
    const totals = new Map([total("RingOfBoreas", 2), total(PLUME, 1)])
    expect(ids(0, totals, { claimed: new Set([TAIL]) })).toEqual([PLUME])
  })
})

describe("the weekly bosses claimed", () => {
  type Held = Partial<Record<string, number>>
  const counts = (held: Held) => WEEKLY_KEYS.map(key => held[key] ?? 0)

  it("finds a boss whose drops went up together", () => {
    const history: Held[] = [
      ...[{ [TAIL]: 1 }, { [TAIL]: 1, RingOfBoreas: 2 }, { RingOfBoreas: 2 }],
    ]
    expect([...claimedBosses(history.map(counts))]).toEqual([TAIL])
  })

  it("takes neither converting nor spending for a claim, nor one snapshot for two", () => {
    const history = [
      { [TAIL]: 3, [PLUME]: 5 },
      { [TAIL]: 1, RingOfBoreas: 2, [PLUME]: 4 },
    ]
    expect(claimedBosses(history.map(counts)).size).toBe(0)
    expect(claimedBosses([counts({ [TAIL]: 9 })]).size).toBe(0)
    expect(claimedBosses([]).size).toBe(0)
  })
})
