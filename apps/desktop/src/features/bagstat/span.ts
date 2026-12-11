// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Which two snapshots the page compares.
 */

import { startOfDay } from "@/lib/format"

type Pick = { id: number; takenAt: number }

export type SpanChoice = {
  /** The snapshot chosen as the end; null follows the newest. */
  endId: number | null
  /** The snapshot chosen as the start; null follows the one before the end. */
  startId: number | null
  /** Each end is its day's first snapshot, and the start's day is the one before the end's. */
  daily: boolean
}

/** The first snapshot of the day `ms` falls in; the list is newest first. */
function firstOfDay<T extends Pick>(readable: readonly T[], ms: number): T | undefined {
  const day = startOfDay(ms)
  const same = readable.filter(s => startOfDay(s.takenAt) === day)
  return same[same.length - 1]
}

/**
 * The span's two ends. Without `daily` they are the chosen snapshots, or the
 * newest two. With it each end is that day's first snapshot, and a start not
 * chosen by hand falls on the newest day before the end's, so the two ends
 * are two days' firsts.
 */
export function pickSpan<T extends Pick>(
  readable: readonly T[],
  { endId, startId, daily }: SpanChoice,
): { start: T | undefined; end: T | undefined } {
  const chosenEnd = endId === null ? readable[0] : readable.find(s => s.id === endId)
  if (!daily) {
    const start =
      startId === null
        ? readable.find(s => s.id !== chosenEnd?.id)
        : readable.find(s => s.id === startId)
    return { start, end: chosenEnd }
  }
  const end = chosenEnd === undefined ? undefined : firstOfDay(readable, chosenEnd.takenAt)
  const chosenStart = startId === null ? undefined : readable.find(s => s.id === startId)
  if (chosenStart !== undefined) {
    return { start: firstOfDay(readable, chosenStart.takenAt), end }
  }
  const endDay = end === undefined ? undefined : startOfDay(end.takenAt)
  const earlier = endDay === undefined ? [] : readable.filter(s => startOfDay(s.takenAt) < endDay)
  const start = earlier[0] === undefined ? undefined : firstOfDay(readable, earlier[0].takenAt)
  return { start, end }
}
