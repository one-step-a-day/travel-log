// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The standing tasks on the to-do card: when each starts over, or comes due, and what the
 * snapshot says of it now. A snapshot from before the period began says the task is not done
 * yet, since its counts are of an earlier period.
 */

import type { Account } from "@/domain/account"
import { allStars, currentAbyss, currentStygian, currentTheater } from "@/domain/challenges"
import { currentCommissions, currentWelkin, projectRealm, transformerState } from "@/domain/daily"
import {
  lastDailyReset,
  lastMonthlyReset,
  lastWeeklyReset,
  nextDailyReset,
  nextMonthlyReset,
  nextWeeklyReset,
  serverZone,
} from "@/domain/gameTime"
import { stygianSeasons } from "@/domain/overviewData"

export const STANDING_TASKS = [
  "commissions",
  "welkin",
  "expeditions",
  "transformer",
  "realm",
  "abyss",
  "theater",
  "stygian",
  "battlePass",
  "reputation",
  "shop",
  "arRewards",
] as const
export type StandingTask = (typeof STANDING_TASKS)[number]

/** Come due by the clock, so only the snapshot tells of them: never ticked by hand. */
const TIMED: readonly StandingTask[] = ["expeditions", "transformer", "realm"]

/** Whether the player may tick the task by hand in place of the snapshot. */
export function isTickable(task: StandingTask) {
  return !TIMED.includes(task)
}

/**
 * What the snapshot says of a task: done or not, waiting for its time, not read (the row is
 * ticked by hand instead), or that exports never tell (by hand only).
 */
export type Auto = "done" | "notDone" | "waiting" | "notRead" | "manual"

/** What a row shows besides done or not; stale counts already start over. */
export type StandingDetail =
  | { task: "commissions"; finished: number; total: number; claimed: boolean }
  | { task: "welkin"; days: number; claimed: boolean; until: number }
  /** Who is out, the first back first. */
  | { task: "expeditions"; out: { character?: string; doneAt: number; done: boolean }[] }
  | { task: "transformer"; progress: number }
  /** `perHour` and `comfort` when the time it is full is counted on at that rate. */
  | { task: "realm"; value: number; limit: number; perHour?: number; comfort?: number }
  | { task: "abyss"; stars: number; maxStars: number }
  | { task: "theater"; level?: number; acts: number; stars?: number; maxStars?: number }
  /** The best record's difficulty and fights won; none while the season is not played. */
  | { task: "stygian"; best?: { difficulty: number; won: number; fights: number } }
  /** The Fates with a monthly limit. */
  | { task: "shop"; fates: { item: string; bought: number; limit: number }[] }
  | { task: "arRewards"; claimable: number }

export type Standing = {
  /** When this period began; a tick by hand counts until the next. */
  start: number
  /** When it ends; none for tasks that never start over by themselves. */
  endsAt?: number
  /** When one waiting comes due, or the next part of one due already in part. */
  dueAt?: number
  /** What a tick by hand counts for in place of `start`, for a period that is not a span of time. */
  key?: string
  auto: Auto
  /** Missing when the snapshot did not have it. */
  detail?: StandingDetail
}

const MAX_AR = 60

const judged = (done: boolean, detail: StandingDetail) =>
  ({ auto: done ? "done" : "notDone", detail }) as const

/**
 * The task at `now`; none when there is nothing to do for it: no Welkin Moon, a challenge between
 * two seasons or whose period no table has, or a timed task the snapshot does not have.
 */
