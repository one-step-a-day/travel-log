// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Account, Tasks } from "./account"
import { CHINA } from "./gameTime"
import { stygianSeasons, theaterSeasonAt } from "./overviewData"
import { type StandingTask, standing } from "./standingTasks"

const HOUR = 3_600_000

/** A moment given in China time (UTC+8). */
const cst = (month: number, day: number, hour: number, minute = 0) =>
  Date.UTC(2026, month - 1, day, hour - 8, minute)

/** An account with only the given parts. Every value is made up. */
const account = (parts: Partial<Account> = {}): Account => ({
  characters: [],
  weapons: [],
  artifacts: [],
  materials: new Map(),
  characterInfo: new Map(),
  ...parts,
})
const withTasks = (tasks: Tasks, parts: Partial<Account> = {}) => account({ tasks, ...parts })

/** Friday 2026-11-20, 12:00. */
const NOW = cst(11, 20, 12)

function judge(task: StandingTask, source: Account, now = NOW, takenAt = now) {
  const row = standing(task, source, takenAt, now)
  if (!row) throw new Error(`no row for ${task}`)
  return row
}
/** Without a row there is nothing to do, or nothing to tell of it. */
const hasRow = (task: StandingTask, source: Account, now = NOW) =>
  standing(task, source, now, now) !== undefined

