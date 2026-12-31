// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Theater } from "@/domain/account"
import { CHINA } from "@/domain/gameTime"
import { theaterEnd } from "@/domain/overviewData"
import {
  listedTheater,
  type TheaterSight,
  theaterOverall,
  theaterPlayed,
  theaterSights,
} from "./theaterBook"

const DAY = 86_400_000

const state = (season: number, acts: number, stars: number | undefined, level = 4): Theater => ({
  season,
  level,
  acts,
  stars,
  maxStars: 10,
})
const sight = (day: number, theater: Theater): TheaterSight => ({ takenAt: day * DAY, theater })

describe("the Imaginarium Theater's seasons in the kept snapshots", () => {
  it("keeps the last snapshot of each season, the newest season first", () => {
    const listed = listedTheater(
      // In no order: the snapshots are sorted by when they were taken.
      [
        sight(40, state(31, 8, 6)),
        sight(3, state(30, 3, 2)),
        sight(9, state(30, 10, 9)),
        sight(35, state(31, 5, 4)),
      ],
      50 * DAY,
      CHINA,
    )
    expect(listed.map(season => [season.id, season.record.stars, season.seenAt])).toEqual([
      [31, 6, 40 * DAY],
      [30, 9, 9 * DAY],
    ])
    expect(listed.map(season => season.current)).toEqual([true, false])
  })

  it("gives a season its dates: it began when the one before it ended", () => {
    const [season] = listedTheater([sight(1, state(30, 1, 1))], DAY, CHINA)
    expect(season?.start).toBe(theaterEnd(29, CHINA))
    expect(season?.end).toBe(theaterEnd(30, CHINA))
    // A season the table lacks has none, and is still listed.
    const [unknown] = listedTheater([sight(1, state(9_999, 1, 1))], DAY, CHINA)
    expect(unknown).toMatchObject({ id: 9_999, start: undefined, end: undefined })
  })

  it("leaves out what was seen after the shown snapshot", () => {
    const sights = [
      sight(3, state(30, 3, 2)),
      sight(9, state(30, 10, 9)),
      sight(40, state(31, 0, undefined)),
    ]
    const listed = listedTheater(sights, 5 * DAY, CHINA)
    expect(listed.map(season => [season.id, season.record.stars])).toEqual([[30, 2]])
    expect(listed[0]?.current).toBe(true)
    expect(listedTheater(sights, DAY, CHINA)).toEqual([])
  })

  it("has no running season once the shown snapshot is past the newest one's end", () => {
    const end = theaterEnd(30, CHINA)
    if (end === undefined) throw new Error("the table lacks theater season 30")
    const sights = [{ takenAt: end - DAY, theater: state(30, 10, 9) }]
    expect(listedTheater(sights, end - 1, CHINA)[0]?.current).toBe(true)
    // A snapshot without the theater's state: the season of the last one that had it is over.
    expect(listedTheater(sights, end, CHINA)[0]?.current).toBe(false)
  })

  it("does not let a snapshot without a run take the place of one with", () => {
    const listed = listedTheater(
      [
        sight(2, state(30, 0, undefined)),
        sight(4, state(30, 10, 8)),
        sight(6, state(30, 0, undefined)),
      ],
      10 * DAY,
      CHINA,
    )
    expect(listed.map(season => [season.record.stars, season.seenAt])).toEqual([[8, 4 * DAY]])
    // A run is told by its acts, as on the overview's card.
    expect(theaterPlayed(state(30, 0, 3))).toBe(false)
    expect(theaterPlayed(state(30, 1, 0))).toBe(true)
    // With no run at all the last one stands.
    const idle = listedTheater(
      [sight(2, state(30, 0, undefined)), sight(6, state(30, 0, undefined))],
      10 * DAY,
      CHINA,
    )
    expect(idle[0]?.seenAt).toBe(6 * DAY)
  })
})

