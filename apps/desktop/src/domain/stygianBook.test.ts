// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { StygianFight, StygianRecord } from "@/domain/account"
import type { StygianSeason } from "@/domain/overviewData"
import {
  fieldedTotals,
  fightRecords,
  listedSeasons,
  medalCounts,
  seasonBest,
  stygianOverall,
} from "./stygianBook"

const DAY = 86_400_000
const SEASONS: StygianSeason[] = [1, 2, 3].map(season => ({
  season,
  name: `Fake ${season}`,
  begin: season * 10 * DAY,
  end: season * 10 * DAY + 8 * DAY,
  next: (season + 1) * 10 * DAY,
  enemies: [],
}))

const fight = (time: number | null, team: string[] = [], more: Partial<StygianFight> = {}) => ({
  time: time ?? 0,
  done: time !== null,
  team,
  ...more,
})
const record = (
  season: number,
  difficulty: number,
  fights: StygianFight[],
  coop = false,
): StygianRecord => ({ season, difficulty, at: season * 10 * DAY + DAY, coop, fights })
/** Every fight won in a minute each. */
const won = (season: number, difficulty: number, coop = false) =>
  record(season, difficulty, [fight(60), fight(60), fight(60)], coop)

describe("the Stygian Onslaught's seasons with a record", () => {
  it("lists them the newest first, each with its records the better first", () => {
    const solo = record(2, 5, [fight(60), fight(null)])
    const coop = won(2, 4, true)
    const listed = listedSeasons([won(1, 3), solo, coop, won(3, 6)], SEASONS, 0)
    expect(listed.map(season => season.id)).toEqual([3, 2, 1])
    // Every fight won comes before a harder run with one lost.
    expect(listed[1]?.records).toEqual([coop, solo])
    expect(listed[1]?.season?.name).toBe("Fake 2")
  })

  it("marks the season the snapshot was taken in, and keeps one the table lacks", () => {
    const listed = listedSeasons([won(2, 5), won(9, 5)], SEASONS, 20 * DAY + DAY)
    expect(listed.map(season => [season.id, season.current])).toEqual([
      [9, false],
      [2, true],
    ])
    expect(listed[0]?.season).toBeUndefined()
    // Between two seasons none runs.
    expect(listedSeasons([won(2, 5)], SEASONS, 29 * DAY)[0]?.current).toBe(false)
  })

  it("finds the season running as the overview's card does", () => {
    // Past the table, the newest season it lacks.
    const past = listedSeasons([won(3, 5), won(9, 5)], SEASONS, 45 * DAY)
    expect(past.map(season => [season.id, season.current])).toEqual([
      [9, true],
      [3, false],
    ])
    // The game's event runs a season past the end the table gives it.
    const event = { id: 5269, start: 10 * DAY, end: 19 * DAY }
    expect(listedSeasons([won(1, 5)], SEASONS, 18.5 * DAY)[0]?.current).toBe(false)
    expect(listedSeasons([won(1, 5)], SEASONS, 18.5 * DAY, [event])[0]?.current).toBe(true)
  })

  it("has none without records", () => {
    expect(listedSeasons(undefined, SEASONS, 0)).toEqual([])
    expect(listedSeasons([], SEASONS, 0)).toEqual([])
  })
})

describe("the seasons as a whole", () => {
  const listed = listedSeasons(
    [
      won(1, 4),
      record(2, 6, [fight(50), fight(null), fight(50)]),
      record(3, 5, [fight(70), fight(80), fight(90)]),
      record(3, 5, [fight(30), fight(30), fight(30)], true),
    ],
    SEASONS,
    0,
  )

  it("sums up a season by its better record", () => {
    const [newest, middle] = listed
    expect(newest && seasonBest(newest)).toMatchObject({ done: 3, total: 3, totalTime: 90 })
    expect(newest && seasonBest(newest)?.record.coop).toBe(true)
    expect(middle && seasonBest(middle)).toMatchObject({ done: 2, total: 3, cleared: false })
  })

  it("gives a season its better record's medal, and counts the seasons by medal", () => {
    const [newest, middle, oldest] = listed
    expect(newest && seasonBest(newest)?.medal).toBe(5)
    // A fight was lost.
    expect(middle && seasonBest(middle)?.medal).toBeUndefined()
    expect(oldest && seasonBest(oldest)?.medal).toBe(4)
    expect(medalCounts(listed)).toEqual([0, 0, 0, 1, 1, 0, 0])
    // The solo run with the Perilous Objective met, though the co-op one is faster.
    const perilous = listedSeasons([won(3, 6, true), won(3, 6)], SEASONS, 0)
    expect(perilous[0] && seasonBest(perilous[0])).toMatchObject({ medal: 7, totalTime: 180 })
    expect(perilous[0] && seasonBest(perilous[0])?.record.coop).toBe(false)
    expect(medalCounts(perilous)).toEqual([0, 0, 0, 0, 0, 0, 1])
    expect(medalCounts([])).toEqual([0, 0, 0, 0, 0, 0, 0])
  })

  it("counts the seasons with every fight won and finds the fastest at the hardest of them", () => {
    expect(stygianOverall(listed)).toEqual({
      recorded: 3,
      // Every fight won, at whatever difficulty.
      cleared: 2,
      // The hardest of those.
      hardest: 5,
      fastest: { id: 3, time: 90 },
    })
    expect(stygianOverall([])).toEqual({
      recorded: 0,
      cleared: 0,
      hardest: 0,
      fastest: undefined,
    })
  })

  it("counts each character's fights over every record, and the seasons once", () => {
    const fielded = listedSeasons(
      [
        record(1, 4, [fight(60, ["FakeOne", "FakeTwo"]), fight(60, ["FakeOne"])]),
        record(2, 4, [fight(60, ["FakeOne"])]),
        record(2, 4, [fight(60, ["FakeTwo"])], true),
      ],
      SEASONS,
      0,
    )
    expect(fieldedTotals(fielded)).toEqual([
      { key: "FakeOne", times: 3, periods: 2 },
      { key: "FakeTwo", times: 2, periods: 2 },
    ])
  })

  it("finds the highest of each fight figure, the earliest of equal ones", () => {
    const strike = (value: number, by?: string) => ({ strike: { value, by } })
    const figures = listedSeasons(
      [
        record(1, 4, [fight(60, [], strike(900, "FakeOne")), fight(60, [], strike(500))]),
        record(2, 4, [fight(60, [], strike(900, "FakeTwo"))]),
        record(3, 4, [fight(60, [], strike(100))]),
      ],
      SEASONS,
      0,
    )
    // No fight has a total damage, so it has no record.
    expect(fightRecords(figures)).toEqual([{ name: "strike", value: 900, by: "FakeOne", id: 1 }])
  })
})
