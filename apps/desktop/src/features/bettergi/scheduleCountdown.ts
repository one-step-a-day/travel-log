// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { formatCountdown } from "@/features/tasks/taskText"
import { text } from "@/i18n"
import type { BetterGiSchedule } from "@/lib/backend/bettergi"

/** The next local time `HH:MM` comes round after `now`, in milliseconds. */
export function nextRunAfter(time: string, now: number): number | null {
  const [hours, minutes] = time.split(":").map(Number)
  if (hours === undefined || minutes === undefined || !/^\d{2}:\d{2}$/.test(time)) return null
  const next = new Date(now)
  next.setHours(hours, minutes, 0, 0)
  if (next.getTime() <= now) next.setDate(next.getDate() + 1)
  return next.getTime()
}

/** The countdown lines shown in the success toast for a saved schedule. */
export function scheduleCountdownLines(
  schedule: Pick<
    BetterGiSchedule,
    "launchEnabled" | "launchTime" | "shutdownEnabled" | "shutdownTime"
  >,
  now = Date.now(),
): string[] {
  const t = text.bettergi
  const lines: string[] = []
  if (schedule.launchEnabled) {
    const at = nextRunAfter(schedule.launchTime, now)
    if (at !== null) {
      lines.push(t.scheduleNextLaunch(formatCountdown(at - now), schedule.launchTime))
    }
  }
  if (schedule.shutdownEnabled) {
    const at = nextRunAfter(schedule.shutdownTime, now)
    if (at !== null) {
      lines.push(t.scheduleNextShutdown(formatCountdown(at - now), schedule.shutdownTime))
    }
  }
  return lines
}
