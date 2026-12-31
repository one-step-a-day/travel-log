// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { CHINA, gameDayOf } from "@/domain/gameTime"
import type { Snapshot } from "@/lib/backend"
import { playedDays, playLevel, usage } from "./usage"

/** A moment given in China time (UTC+8). */
const cst = (month: number, day: number, hour: number, minute = 0) =>
  Date.UTC(2026, month - 1, day, hour - 8, minute)
const HOUR = 3_600_000

let id = 0
/** A snapshot of a login, or an import without one. Every value is made up. */
const row = (session: number | null, takenAt: number, live = false): Snapshot => ({
  id: ++id,
  takenAt,
  importedAt: takenAt,
  source: "test",
  uid: null,
  summary: {} as Snapshot["summary"],
  hasRaw: false,
  review: false,
  session,
  live,
})

describe("time played", () => {
  // Monday 23 November is the week's first game day.
  const now = cst(11, 24, 12)

  it("adds up each login from its first snapshot to its last, cut at each reset", () => {
    const played = usage(
      [
        row(3, cst(11, 24, 11)),
        row(3, cst(11, 24, 10)),
        row(2, cst(11, 24, 5)),
        row(2, cst(11, 24, 3)),
        row(1, cst(11, 20, 21)),
        row(1, cst(11, 20, 20)),
        row(null, cst(11, 22, 12)),
      ],
      now,
      CHINA,
    )
    expect(played).toEqual({
      today: 2 * HOUR,
      week: 3 * HOUR,
      month: 4 * HOUR,
      total: 4 * HOUR,
      logins: 3,
      since: cst(11, 20, 20),
    })
  })

  it("counts a login being read on to now", () => {
    const played = usage([row(4, cst(11, 24, 11, 30), true), row(4, cst(11, 24, 11))], now, CHINA)
    expect(played.today).toBe(HOUR)
  })

  it("has nothing without a login", () => {
    expect(usage([row(null, cst(11, 22, 12))], now, CHINA)).toEqual({
      today: 0,
      week: 0,
      month: 0,
      total: 0,
      logins: 0,
      since: undefined,
    })
  })
})

describe("time played by day", () => {
  // Tuesday, before the day turns: still Monday 23 November.
  const now = cst(11, 24, 3)
  const nov = (day: number) => gameDayOf(2026, 11, day)

  it("runs from the first week's Monday to today", () => {
    const days = playedDays([], now, CHINA, 2)
    expect(days.map(d => d.day)).toEqual([16, 17, 18, 19, 20, 21, 22, 23].map(nov))
    expect(days.every(d => d.played === 0 && d.logins === 0)).toBe(true)
  })

  it("cuts a login where the day turns, and counts it on both", () => {
    const days = playedDays(
      [
        row(2, cst(11, 20, 22)),
        row(2, cst(11, 20, 20)),
        row(1, cst(11, 20, 6)),
        row(1, cst(11, 20, 3)),
      ],
      now,
      CHINA,
      2,
    )
    expect(days.filter(d => d.logins > 0)).toEqual([
      { day: nov(19), played: HOUR, logins: 1 },
      { day: nov(20), played: 4 * HOUR, logins: 2 },
    ])
  })

  it("counts a login of one snapshot, and none on a day it only touches the start of", () => {
    const days = playedDays(
      [row(2, cst(11, 21, 12)), row(1, cst(11, 19, 4)), row(1, cst(11, 19, 1))],
      now,
      CHINA,
      2,
    )
    expect(days.filter(d => d.logins > 0)).toEqual([
      { day: nov(18), played: 3 * HOUR, logins: 1 },
      { day: nov(21), played: 0, logins: 1 },
    ])
  })

  it("takes the days in it of a login from before the first week", () => {
    const days = playedDays([row(1, cst(11, 16, 6)), row(1, cst(11, 15, 22))], now, CHINA, 2)
    expect(days.filter(d => d.logins > 0)).toEqual([{ day: nov(16), played: 2 * HOUR, logins: 1 }])
  })

  it("has five levels", () => {
    const level = (minutes: number, logins = 1) =>
      playLevel({ played: (minutes * HOUR) / 60, logins })
    expect(level(0, 0)).toBe(0)
    expect([0, 29, 30, 59, 60, 119, 120, 600].map(m => level(m))).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })
})
