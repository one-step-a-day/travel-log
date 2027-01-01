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

/** The saved snapshots whose export is still kept; head rows are live cursors, not records. */
export function readableSnapshots<T extends Pick & { id: number; hasRaw: boolean }>(
  list: readonly T[],
): T[] {
  return list.filter(s => s.id > 0 && s.hasRaw)
}

export type SpanStale = { start: boolean; end: boolean }

/** Which hand-picked ends are no longer in the readable list. */
export function staleSpan(
  readable: readonly Pick[],
  { startId, endId }: { startId: number | null; endId: number | null },
): SpanStale {
  const ids = new Set(readable.map(s => s.id))
  return {
    start: startId !== null && !ids.has(startId),
    end: endId !== null && !ids.has(endId),
  }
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
 * are two days' firsts. A saved choice whose snapshot is gone falls back to
 * the default, and choices in reverse order are put back in time order.
 */
export function pickSpan<T extends Pick>(
  readable: readonly T[],
  { endId, startId, daily }: SpanChoice,
): { start: T | undefined; end: T | undefined } {
  const chosenEnd = (endId === null ? undefined : readable.find(s => s.id === endId)) ?? readable[0]
  let start: T | undefined
  let end: T | undefined
  if (!daily) {
    end = chosenEnd
    start =
      (startId === null ? undefined : readable.find(s => s.id === startId)) ??
      readable.find(s => s.id !== chosenEnd?.id)
  } else {
    end = chosenEnd === undefined ? undefined : firstOfDay(readable, chosenEnd.takenAt)
    const chosenStart = startId === null ? undefined : readable.find(s => s.id === startId)
    if (chosenStart !== undefined) {
      start = firstOfDay(readable, chosenStart.takenAt)
    } else {
      const endDay = end === undefined ? undefined : startOfDay(end.takenAt)
      const earlier =
        endDay === undefined ? [] : readable.filter(s => startOfDay(s.takenAt) < endDay)
      start = earlier[0] === undefined ? undefined : firstOfDay(readable, earlier[0].takenAt)
    }
  }
  if (start !== undefined && end !== undefined && start.takenAt > end.takenAt) {
    return { start: end, end: start }
  }
  return { start, end }
}
