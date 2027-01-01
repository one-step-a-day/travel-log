// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Which snapshots a retention limit or a range of days deletes.
 */

import type { Snapshot } from "@/lib/backend"
import { startOfDay } from "@/lib/format"

/** The limits the page offers, in days; none keeps every snapshot. */
export const KEEP_DAYS = [7, 14, 30, 60, 90, 180, 365] as const

/** A day in milliseconds. */
const DAY_MS = 86_400_000

/** What the two answers need of a snapshot. */
type Row = Pick<Snapshot, "id" | "takenAt">

/** The snapshots themselves: a head row's id is negative, and it is no record. */
const saved = (rows: readonly Row[]) => rows.filter(row => row.id > 0)

/** The ids of the snapshots taken more than `days` days before `now`. */
export function expiredIds(rows: readonly Row[], days: number, now: number): number[] {
  const before = now - days * DAY_MS
  return saved(rows)
    .filter(row => row.takenAt < before)
    .map(row => row.id)
}

/** The days the snapshots fall in, newest first. */
export function daysOf(rows: readonly Row[]): number[] {
  const days = new Set(saved(rows).map(row => startOfDay(row.takenAt)))
  return [...days].sort((a, b) => b - a)
}

/** The ids of the snapshots taken from the day `from` to the day `to`, both included. */
export function idsBetween(rows: readonly Row[], from: number, to: number): number[] {
  const first = Math.min(from, to)
  const last = Math.max(from, to)
  return saved(rows)
    .filter(row => {
      const day = startOfDay(row.takenAt)
      return day >= first && day <= last
    })
    .map(row => row.id)
}

/** What deleting these snapshots also takes or covers, for the confirmation. */
export function deletionEffects(rows: readonly Pick<Snapshot, "id" | "session">[]): {
  anchors: number
  imports: number
} {
  return {
    anchors: rows.filter(row => row.session === row.id).length,
    imports: rows.filter(row => row.session === null).length,
  }
}
