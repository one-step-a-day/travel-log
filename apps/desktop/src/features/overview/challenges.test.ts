// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { StygianRecord, Theater } from "@/domain/account"
import {
  allStars,
  currentStygian,
  fightTime,
  STYGIAN_MEDALS,
  stygianMedal,
  stygianSummary,
  theaterActs,
  theaterArcana,
} from "@/domain/challenges"
import { STYGIAN_SEASONS } from "@/domain/overviewData"
import { text } from "@/i18n"
import { timeLeft, timeToOpen } from "./challenges"

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** A moment of 2026 given in China time (UTC+8). */
const cst = (month: number, day: number, hour: number, minute = 0, second = 0) =>
  Date.UTC(2026, month - 1, day, hour - 8, minute, second)

describe("time left", () => {
  const now = 1_000 * DAY

  it("counts whole days, then hours under a day", () => {
    expect(timeLeft(now + 3 * DAY + 5 * HOUR, now)).toBe(text.challenges.daysLeft(3))
    expect(timeLeft(now + DAY, now)).toBe(text.challenges.daysLeft(1))
    expect(timeLeft(now + DAY - 1, now)).toBe(text.challenges.hoursLeft(23))
    expect(timeLeft(now + 10 * 60_000, now)).toBe(text.challenges.hoursLeft(1))
  })

  it("says when the period is over or its end is unknown", () => {
    expect(timeLeft(now, now)).toBe(text.challenges.ended)
    expect(timeLeft(undefined, now)).toBe(text.challenges.unknownEnd)
  })

  it("counts whole days until a period opens, then hours under a day", () => {
    expect(timeToOpen(now + 6 * DAY + HOUR, now)).toBe(text.challenges.opensInDays(6))
    expect(timeToOpen(now + DAY, now)).toBe(text.challenges.opensInDays(1))
    expect(timeToOpen(now + DAY - 1, now)).toBe(text.challenges.opensInHours(23))
    expect(timeToOpen(now + 10 * 60_000, now)).toBe(text.challenges.opensInHours(1))
  })
})

describe("theater acts", () => {
  const record = (fields: Partial<Theater>): Theater => ({
    season: 1,
    acts: 6,
    stars: 5,
    maxStars: 8,
    starredActs: [1, 2, 3, 5, 6],
    ...fields,
  })

  it("marks each act starred, passed without a star, or not reached", () => {
    expect(theaterActs(record({}))).toEqual([
      "starred",
      "starred",
      "starred",
      "passed",
      "starred",
      "starred",
      "ahead",
      "ahead",
    ])
  })

  it("leaves out Lunar Mode's Arcana Challenges", () => {
    const lunar = record({ acts: 10, stars: 12, maxStars: 12, starredActs: [1, 2, 3, 4, 5] })
    const acts = theaterActs(lunar)
    expect(acts).toHaveLength(10)
    expect(acts?.filter(act => act === "passed")).toHaveLength(5)
  })

  it("counts Lunar Mode's Arcana Challenges won as the stars beyond the starred acts", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const lunar = (stars: number, starredActs: number[] | null = all) =>
      theaterArcana(
        record({ acts: 10, stars, maxStars: 12, starredActs: starredActs ?? undefined }),
      )
    expect(lunar(12)).toEqual([true, true])
    // Which of the two is not told: the won one comes first.
    expect(lunar(11)).toEqual([true, false])
    expect(lunar(10)).toEqual([false, false])
    expect(lunar(9, all.slice(1))).toEqual([false, false])
    // The other difficulties have none, and neither has a run whose starred acts are unknown.
    expect(theaterArcana(record({ acts: 10, stars: 10, maxStars: 10, starredActs: all }))).toEqual(
      [],
    )
    expect(lunar(11, null)).toEqual([])
  })

  it("keeps the Arcana Challenges in their own order where the record tells each", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const told = (...won: boolean[]) =>
      theaterArcana(
        record({
          acts: 10,
          stars: 10 + won.filter(Boolean).length,
          maxStars: 12,
          starredActs: all,
          challenges: won.map(won => ({ won, team: [] })),
        }),
      )
    expect(told(false, true)).toEqual([false, true])
    expect(told(true, false)).toEqual([true, false])
    // One challenge played: the other has no star.
    expect(told(true)).toEqual([true, false])
    expect(told(false)).toEqual([false, false])
  })

  it("has none when the starred acts or the act count are unknown", () => {
    expect(theaterActs(record({ starredActs: undefined }))).toBeUndefined()
    expect(theaterActs(record({ maxStars: 0 }))).toBeUndefined()
    expect(theaterActs(record({ maxStars: undefined }))).toBeUndefined()
    expect(theaterArcana(record({ stars: undefined, maxStars: 12 }))).toEqual([])
  })
})

