// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { realmFullNote } from "@/domain/daily"
import {
  gameDayDate,
  gameDayOf,
  nextDailyReset,
  serverMonthDay,
  type Zone,
} from "@/domain/gameTime"
import { lookup } from "@/domain/names"
import { theaterLevelName } from "@/domain/overviewData"
import type { StandingDetail } from "@/domain/standingTasks"
import { type CustomTask, isWaiting, rowCountdown, rowDue, type TaskRow } from "@/domain/tasks"
import { text } from "@/i18n"
import { formatDateTime, formatMonthDay, formatNumber, formatTime } from "@/lib/format"

const t = text.tasks
const d = text.daily
const c = text.challenges
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const HOUR_MINUTES = 60
const DAY_MINUTES = 24 * HOUR_MINUTES

/**
 * Time left: days and hours from a day on, hours and minutes from an hour on,
 * else minutes. Rounded up to the minute, so it never reads 0 before the time.
 */
export function formatCountdown(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE))
  if (minutes >= DAY_MINUTES) {
    const hours = Math.floor((minutes % DAY_MINUTES) / HOUR_MINUTES)
    return t.countdown.days(Math.floor(minutes / DAY_MINUTES), hours)
  }
  if (minutes >= HOUR_MINUTES) {
    return t.countdown.hours(Math.floor(minutes / HOUR_MINUTES), minutes % HOUR_MINUTES)
  }
  return t.countdown.minutes(minutes)
}

/** What stands of a row, in words; none when there is nothing to say. */
export function rowStatus(row: TaskRow): string | undefined {
  switch (row.kind) {
    case "standing":
      if (row.auto === "notRead") return text.snapshot.notRead
      return row.detail && standingDetail(row.detail)
    case "event":
      return row.progress && t.detail.count(row.progress.claimed, row.progress.total)
    case "custom":
      return repeatText(row.custom)
  }
}

function standingDetail(detail: StandingDetail): string | undefined {
  switch (detail.task) {
    case "commissions":
      if (detail.claimed) return d.commissionsClaimed
      return detail.finished >= detail.total
        ? d.commissionsClaimable
        : d.commissionsLeft(detail.total - detail.finished)
    case "welkin":
      return detail.claimed ? t.detail.welkinLeft(detail.days) : d.welkinUnclaimed
    case "expeditions": {
      const back = detail.out.filter(e => e.done).length
      if (detail.out.length === 0) return d.noExpeditions
      return back > 0 ? t.detail.toCollect(back) : undefined
    }
    case "transformer":
      return detail.progress < 1 ? d.transformerCooling : d.transformerReady
    case "realm":
      return detail.value >= detail.limit
        ? d.realmFull
        : t.detail.count(formatNumber(detail.value), formatNumber(detail.limit))
    case "abyss":
      return t.detail.count(detail.stars, detail.maxStars)
    case "theater": {
      if (detail.acts === 0) return c.notStarted
      const level = detail.level === undefined ? undefined : theaterLevelName(detail.level)
      return [level, c.theaterAct(detail.acts)].filter(Boolean).join(t.detail.separator)
    }
    case "stygian":
      return detail.best ? c.stygianDifficulty(detail.best.difficulty) : c.notStarted
    case "shop":
      return detail.fates
        .map(fate => t.detail.fate(lookup("materials", fate.item).name, fate.bought, fate.limit))
        .join(t.detail.separator)
    case "arRewards":
      return t.detail.arRewards(detail.claimable)
  }
}

/** On hover over what stands: how it is known, or how to have it read. */
export function statusTip(row: TaskRow, now: number, zone: Zone): string | undefined {
  if (row.kind !== "standing") return undefined
  if (row.auto === "notRead") {
    if (row.task === "commissions") return d.commissionsNotRead
    return row.task === "stygian" ? c.stygianMissing : undefined
  }
  const { detail } = row
  switch (detail?.task) {
    case "welkin":
      return [
        d.welkinUntil(serverMonthDay(detail.until, zone)),
        d.welkinGuess(formatTime(nextDailyReset(now, zone))),
      ].join("\n")
    case "realm":
      return detail.perHour === undefined || detail.comfort === undefined
        ? undefined
        : d.realmRateTip(formatNumber(detail.comfort), detail.perHour)
    case "abyss":
    case "theater":
      return detail.stars !== undefined && detail.maxStars
        ? c.stars(detail.stars, detail.maxStars)
        : undefined
    case "stygian":
      return detail.best && c.stygianNote(detail.best.won, detail.best.fights)
  }
}

/** A row's time, only the figure, and what it is in full on hover; none for a row without one. */
export function rowTime(row: TaskRow, now: number): { label: string; tip: string } | undefined {
  const due = rowDue(row)
  if (due !== undefined && isWaiting(row)) {
    if (row.id === "realm") return { label: aboutTime(due - now), tip: realmFullNote(due - now) }
    if (row.id === "expeditions") return { label: formatTime(due), tip: formatDateTime(due) }
    return { label: `${formatMonthDay(due)} ${formatTime(due)}`, tip: formatDateTime(due) }
  }
  // Claimed, the Welkin Moon has its days left to say, not the reset.
  if (row.id === "welkin" && row.done) return undefined
  const at = rowCountdown(row)
  if (at !== undefined) return { label: formatCountdown(at - now), tip: formatDateTime(at) }
  return due === undefined
    ? undefined
    : { label: t.times.rest(formatTime(due)), tip: formatDateTime(due) }
}

/** A time counted on at a rate: whole days or hours. */
function aboutTime(ms: number) {
  if (ms < HOUR) return t.times.withinHour
  const hours = Math.round(ms / HOUR)
  return hours >= 24 ? t.times.aboutDays(Math.round(hours / 24)) : t.times.aboutHours(hours)
}

/** How often a task repeats, and whether that counts from the day it was done. */
export function repeatText(task: CustomTask) {
  const every = task.repeat === "days" ? t.repeat.days(task.days) : t.repeat[task.repeat]
  return task.anchor === "done" ? `${every}${t.byDone}` : every
}

const pad = (n: number) => String(n).padStart(2, "0")

/** A game day as a date field holds it: "2026-11-20". */
export function dayInput(day: number) {
  const { year, month, day: date } = gameDayDate(day)
  return `${year}-${pad(month)}-${pad(date)}`
}

/** The game day a date field holds; none when it holds no date. */
export function parseDayInput(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  return gameDayOf(Number(match[1]), Number(match[2]), Number(match[3]))
}
