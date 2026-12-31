// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Time played as auto sync saw it: each login from its first snapshot to its
 * last change, or to now while the game is read. Time with nothing changing
 * at the end of a login is not seen, nor are logins without auto sync, so
 * these are at least what was played.
 */

import {
  gameDay,
  gameDayStart,
  gameWeekday,
  lastDailyReset,
  lastMonthlyReset,
  lastWeeklyReset,
  type Zone,
} from "@/domain/gameTime"
import type { Snapshot } from "@/lib/backend"

export type Usage = {
  today: number
  week: number
  month: number
  total: number
  logins: number
  /** When the first login seen began; none without one. */
  since?: number
}

/** Each login's span, from its snapshots and head rows. */
function logins(snapshots: readonly Snapshot[], now: number) {
  const spans = new Map<number, { start: number; end: number }>()
  for (const { session, takenAt, live } of snapshots) {
    if (session === null) continue
    const end = live ? Math.max(now, takenAt) : takenAt
    const span = spans.get(session)
    if (!span) spans.set(session, { start: takenAt, end })
    else {
      span.start = Math.min(span.start, takenAt)
      span.end = Math.max(span.end, end)
    }
  }
  return [...spans.values()]
}

/** Time played since today's, this week's and this month's reset, and in all, of one account's snapshots. */
export function usage(snapshots: readonly Snapshot[], now: number, zone: Zone): Usage {
  const spans = logins(snapshots, now)
  const after = (from: number) =>
    spans.reduce((sum, { start, end }) => sum + Math.max(0, end - Math.max(start, from)), 0)
  return {
    today: after(lastDailyReset(now, zone)),
    week: after(lastWeeklyReset(now, zone)),
    month: after(lastMonthlyReset(now, zone)),
    total: after(Number.NEGATIVE_INFINITY),
    logins: spans.length,
    since: spans.length > 0 ? Math.min(...spans.map(span => span.start)) : undefined,
  }
}

export type PlayedDay = {
  /** The game day, as gameDay counts them. */
  day: number
  played: number
  /** The logins it has time of, or that began on it. */
  logins: number
}

/**
 * Each game day's time played, from the Monday `weeks` calendar weeks ending with this one began
 * on, to today.
 */
export function playedDays(
  snapshots: readonly Snapshot[],
  now: number,
  zone: Zone,
  weeks: number,
): PlayedDay[] {
  const today = gameDay(now, zone)
  const first = today - gameWeekday(now, zone) - 7 * (weeks - 1)
  const days = Array.from({ length: today - first + 1 }, (_, i) => ({
    day: first + i,
    played: 0,
    logins: 0,
  }))
  for (const { start, end } of logins(snapshots, now)) {
    const began = gameDay(start, zone)
    for (let day = Math.max(began, first); day <= Math.min(gameDay(end, zone), today); day++) {
      const entry = days[day - first]
      const played =
        Math.min(end, gameDayStart(day + 1, zone)) - Math.max(start, gameDayStart(day, zone))
      if (!entry || (played <= 0 && day !== began)) continue
      entry.played += played
      entry.logins += 1
    }
  }
  return days
}

const MINUTE = 60_000
/** Played for less than each of these is that level, from 1; longer is the last. */
const LEVELS = [30 * MINUTE, 60 * MINUTE, 120 * MINUTE]

/** How dark a day is on the heat map: 0 without a login, to 4 for two hours or more. */
export function playLevel({ played, logins }: Pick<PlayedDay, "played" | "logins">) {
  if (logins === 0) return 0
  return 1 + LEVELS.filter(limit => played >= limit).length
}
