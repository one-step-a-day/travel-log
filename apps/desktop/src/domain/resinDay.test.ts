// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { FarmKind, FarmNeed } from "@/domain/farm"
import { type ResinPrefs, type ResinRow, shareResin } from "@/domain/resinDay"

const need = (kind: FarmKind, runs: number, id: string = kind): FarmNeed => ({
  ...{ id, kind, runs, totals: [], goals: [] },
})

const PREFS: ResinPrefs = {
  ...{ condensed: true, allHalves: true, fullPrice: true, rest: "none", burst: "all" },
}

type Options = {
  resin?: number
  condensed?: number
  halves?: number
  prefs?: Partial<ResinPrefs>
  burst?: boolean
}

/** The day's rows, the weekly bosses (or where they would be) first. */
function share(
  needs: FarmNeed[],
  { resin = 180, condensed = 0, halves = 0, prefs = {}, burst = false }: Options = {},
) {
  const afterWeekly = needs.filter(each => each.kind === "weeklyBoss").length
  return shareResin(
    { needs, afterWeekly },
    ...[
      { purse: { resin, condensed }, halves, weekHalves: 3, burst, prefs: { ...PREFS, ...prefs } },
    ],
  )
}

/** "id: claims, condensed + resin" for each row, with the claims in all when there are more. */
const lines = (rows: readonly ResinRow[]) =>
  rows.map(
    ({ id, claims, condensed, resin, total }) =>
      `${id}: ${claims}, ${condensed} + ${resin}${total ? ` of ${total}` : ""}`,
  )

describe("claims at domains and blossoms", () => {
  const book = (runs: number, options: Options) => lines(share([need("book", runs)], options).today)

  it("takes a Condensed Resin for each three shares, and Original Resin for the rest", () => {
    expect(book(3, { condensed: 5 })).toEqual(["book: 1, 1 + 0"])
    expect(book(4, { condensed: 5 })).toEqual(["book: 2, 1 + 20"])
    expect(book(5, { condensed: 5 })).toEqual(["book: 2, 1 + 40"])
    expect(book(2, { condensed: 5 })).toEqual(["book: 1, 0 + 40"])
  })

  it("goes on with Original Resin once there is no Condensed Resin left", () => {
    expect(book(8, { condensed: 1 })).toEqual(["book: 4, 1 + 100"])
    expect(book(5, { condensed: 0 })).toEqual(["book: 3, 0 + 100"])
  })

  it("takes one more Condensed Resin when there is too little Original Resin", () => {
    expect(book(5, { condensed: 2, resin: 35 })).toEqual(["book: 2, 2 + 0"])
    expect(book(1, { condensed: 1, resin: 0 })).toEqual(["book: 1, 1 + 0"])
    expect(book(5, { condensed: 1, resin: 35 })).toEqual(["book: 2, 1 + 20 of 3"])
  })

  it("leaves Condensed Resin alone when it is not to be counted", () => {
    const day = share([need("book", 3)], { condensed: 5, prefs: { condensed: false } })
    expect(lines(day.today)).toEqual(["book: 2, 0 + 60"])
    expect(day.left).toEqual({ resin: 120, condensed: 0 })
  })

  it("says how many claims there are in all when today does not cover them", () => {
    expect(book(12, { resin: 50 })).toEqual(["book: 1, 0 + 40 of 6"])
  })
})

describe("the day's resin", () => {
  it("skips what it does not reach and goes on with the next", () => {
    const day = share([need("worldBoss", 2), need("exp", 1), need("mora", 6)], { resin: 30 })
    expect(lines(day.today)).toEqual(["exp: 1, 0 + 20"])
    expect(lines(day.later)).toEqual(["worldBoss: 2, 0 + 80", "mora: 3, 0 + 120"])
    expect(day.left).toEqual({ resin: 10, condensed: 0 })
  })

  it("keeps Condensed Resin out of the bosses", () => {
    const day = share([need("weeklyBoss", 1), need("worldBoss", 1)], { resin: 0, condensed: 5 })
    expect(day.today).toEqual([])
    expect(lines(day.later)).toEqual(["weeklyBoss: 1, 0 + 60", "worldBoss: 1, 0 + 40"])
  })

  it("matches the example of the design", () => {
    const needs = [
      ...[need("weeklyBoss", 1, "knight"), need("weeklyBoss", 1, "boreas")],
      ...[need("book", 5, "conflict"), need("book", 3, "ballad"), need("weapon", 3)],
    ]
    const day = share([...needs, need("mora", 3), need("worldBoss", 3)], {
      ...{ resin: 155, condensed: 3, halves: 1 },
    })
    expect(lines(day.today)).toEqual([
      "knight: 1, 0 + 30",
      "boreas: 1, 0 + 60",
      "conflict: 2, 1 + 40",
      "ballad: 1, 1 + 0",
      "weapon: 1, 1 + 0",
      "mora: 1, 0 + 20 of 2",
    ])
    expect(lines(day.later)).toEqual(["worldBoss: 3, 0 + 120"])
    expect(day.left).toEqual({ resin: 5, condensed: 0 })
  })

  it("lists everything whole, and shares nothing, when the resin was not read", () => {
    const day = shareResin(
      { needs: [need("weeklyBoss", 2), need("book", 5)], afterWeekly: 1 },
      { halves: undefined, weekHalves: 3, burst: false, prefs: PREFS },
    )
    expect(day.today).toEqual([])
    expect(lines(day.later)).toEqual(["weeklyBoss: 1, 0 + 30", "book: 3, 0 + 100"])
    expect(day.left).toBeUndefined()
  })
})