describe("the to-do card's standing tasks", () => {
  it("leaves the battle pass and reputation to the player, with the weekly reset", () => {
    for (const task of ["battlePass", "reputation"] as const) {
      expect(judge(task, account())).toMatchObject({
        auto: "manual",
        endsAt: cst(11, 23, 4),
      })
    }
  })

  it("counts the shop done once every Fate with a limit is bought out this month", () => {
    const bargains = (at: number, bought: number) => ({
      at,
      fates: [
        { item: "FakeFate", currency: "FakeDust", bought, limit: 5 },
        { item: "FakeFate", currency: "FakeGlitter", bought: 0 },
      ],
    })
    const full = judge("shop", withTasks({ bargains: bargains(cst(11, 2, 12), 5) }))
    expect(full).toMatchObject({ auto: "done", endsAt: cst(12, 1, 4) })
    expect(full.detail).toEqual({
      task: "shop",
      fates: [{ item: "FakeFate", bought: 5, limit: 5 }],
    })
    const partly = judge("shop", withTasks({ bargains: bargains(cst(11, 2, 12), 3) }))
    expect(partly.auto).toBe("notDone")
    // Counts from last month do not carry over, however recent the snapshot.
    const old = judge("shop", withTasks({ bargains: bargains(cst(10, 30, 12), 5) }))
    expect(old.auto).toBe("notDone")
    expect(old.detail).toMatchObject({ fates: [{ bought: 0 }] })
    const unlimited = withTasks({ bargains: { at: cst(11, 2, 12), fates: [] } })
    expect(judge("shop", unlimited).auto).toBe("notRead")
  })

  it("counts the rank rewards left to claim up to the player's rank", () => {
    const ranks = (to: number) => Array.from({ length: to - 1 }, (_, i) => i + 2)
    const all = withTasks({ arRewards: ranks(45) }, { player: { ar: 45 } })
    expect(judge("arRewards", all)).toMatchObject({ auto: "done" })
    const some = withTasks({ arRewards: [2, 3, 5] }, { player: { ar: 6 } })
    expect(judge("arRewards", some).detail).toEqual({ task: "arRewards", claimable: 2 })
    const capped = withTasks({ arRewards: ranks(60) }, { player: { ar: 65 } })
    expect(judge("arRewards", capped).auto).toBe("done")
    expect(judge("arRewards", withTasks({ arRewards: [] })).auto).toBe("notRead")
  })

  it("follows the day's commissions till the reward is claimed, starting over at the reset", () => {
    const day = (finished: number, claimed: boolean) =>
      withTasks({ commissions: { finished, total: 4, claimed } })
    expect(judge("commissions", day(3, false))).toMatchObject({
      auto: "notDone",
      endsAt: cst(11, 21, 4),
    })
    expect(judge("commissions", day(4, false)).auto).toBe("notDone")
    expect(judge("commissions", day(4, true)).auto).toBe("done")
    const next = judge("commissions", day(4, true), cst(11, 21, 5), NOW)
    expect(next).toMatchObject({ auto: "notDone", detail: { finished: 0, claimed: false } })
    expect(judge("commissions", account()).auto).toBe("notRead")
  })

  it("has the Welkin Moon to claim once a day while it lasts", () => {
    const moon = withTasks({ welkin: { days: 5 } })
    expect(judge("welkin", moon)).toMatchObject({ auto: "done", detail: { days: 5 } })
    expect(judge("welkin", moon, cst(11, 21, 5), NOW)).toMatchObject({
      auto: "notDone",
      detail: { days: 4, claimed: false },
      endsAt: cst(11, 22, 4),
    })
    expect(hasRow("welkin", withTasks({ welkin: { days: 0 } }))).toBe(false)
    expect(judge("welkin", account()).auto).toBe("notRead")
  })

  it("has expeditions to do once anyone is back, or nobody is out", () => {
    const out = (...hours: number[]) =>
      withTasks({ expeditions: hours.map(h => ({ character: "Fake", doneAt: NOW + h * HOUR })) })
    expect(judge("expeditions", out(3, 1))).toMatchObject({ auto: "waiting", dueAt: NOW + HOUR })
    const some = judge("expeditions", out(2, -1))
    expect(some).toMatchObject({ auto: "notDone", dueAt: NOW + 2 * HOUR })
    expect(some.detail).toMatchObject({ out: [{ done: true }, { done: false }] })
    expect(judge("expeditions", out(-1)).dueAt).toBeUndefined()
    expect(judge("expeditions", out()).auto).toBe("notDone")
    expect(hasRow("expeditions", account())).toBe(false)
  })

  it("waits for the transformer and for full realm currency", () => {
    const readyAt = NOW + HOUR
    const cooling = withTasks({ transformer: { usedAt: NOW, readyAt } })
    expect(judge("transformer", cooling)).toMatchObject({ auto: "waiting", dueAt: readyAt })
    expect(judge("transformer", cooling, readyAt)).toMatchObject({ auto: "notDone" })
    expect(judge("transformer", cooling, readyAt).dueAt).toBeUndefined()
    const realm = (value: number) => withTasks({ realm: { value, limit: 2400 } })
    expect(judge("realm", realm(100)).auto).toBe("waiting")
    expect(judge("realm", realm(2400)).auto).toBe("notDone")
    // Full by now, counted on from a snapshot when it was not.
    const filling = withTasks({ realm: { value: 2380, limit: 2400, comfort: 20_000 } })
    expect(judge("realm", filling)).toMatchObject({ auto: "waiting", dueAt: NOW + HOUR })
    const full = judge("realm", filling, NOW + 5 * HOUR, NOW)
    expect([full.auto, full.dueAt]).toEqual(["notDone", undefined])
    expect(hasRow("realm", account())).toBe(false)
    expect(hasRow("transformer", account())).toBe(false)
  })

  it("counts the Abyss done with every star of the period running", () => {
    const period = (month: number, stars: number) =>
      withTasks({
        abyss: { start: cst(month, 16, 4), end: cst(month + 1, 16, 4) - 1000, stars, maxStars: 36 },
      })
    expect(judge("abyss", period(11, 36))).toMatchObject({
      auto: "done",
      start: cst(11, 16, 4),
      endsAt: cst(12, 16, 4),
    })
    expect(judge("abyss", period(11, 35)).auto).toBe("notDone")
    // Last period's stars are not this one's.
    expect(judge("abyss", period(10, 36))).toMatchObject({ auto: "notDone", detail: { stars: 0 } })
    expect(judge("abyss", account())).toMatchObject({ auto: "notRead", endsAt: cst(12, 16, 4) })
  })

  it("counts the Theater done with every star of the season running", () => {
    const season = theaterSeasonAt(NOW, CHINA)
    if (!season) throw new Error("no season")
    const record = (id: number, stars: number) =>
      account({ endgame: { theater: { season: id, acts: 10, stars, maxStars: 10 } } })
    expect(judge("theater", record(season.season, 10))).toMatchObject({
      auto: "done",
      endsAt: season.end,
    })
    expect(judge("theater", record(season.season, 9)).auto).toBe("notDone")
    // A run whose Stellas were not read is not done, and its detail has no count of them.
    const untold = account({ endgame: { theater: { season: season.season, acts: 3 } } })
    expect(judge("theater", untold)).toMatchObject({ auto: "notDone", detail: { acts: 3 } })
    expect(judge("theater", untold).detail).not.toHaveProperty("stars", 0)
    expect(judge("theater", record(season.season - 1, 10))).toMatchObject({
      auto: "notDone",
      detail: { acts: 0 },
    })
    expect(judge("theater", account())).toMatchObject({ auto: "notRead", endsAt: season.end })
  })

  it("counts Stygian Onslaught done from difficulty 5, and has no row between two seasons", () => {
    const seasons = stygianSeasons(CHINA)
    const season = seasons.find(s => s.begin <= NOW && NOW < s.end)
    if (!season) throw new Error("no season")
    const record = (difficulty: number, done = true) =>
      account({
        endgame: {
          stygian: [
            {
              season: season.season,
              difficulty,
              at: season.begin + HOUR,
              coop: false,
              fights: [{ time: 60, done, team: [] }],
            },
          ],
        },
      })
    expect(judge("stygian", record(5))).toMatchObject({ auto: "done", endsAt: season.end })
    expect(judge("stygian", record(4)).auto).toBe("notDone")
    expect(judge("stygian", record(5, false)).auto).toBe("notDone")
    expect(judge("stygian", account({ endgame: { stygian: [] } }))).toMatchObject({
      auto: "notDone",
      detail: { best: undefined },
    })
    expect(judge("stygian", account()).auto).toBe("notRead")
    const between = seasons.find((s, i) => (seasons[i + 1]?.begin ?? 0) > s.end + HOUR)
    if (!between) throw new Error("no season with time before the next")
    expect(hasRow("stygian", record(5), between.end + HOUR)).toBe(false)
  })
})