describe("all stars", () => {
  it("is done at the period's full stars, not before and not without a known total", () => {
    expect(allStars(36, 36)).toBe(true)
    expect(allStars(12, 12)).toBe(true)
    expect(allStars(35, 36)).toBe(false)
    expect(allStars(0, 0)).toBe(false)
    // Stars that were not read are not none, and not all either.
    expect(allStars(undefined, 10)).toBe(false)
    expect(allStars(10, undefined)).toBe(false)
  })
})

describe("stygian onslaught", () => {
  const seasons = [
    { season: 1, name: "A", begin: 0, end: 8 * DAY, next: 10 * DAY, enemies: [] },
    { season: 2, name: "B", begin: 10 * DAY, end: 18 * DAY, next: 20 * DAY, enemies: [] },
    { season: 3, name: "C", begin: 20 * DAY, end: 28 * DAY, next: 30 * DAY, enemies: [] },
  ]
  const record = (season: number, at: number, difficulty = 4): StygianRecord => ({
    season,
    difficulty,
    at,
    coop: false,
    fights: [],
  })

  it("ends the table's seasons 8 days and 6 hours before the next one opens", () => {
    const dates = (season: number) => STYGIAN_SEASONS.find(s => s.season === season)
    expect(dates(5269011)).toMatchObject({
      begin: cst(8, 19, 10),
      end: cst(9, 22, 3, 59, 59),
      next: cst(9, 30, 10),
    })
    expect(dates(5269012)?.end).toBe(cst(11, 3, 3, 59, 59))
    expect(dates(5269013)?.end).toBe(cst(12, 15, 3, 59, 59))
    expect(dates(5269013)?.next).toBe(cst(12, 23, 10))
  })

  it("has the season after a closed one, then runs it to its end", () => {
    const now = cst(12, 17, 12)
    const closed = currentStygian([], STYGIAN_SEASONS, now)
    expect(closed.opens).toBe(cst(12, 23, 10))
    expect(closed.season?.season).toBe(5269014)
    expect(closed.season?.enemies).toHaveLength(3)
    const open = currentStygian([], STYGIAN_SEASONS, cst(12, 23, 10))
    expect(open.opens).toBeUndefined()
    expect(open.begin).toBe(cst(12, 23, 10))
    expect(open.end).toBe(cst(12 + 1, 26, 3, 59, 59))
  })

  it("runs the season now falls in, from the moment it opens", () => {
    const second = {
      id: 2,
      begin: 10 * DAY,
      end: 18 * DAY,
      season: seasons[1],
      record: undefined,
      cleared: false,
    }
    expect(currentStygian([], seasons, 12 * DAY)).toEqual(second)
    expect(currentStygian([], seasons, 10 * DAY)).toEqual(second)
    expect(currentStygian([], seasons, 18 * DAY - 1)).toEqual(second)
  })

  it("has none between a season's end and the next opening, only when that is", () => {
    const records = [record(2, 17 * DAY, 6)]
    const closed = { opens: 20 * DAY, season: seasons[2], cleared: false }
    expect(currentStygian(records, seasons, 18 * DAY)).toEqual(closed)
    expect(currentStygian(records, seasons, 20 * DAY - 1)).toEqual(closed)
    expect(currentStygian(records, seasons, 20 * DAY).opens).toBeUndefined()
    // After the table's last season, only when the next one opens is known.
    expect(currentStygian([], seasons, 29 * DAY)).toEqual({
      opens: 30 * DAY,
      season: undefined,
      cleared: false,
    })
  })

  it("is closed once the event of an older snapshot is over", () => {
    const event = { id: 5269, start: 10 * DAY, end: 18 * DAY }
    expect(currentStygian([], seasons, 17 * DAY, [event]).end).toBe(18 * DAY)
    expect(currentStygian([], seasons, 19 * DAY, [event]).opens).toBe(20 * DAY)
  })

  it("ends the season when the game's event does, whatever the table says", () => {
    const event = { id: 5269, start: 10 * DAY, end: 19 * DAY }
    const running = currentStygian([], seasons, 18.5 * DAY, [event])
    expect(running).toMatchObject({ begin: 10 * DAY, end: 19 * DAY })
    expect(running.opens).toBeUndefined()
    expect(currentStygian([], seasons, 12 * DAY, [{ ...event, id: 1 }]).end).toBe(18 * DAY)
  })

  it("past the table, runs with the game's event", () => {
    const event = { id: 5269, start: 31 * DAY, end: 40 * DAY }
    const records = [record(4, 32 * DAY)]
    expect(currentStygian(records, seasons, 33 * DAY, [event])).toEqual({
      id: 4,
      begin: 31 * DAY,
      end: 40 * DAY,
      record: records[0],
      cleared: false,
    })
  })

  it("uses the records of the running season only", () => {
    const records = [record(2, 13 * DAY, 4), record(2, 15 * DAY, 5), record(1, 16 * DAY, 6)]
    expect(currentStygian(records, seasons, 17 * DAY).record).toBe(records[1])
    expect(currentStygian(records, seasons, 25 * DAY).record).toBeUndefined()
  })

  it("picks the best record: all won, then harder, the higher medal, faster, then newer", () => {
    /** A fight's time, or null when it was not won. */
    const run = (difficulty: number, at: number, ...times: (number | null)[]): StygianRecord => ({
      season: 2,
      difficulty,
      at: at * DAY,
      coop: false,
      fights: times.map(time => ({ time: time ?? 0, done: time !== null, team: [] })),
    })
    const best = (...records: StygianRecord[]) => {
      const { record } = currentStygian(records, seasons, 17 * DAY)
      // The order the records come in does not matter.
      expect(currentStygian(records.toReversed(), seasons, 17 * DAY).record).toBe(record)
      return record
    }
    const hard = run(5, 12, 80, 80, 80)
    expect(best(hard, run(3, 15, 20, 20, 20))).toBe(hard)
    const all = run(4, 12, 80, 80, 80)
    expect(best(all, run(6, 15, 60, 60, null))).toBe(all)
    const fast = run(5, 11, 50, 90, 60)
    expect(best(hard, fast)).toBe(fast)
    const newer = run(5, 14, 80, 80, 80)
    expect(best(hard, newer)).toBe(newer)
    // A fight not won has no time, which must not read as fast.
    const two = run(6, 12, 70, 70, null)
    expect(best(two, run(6, 13, 30, null, null))).toBe(two)
    // The higher medal comes before a faster run at the same difficulty.
    const perilous = run(6, 12, 60, 60, 60)
    expect(best(perilous, { ...run(6, 13, 40, 40, 40), coop: true })).toBe(perilous)
  })

  it("gives a record its difficulty's medal, and the last one for the Perilous Objective", () => {
    const run = (difficulty: number, times: (number | null)[], coop = false): StygianRecord => ({
      season: 2,
      difficulty,
      at: 15 * DAY,
      coop,
      fights: times.map(time => ({ time: time ?? 0, done: time !== null, team: [] })),
    })
    expect(stygianMedal(run(1, [100, 100, 100]))).toBe(1)
    expect(stygianMedal(run(5, [30, 30, 30]))).toBe(5)
    expect(stygianMedal(run(6, [61, 60, 60]))).toBe(6)
    // A solo run at the hardest, within 180 seconds in all.
    expect(STYGIAN_MEDALS).toBe(7)
    expect(stygianMedal(run(6, [60, 60, 60]))).toBe(7)
    expect(stygianMedal(run(6, [60, 60, 60], true))).toBe(6)
    // None with a fight lost, without fights, or at a difficulty the game has added since.
    expect(stygianMedal(run(6, [40, null, 40]))).toBeUndefined()
    expect(stygianMedal(run(4, []))).toBeUndefined()
    expect(stygianMedal(run(7, [40, 40, 40]))).toBeUndefined()
  })

  it("past the table, uses the records of the latest season it lacks", () => {
    const easy = record(5, 72 * DAY, 2)
    expect(currentStygian([record(4, 31 * DAY, 6), easy], seasons, 73 * DAY).record).toBe(easy)
  })

  it("past the table, uses a record of a season the table lacks", () => {
    const records = [record(3, 25 * DAY), record(4, 31 * DAY), record(4, 32 * DAY)]
    expect(currentStygian(records, seasons, 33 * DAY)).toEqual({
      id: 4,
      begin: 30 * DAY,
      end: undefined,
      record: records[2],
      cleared: false,
    })
    // Without one, which season runs is not told.
    expect(currentStygian([record(3, 25 * DAY)], seasons, 33 * DAY).id).toBeUndefined()
  })

  it("sums up the fights", () => {
    const summary = stygianSummary({
      season: 1,
      difficulty: 5,
      at: 0,
      coop: false,
      fights: [
        { time: 74, done: true, team: ["A", "B", "Traveler"] },
        { time: 58, done: true, team: ["B", "C"] },
        { time: 12, done: false, team: ["D"] },
      ],
    })
    expect(summary).toEqual({ done: 2, total: 3, totalTime: 132 })
  })

  it("counts the season done with every fight won at difficulty 5 or harder in any record", () => {
    const fights = (...done: boolean[]) => done.map(won => ({ time: 60, done: won, team: [] }))
    const run = (difficulty: number, won: boolean[], at = 15 * DAY): StygianRecord => ({
      season: 2,
      difficulty,
      at,
      coop: false,
      fights: fights(...won),
    })
    const cleared = (...records: StygianRecord[]) =>
      currentStygian(records, seasons, 17 * DAY).cleared
    expect(cleared(run(6, [true, true, true]))).toBe(true)
    expect(cleared(run(5, [true, true, true]))).toBe(true)
    expect(cleared(run(6, [true, false, true]))).toBe(false)
    expect(cleared(run(4, [true, true, true]))).toBe(false)
    expect(cleared(run(6, []))).toBe(false)
    // A later try that fell short does not undo the clear.
    expect(cleared(run(5, [true, true]), run(6, [true, false], 16 * DAY))).toBe(true)
    expect(cleared({ ...run(6, [true, true]), season: 1 })).toBe(false)
  })

  it("has no total time when no fight was won", () => {
    const summary = stygianSummary({
      season: 1,
      difficulty: 1,
      at: 0,
      coop: false,
      fights: [{ time: 30, done: false, team: [] }],
    })
    expect(summary.totalTime).toBeUndefined()
  })

  it("writes a time under a minute in seconds, else in minutes and seconds", () => {
    expect(fightTime(52)).toBe(text.challenges.seconds(52))
    expect(fightTime(412)).toBe(text.challenges.minutesSeconds(6, 52))
    expect(fightTime(59.6)).toBe(text.challenges.minutesSeconds(1, 0))
  })
})