describe("the weekly bosses' half-price claims", () => {
  const two = [need("weeklyBoss", 1, "a"), need("weeklyBoss", 3, "b")]

  it("go to the plan's bosses first, then to any other", () => {
    expect(lines(share(two, { halves: 0 }).today)).toEqual(["a: 1, 0 + 60", "b: 1, 0 + 60 of 3"])
    expect(lines(share(two, { halves: 1 }).today)).toEqual(["a: 1, 0 + 30", "b: 1, 0 + 60 of 3"])
    expect(lines(share(two, { halves: 2 }).today)).toEqual(["a: 1, 0 + 30", "b: 1, 0 + 30 of 3"])
    expect(lines(share(two, { halves: 3 }).today)).toEqual([
      ...["a: 1, 0 + 30", "b: 1, 0 + 30 of 3", "anyBoss: 1, 0 + 30"],
    ])
  })

  it("are used up without any in the plan, before what comes after the weekly bosses", () => {
    const day = share([need("book", 9)], { halves: 3, resin: 100 })
    expect(lines(day.today)).toEqual(["anyBoss: 3, 0 + 90"])
    expect(lines(share([], { halves: 3, resin: 70 }).today)).toEqual(["anyBoss: 2, 0 + 60 of 3"])
    expect(lines(share([], { halves: 2, resin: 10 }).later)).toEqual(["anyBoss: 2, 0 + 60"])
  })

  it("are left when only the plan's bosses are to be fought", () => {
    const day = share(two, { halves: 3, prefs: { allHalves: false } })
    expect(lines(day.today)).toEqual(["a: 1, 0 + 30", "b: 1, 0 + 30 of 3"])
  })

  it("are the last ones fought when full price is not wanted", () => {
    const day = share(two, { halves: 1, prefs: { fullPrice: false } })
    expect(lines(day.today)).toEqual(["a: 1, 0 + 30"])
    expect(day.later).toEqual([])
  })
})

describe("what is left over", () => {
  it("goes where the player says once the plan has its own", () => {
    const day = share([need("weeklyBoss", 3), need("exp", 1)], {
      ...{ condensed: 1, prefs: { rest: "artifacts" } },
    })
    expect(lines(day.today)).toEqual([
      ...["weeklyBoss: 1, 0 + 60 of 3", "exp: 1, 0 + 20", "rest: 4, 1 + 100"],
    ])
    expect(day.today.at(-1)).toMatchObject({ kind: "artifacts", rest: true })
  })

  it("goes there too when the half-price weekly bosses are out of its reach", () => {
    const day = share([], { resin: 25, condensed: 5, halves: 3, prefs: { rest: "artifacts" } })
    expect(lines(day.today)).toEqual(["rest: 6, 5 + 20"])
    expect(lines(day.later)).toEqual(["anyBoss: 3, 0 + 90"])
  })

  it("stays while the plan is short of anything today", () => {
    const rest = { rest: "mora" } as const
    expect(share([need("worldBoss", 5)], { prefs: rest }).today).toHaveLength(1)
    expect(share([need("book", 40)], { resin: 30, prefs: rest }).today).toHaveLength(1)
  })
})

describe("the Stygian Onslaught burst", () => {
  it("takes all the resin, and the rest waits", () => {
    const day = share([need("weeklyBoss", 1), need("book", 2)], {
      ...{ burst: true, condensed: 2, halves: 3, resin: 155 },
    })
    expect(lines(day.today)).toEqual(["burst: 6, 2 + 140"])
    expect(lines(day.later)).toEqual(["weeklyBoss: 1, 0 + 30", "book: 1, 0 + 40"])
  })

  it("sets 120 Original Resin aside for the prestige, before the rest", () => {
    const options = { burst: true, prefs: { burst: "prestige" } } as const
    const day = share([need("book", 6)], { ...options, condensed: 1, resin: 155 })
    expect(lines(day.today)).toEqual(["prestige: 3, 0 + 120", "book: 2, 1 + 20 of 3"])
    expect(lines(share([], { ...options, resin: 10 }).later)).toEqual(["prestige: 3, 0 + 120"])
  })
})
