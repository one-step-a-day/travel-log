// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Which snapshots a retention limit or a range of days deletes.

import { describe, expect, it } from "vitest"
import { daysOf, deletionEffects, expiredIds, idsBetween } from "./retention"

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime()

// Newest first, as the snapshots are listed; the last one is a head row.
const snapshots = [
  { id: 5, takenAt: at(11, 11, 55) },
  { id: 4, takenAt: at(11, 11, 14) },
  { id: 3, takenAt: at(10, 21, 30) },
  { id: 2, takenAt: at(10, 9, 5) },
  { id: 1, takenAt: at(9, 8, 2) },
  { id: -9, takenAt: at(12, 8, 2) },
]

describe("the snapshots a limit deletes", () => {
  it("takes those older than the limit", () => {
    expect(expiredIds(snapshots, 2, at(12, 12))).toEqual([2, 1])
    expect(expiredIds(snapshots, 1, at(11, 12))).toEqual([2, 1])
  })

  it("takes none when everything is within the limit", () => {
    expect(expiredIds(snapshots, 30, at(12, 12))).toEqual([])
  })

  it("leaves a head row alone", () => {
    expect(expiredIds(snapshots, 0, at(12, 12))).toEqual([5, 4, 3, 2, 1])
  })
})

describe("the snapshots a range deletes", () => {
  it("lists the days the snapshots fall in, newest first", () => {
    expect(daysOf(snapshots)).toEqual([at(11, 0), at(10, 0), at(9, 0)])
  })

  it("takes both of a range's days, whichever way round they are given", () => {
    expect(idsBetween(snapshots, at(10, 0), at(11, 0))).toEqual([5, 4, 3, 2])
    expect(idsBetween(snapshots, at(11, 0), at(10, 0))).toEqual([5, 4, 3, 2])
  })

  it("takes one day's own, and none of a day without snapshots", () => {
    expect(idsBetween(snapshots, at(9, 0), at(9, 0))).toEqual([1])
    expect(idsBetween(snapshots, at(8, 0), at(8, 0))).toEqual([])
  })
})

describe("what else deleting a set of snapshots affects", () => {
  it("counts login anchors whose session timeline goes with them and manually imported snapshots", () => {
    expect(
      deletionEffects([
        { id: 4, session: 4 },
        { id: 3, session: 4 },
        { id: 2, session: null },
        { id: 1, session: 1 },
      ]),
    ).toEqual({ anchors: 2, imports: 1 })
  })
})