describe("the seasons the game's Past Performances told", () => {
  const cast = { own: ["FakeOne"], trial: [], supporting: [] }
  const told = (season: number, acts: number, stars: number, level = 4): Theater => ({
    ...state(season, acts, stars, level),
    cast,
  })
  const start = (season: number) => {
    const at = theaterEnd(season - 1, CHINA)
    if (at === undefined) throw new Error(`the table lacks theater season ${season - 1}`)
    return at
  }

  it("lists the ones no snapshot has, by no snapshot, the newest first", () => {
    const listed = listedTheater([], start(31) + DAY, CHINA, [told(29, 10, 10), told(31, 10, 9)])
    expect(listed.map(season => [season.id, season.record.stars, season.seenAt])).toEqual([
      [31, 9, undefined],
      [29, 10, undefined],
    ])
    // The season the shown snapshot was taken in is the running one, though no snapshot saw it.
    expect(listed.map(season => season.current)).toEqual([true, false])
    expect(listedTheater([], start(32) + DAY, CHINA, [told(31, 10, 9)])[0]?.current).toBe(false)
  })

  it("lets the screen's run stand where a snapshot's is no better", () => {
    const at = start(31)
    const listed = (theater: Theater, run = told(31, 8, 6)) =>
      listedTheater([{ takenAt: at + DAY, theater }], at + 2 * DAY, CHINA, [run])[0]
    // A run started over, one under way, and the very run the screen told: with its cast.
    for (const theater of [state(31, 0, undefined), state(31, 5, 4), state(31, 8, 6)]) {
      expect(listed(theater)).toMatchObject({ seenAt: undefined, record: { stars: 6, cast } })
    }
    // Fewer acts at a harder difficulty, and as many with fewer Stellas, are no better either.
    expect(listed(state(31, 7, 7, 5))?.record.cast).toBe(cast)
    expect(listed(state(31, 8, 5))?.record.cast).toBe(cast)
    // Stellas the snapshot does not tell are not more.
    expect(listed(state(31, 8, undefined))?.record.cast).toBe(cast)
  })

  it("takes a snapshot's better run, played after the screen was opened", () => {
    const at = start(31)
    const listed = (theater: Theater) =>
      listedTheater([{ takenAt: at + DAY, theater }], at + 2 * DAY, CHINA, [told(31, 8, 6)])[0]
    // By the acts passed, then the difficulty, then the Stellas.
    for (const better of [state(31, 9, 3), state(31, 8, 2, 5), state(31, 8, 7)]) {
      const season = listed(better)
      expect(season?.record).toBe(better)
      expect(season?.seenAt).toBe(at + DAY)
    }
  })

  it("keeps the seasons only snapshots have beside the ones the screen told", () => {
    const listed = listedTheater([sight(1, state(7, 6, 5))], start(31) + DAY, CHINA, [
      told(30, 10, 10),
    ])
    expect(listed.map(season => [season.id, season.seenAt])).toEqual([
      [30, undefined],
      [7, DAY],
    ])
  })
})

describe("what the kept exports say of the theater", () => {
  const raw = { season: 30, level: 4, acts: 3, stars: 2, maxStars: 10 }

  it("reads each export's state and leaves out what is none", () => {
    const sights = theaterSights([
      { takenAt: DAY, theater: raw },
      { takenAt: 2 * DAY, theater: { acts: 3 } },
      { takenAt: 3 * DAY, theater: "none" },
    ])
    expect(sights.map(sight => [sight.takenAt, sight.theater.season, sight.theater.stars])).toEqual(
      [[DAY, 30, 2]],
    )
  })

  it("adds what the shown snapshot says, which no kept export may have yet", () => {
    const shown = { takenAt: 5 * DAY, theater: state(31, 4, 4) }
    expect(
      theaterSights([{ takenAt: DAY, theater: raw }], shown).map(s => s.theater.season),
    ).toEqual([30, 31])
    expect(theaterSights([], { takenAt: 5 * DAY, theater: undefined })).toEqual([])
  })

  it("lists a season kept of an export that is gone, by a later snapshot where one tells it", () => {
    const sights = theaterSights([
      // Kept of exports that are gone: one whose Stellas were not told, and one a kept export
      // tells too.
      { takenAt: DAY, theater: { season: 29, level: 3, acts: 3, maxStars: 8 } },
      { takenAt: 5 * DAY, theater: raw },
      { takenAt: 20 * DAY, theater: { ...raw, acts: 8, stars: 7 } },
    ])
    const listed = listedTheater(sights, 30 * DAY, CHINA)
    expect(listed.map(season => [season.id, season.seenAt, season.record.stars])).toEqual([
      [30, 20 * DAY, 7],
      [29, DAY, undefined],
    ])
  })
})

describe("the theater's seasons as a whole", () => {
  it("counts the seasons played, the ones with every Stella and the hardest played", () => {
    const listed = listedTheater(
      [
        sight(1, state(28, 10, 10, 4)),
        sight(2, state(29, 6, 5, 5)),
        // Not played: its difficulty is the one picked, not one played.
        sight(3, { ...state(30, 0, undefined, 5), maxStars: 12 }),
      ],
      10 * DAY,
      CHINA,
    )
    expect(theaterOverall(listed)).toEqual({
      recorded: 3,
      counted: 2,
      full: 1,
      stars: 15,
      level: 5,
    })
    expect(theaterOverall([])).toEqual({ recorded: 0, counted: 0, full: 0, stars: 0, level: 0 })
  })

  it("counts a run whose Stellas the snapshot does not tell for no Stellas and no share", () => {
    const listed = listedTheater(
      [sight(1, state(28, 10, 10)), sight(2, state(29, 3, undefined, 5))],
      10 * DAY,
      CHINA,
    )
    expect(theaterOverall(listed)).toEqual({
      recorded: 2,
      counted: 1,
      full: 1,
      stars: 10,
      level: 5,
    })
  })
})
