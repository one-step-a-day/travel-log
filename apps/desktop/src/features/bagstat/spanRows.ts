// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; no upstream page is touched.

/**
 * Rows of snapshot time points, shared by the span selects and the snapshot
 * export / import dialogs: a day heads its rows, and each row says which of
 * its day it is.
 */

import { text } from "@/i18n"
import { type FirstLast, firstLastOfDay, formatDate, formatTimeWithSeconds } from "@/lib/format"

const t = text.bagstat

/**
 * The rows of both selects. The day heads its rows and a row carries its time
 * alone: a day holding several snapshots would otherwise write its date on
 * every one of them, and the reader would have to pick the times out of that.
 *
 * Seconds, not minutes: two snapshots of one minute would otherwise read as
 * two identical rows, and the mark on the earlier one would look arbitrary.
 * The frame keeps the whole date and time, since the heading is gone once the
 * list closes.
 */
export function spanOptions(
  readable: readonly Pick<{ id: number; takenAt: number }, "id" | "takenAt">[],
) {
  const times = readable.map(s => s.takenAt)
  return readable.map(s => ({
    value: String(s.id),
    label: formatTimeWithSeconds(s.takenAt),
    group: dayHeading(s.takenAt),
    frame: `${dayHeading(s.takenAt)} ${formatTimeWithSeconds(s.takenAt)}`,
    // A badge rather than a hint: the frame keeps showing it after the list
    // closes, so the chosen span still says it opens or closes that day.
    badge: dayMark(firstLastOfDay(times, s.takenAt)),
  }))
}

/** The rows grouped under their day headings, in list order. */
export function dayGroups<T extends { group?: string }>(
  rows: readonly T[],
): { heading: string; rows: T[] }[] {
  const groups: { heading: string; rows: T[] }[] = []
  for (const row of rows) {
    const heading = row.group ?? ""
    const last = groups[groups.length - 1]
    if (last && last.heading === heading) last.rows.push(row)
    else groups.push({ heading, rows: [row] })
  }
  return groups
}

/** A day's date with its weekday, as the span lists head their rows. */
export function dayHeading(ms: number): string {
  const weekday = (new Date(ms).getDay() + 6) % 7
  return `${formatDate(ms)} ${t.weekday(text.planner.weekdays[weekday] ?? "")}`
}

/** The wording for which of its day a snapshot is; undefined for a day's middle. */
function dayMark(mark: FirstLast): string | undefined {
  if (mark === "first") return t.firstOfDay
  if (mark === "last") return t.lastOfDay
  if (mark === "both") return t.onlyOfDay
  // Several snapshots in one minute define neither end alone: saying nothing is
  // truer than picking one of them as the day's edge.
  return undefined
}
