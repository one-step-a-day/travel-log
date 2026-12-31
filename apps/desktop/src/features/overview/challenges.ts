// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** How long a challenge's period still runs, or until it opens, in words. */

import { text } from "@/i18n"

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Whole days left, hours under a day, or that the period is over or its end unknown. */
export function timeLeft(end: number | undefined, now: number) {
  if (end === undefined) return text.challenges.unknownEnd
  const left = end - now
  if (left <= 0) return text.challenges.ended
  if (left < DAY) return text.challenges.hoursLeft(Math.max(1, Math.floor(left / HOUR)))
  return text.challenges.daysLeft(Math.floor(left / DAY))
}

/** Whole days until the next period opens, or hours under a day. */
export function timeToOpen(opens: number, now: number) {
  const left = opens - now
  if (left < DAY) return text.challenges.opensInHours(Math.max(1, Math.floor(left / HOUR)))
  return text.challenges.opensInDays(Math.floor(left / DAY))
}
