// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The two ends of the span, with and without the box that makes each of them
// its day's first snapshot.

import { describe, expect, it } from "vitest"
import { pickSpan, readableSnapshots, staleSpan } from "./span"

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime()

// Newest first, as the account's snapshots are listed.
const readable = [
  { id: 6, takenAt: at(11, 11, 55) },
  { id: 5, takenAt: at(11, 11, 14) },
  { id: 4, takenAt: at(10, 21, 30) },
  { id: 3, takenAt: at(10, 9, 5) },
  { id: 2, takenAt: at(9, 18, 40) },
  { id: 1, takenAt: at(9, 8, 2) },
]

describe("the span's two ends", () => {
  it("takes the newest two when the box is clear", () => {
    expect(pickSpan(readable, { startId: null, endId: null, daily: false })).toEqual({
      start: readable[1],
      end: readable[0],
    })
  })

  it("takes two days' first snapshots when the box is ticked", () => {
    const { start, end } = pickSpan(readable, { startId: null, endId: null, daily: true })
    expect(end?.id).toBe(5)
    expect(start?.id).toBe(3)
  })

  it("keeps a chosen end's day, and takes that day's first snapshot", () => {
    const { start, end } = pickSpan(readable, { startId: null, endId: 4, daily: true })
    expect(end?.id).toBe(3)
    expect(start?.id).toBe(1)
  })

  it("keeps a chosen start's day, and takes that day's first snapshot", () => {
    const { start, end } = pickSpan(readable, { startId: 2, endId: null, daily: true })
    expect(start?.id).toBe(1)
    expect(end?.id).toBe(5)
  })

  it("leaves a chosen snapshot alone when the box is clear", () => {
    const { start, end } = pickSpan(readable, { startId: 2, endId: 4, daily: false })
    expect(start?.id).toBe(2)
    expect(end?.id).toBe(4)
  })

  it("has no start when the account has snapshots of one day only", () => {
    const oneDay = readable.slice(0, 2)
    expect(pickSpan(oneDay, { startId: null, endId: null, daily: true })).toEqual({
      start: undefined,
      end: oneDay[1],
    })
  })

  it("ignores saved choices whose snapshots are gone", () => {
    expect(pickSpan(readable, { startId: 99, endId: 98, daily: false })).toEqual({
      start: readable[1],
      end: readable[0],
    })
    const daily = pickSpan(readable, { startId: 99, endId: 98, daily: true })
    expect(daily.end?.id).toBe(5)
    expect(daily.start?.id).toBe(3)
    expect(pickSpan([], { startId: 99, endId: 98, daily: false })).toEqual({
      start: undefined,
      end: undefined,
    })
  })

  it("puts reversed choices back in time order", () => {
    const plain = pickSpan(readable, { startId: 6, endId: 4, daily: false })
    expect(plain.start?.id).toBe(4)
    expect(plain.end?.id).toBe(6)
    const daily = pickSpan(readable, { startId: 6, endId: 4, daily: true })
    expect(daily.start?.id).toBe(3)
    expect(daily.end?.id).toBe(5)
  })
})

describe("readable snapshots and stale choices", () => {
  const list = [
    { id: -7, takenAt: at(11, 12), hasRaw: true },
    { id: 6, takenAt: at(11, 11, 55), hasRaw: true },
    { id: 5, takenAt: at(11, 10), hasRaw: false },
    { id: 4, takenAt: at(10, 21), hasRaw: true },
  ]

  it("keeps only saved snapshots that still hold their export", () => {
    expect(readableSnapshots(list).map(s => s.id)).toEqual([6, 4])
  })

  it("names the chosen ends that are no longer readable", () => {
    expect(staleSpan(readableSnapshots(list), { startId: 4, endId: 6 })).toEqual({
      start: false,
      end: false,
    })
    expect(staleSpan(readableSnapshots(list), { startId: -7, endId: null })).toEqual({
      start: true,
      end: false,
    })
    expect(staleSpan(readableSnapshots(list), { startId: 5, endId: 99 })).toEqual({
      start: true,
      end: true,
    })
  })
})