export function standing(
  task: StandingTask,
  account: Account,
  takenAt: number,
  now: number,
): Standing | undefined {
  const zone = serverZone(account.player?.uid)
  const { tasks, endgame } = account
  const today = lastDailyReset(now, zone)
  const daily = { start: today, endsAt: nextDailyReset(now, zone) }
  const weekly = { start: lastWeeklyReset(now, zone), endsAt: nextWeeklyReset(now, zone) }
  switch (task) {
    case "commissions": {
      if (!tasks?.commissions?.total) return { ...daily, auto: "notRead" }
      const { finished, total, claimed } = currentCommissions(tasks.commissions, takenAt, now, zone)
      return { ...daily, ...judged(claimed, { task, finished, total, claimed }) }
    }
    case "welkin": {
      if (!tasks?.welkin) return { ...daily, auto: "notRead" }
      const { days, endsAt, claimedToday } = currentWelkin(tasks.welkin.days, takenAt, now, zone)
      if (days === 0) return undefined
      const detail = { task, days, claimed: claimedToday, until: endsAt } as const
      return { ...daily, ...judged(claimedToday, detail) }
    }
    case "expeditions": {
      if (!tasks?.expeditions) return undefined
      const out = tasks.expeditions
        .map(e => ({ ...e, done: e.doneAt <= now }))
        .sort((a, b) => a.doneAt - b.doneAt)
      const next = out.find(e => !e.done)?.doneAt
      const waiting = out.length > 0 && out.every(e => !e.done)
      return {
        start: today,
        dueAt: next,
        auto: waiting ? "waiting" : "notDone",
        detail: { task, out },
      }
    }
    case "transformer": {
      if (!tasks?.transformer) return undefined
      const { ready, progress } = transformerState(tasks.transformer, now)
      return {
        start: today,
        dueAt: ready ? undefined : tasks.transformer.readyAt,
        auto: ready ? "notDone" : "waiting",
        detail: { task, progress },
      }
    }
    case "realm": {
      const realm = tasks?.realm
      if (!realm?.limit) return undefined
      const { value, fullAt, perHour } = projectRealm(realm, takenAt, now)
      const rate = fullAt === undefined ? {} : { perHour, comfort: realm.comfort }
      const full = value >= realm.limit
      return {
        start: today,
        dueAt: full ? undefined : fullAt,
        auto: full ? "notDone" : "waiting",
        detail: { task, value, limit: realm.limit, ...rate },
      }
    }
    case "abyss": {
      const period = currentAbyss(tasks?.abyss, now, zone)
      if (!period) return undefined
      const span = { start: period.start, endsAt: period.end }
      if (!tasks?.abyss) return { ...span, auto: "notRead" }
      const { maxStars } = tasks.abyss
      const stars = period.record?.stars ?? 0
      return { ...span, ...judged(allStars(stars, maxStars), { task, stars, maxStars }) }
    }
    case "theater": {
      const season = currentTheater(endgame?.theater, now, zone)
      if (!season) return undefined
      const span = { start: season.start, endsAt: season.end }
      if (!endgame?.theater) return { ...span, auto: "notRead" }
      const { level, acts, stars, maxStars } = season.record ?? { acts: 0 }
      return {
        ...span,
        ...judged(allStars(stars, maxStars), { task, level, acts, stars, maxStars }),
      }
    }
    case "stygian": {
      const { begin, end, record, cleared } = currentStygian(
        endgame?.stygian,
        stygianSeasons(zone),
        now,
        account.events,
      )
      // Between two seasons only the next one's opening is given.
      if (begin === undefined) return undefined
      const span = { start: begin, endsAt: end }
      if (!endgame?.stygian) return { ...span, auto: "notRead" }
      const best = record && {
        difficulty: record.difficulty,
        won: record.fights.filter(fight => fight.done).length,
        fights: record.fights.length,
      }
      return { ...span, ...judged(cleared, { task, best }) }
    }
    case "battlePass":
    case "reputation":
      return { ...weekly, auto: "manual" }
    case "shop": {
      const start = lastMonthlyReset(now, zone)
      const span = { start, endsAt: nextMonthlyReset(now, zone) }
      const shop = tasks?.bargains
      const fates = shop?.fates.flatMap(({ item, bought, limit }) =>
        limit ? [{ item, bought: shop.at >= start ? bought : 0, limit }] : [],
      )
      if (!fates?.length) return { ...span, auto: "notRead" }
      const done = fates.every(fate => fate.bought >= fate.limit)
      return { ...span, ...judged(done, { task, fates }) }
    }
    case "arRewards": {
      const ar = account.player?.ar
      // A new rank brings a new reward, so a tick lasts till the rank goes up; without a rank it
      // lasts the game day.
      const span = { start: today, key: ar === undefined ? undefined : `ar${ar}` }
      const claimed = tasks?.arRewards
      if (!claimed || ar === undefined) return { ...span, auto: "notRead" }
      const taken = new Set(claimed)
      let claimable = 0
      // Every rank from 2 has a reward.
      for (let rank = 2; rank <= Math.min(ar, MAX_AR); rank++) if (!taken.has(rank)) claimable++
      return { ...span, ...judged(claimable === 0, { task, claimable }) }
    }
  }
}
