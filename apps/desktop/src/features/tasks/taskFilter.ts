// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { isPending, isWaiting, rowCountdown, rowDue, type TaskRow } from "@/domain/tasks"
import type { Prefs } from "@/stores/todoPrefsStore"

export const TABS = ["all", "standing", "events", "custom"] as const
export type Tab = (typeof TABS)[number]

/** `set` with `id` in or out. */
export function withHidden<T>(set: ReadonlySet<T>, id: T, hidden: boolean) {
  const next = new Set(set)
  if (hidden) next.add(id)
  else next.delete(id)
  return next
}

/** Whether the shown tasks switches have a row on: by its standing task or its event's group. */
export function isShown(row: TaskRow, prefs: Prefs) {
  if (row.kind === "standing") return !prefs.hiddenTasks.has(row.task)
  if (row.kind === "event") return !prefs.hiddenGroups.has(row.group)
  return true
}

const TAB_KINDS = { standing: "standing", events: "event", custom: "custom" } as const

export function inTab(row: TaskRow, tab: Tab) {
  return tab === "all" || row.kind === TAB_KINDS[tab]
}

/** Each tab's rows still to do, of `rows`. */
export function tabCounts(rows: readonly TaskRow[]) {
  const counts: Record<Tab, number> = { all: 0, standing: 0, events: 0, custom: 0 }
  for (const row of rows) {
    if (!isPending(row)) continue
    for (const tab of TABS) if (inTab(row, tab)) counts[tab]++
  }
  return counts
}

/** Where a row goes in the list: to do, waiting for its time, done; then by its time. */
export type Place = { rank: number; at: number }

export function placeOf(row: TaskRow): Place {
  const waiting = isWaiting(row)
  // First while anyone is back or nobody is out: an expedition slot left idle earns nothing.
  if (row.id === "expeditions" && !waiting) return { rank: 0, at: 0 }
  const at = waiting ? rowDue(row) : rowCountdown(row)
  // Without a deadline it goes after the others.
  return { rank: isPending(row) ? 0 : waiting ? 1 : 2, at: at ?? Number.POSITIVE_INFINITY }
}

/** Those of `held` whose time has not passed: a new period's row takes its own place. */
export function stillHeld(held: ReadonlyMap<string, Place>, now: number) {
  return new Map([...held].filter(([, place]) => place.at > now))
}

/** The rows in the list's order; the ones in `held` stay where they were. */
export function inOrder(rows: readonly TaskRow[], held: ReadonlyMap<string, Place>) {
  return rows
    .map(row => ({ row, ...(held.get(row.id) ?? placeOf(row)) }))
    .sort((a, b) => a.rank - b.rank || (a.at === b.at ? 0 : a.at - b.at))
    .map(entry => entry.row)
}
