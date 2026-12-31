// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Today's resin shared among what to spend it on, first to last. A claim at a domain or a blossom
 * takes 20 Original Resin for one share of the drops, 40 for two, or one Condensed Resin for
 * three; the bosses take Original Resin alone.
 */

import type { FarmNeed } from "@/domain/farm"
import type { BurstMode } from "@/domain/resinPlan"

const SHARE = 20
const WORLD_BOSS = 40
const WEEKLY = { half: 30, full: 60 }
/** The resin a day the burst's 1200 prestige takes. */
const PRESTIGE_A_DAY = 120

/** What resin left once the plan has its own goes to. */
export const REST_USES = ["none", "artifacts", "mora", "exp"] as const
export type RestUse = (typeof REST_USES)[number]

export type ResinPrefs = {
  /** Whether Condensed Resin is spent too. */
  condensed: boolean
  /** Whether the week's half-price claims left are used up on any weekly boss. */
  allHalves: boolean
  /** Whether the weekly bosses the plan needs are fought at full price as well. */
  fullPrice: boolean
  rest: RestUse
  burst: BurstMode
}

export type Purse = { resin: number; condensed: number }

/** What a row takes: how many claims, and what they cost. */
type Cost = Purse & { claims: number; half?: boolean }
const NOTHING: Cost = { claims: 0, condensed: 0, resin: 0 }

export type ResinRow = Cost & {
  id: string
  kind: FarmNeed["kind"] | "burst" | "prestige" | "anyBoss" | Exclude<RestUse, "none">
  /** What of the plan it is for; none for the burst, any weekly boss and the rest. */
  need?: FarmNeed
  /** Whether it is what is left over. */
  rest?: boolean
  /** The claims in all, about, when today's do not cover them. */
  total?: number
}

export type ResinDay = {
  /** What today's resin goes to, in order. */
  today: ResinRow[]
  /** What it does not reach, each with all it takes. */
  later: ResinRow[]
  /** What is left; nothing when what there is is not known. */
  left?: Purse
}

type Terms = {
  /** What there is to spend today; none when it was not read. */
  purse?: Purse
  /** The weekly bosses' half-price claims left; none when not read, which leaves the week's. */
  halves: number | undefined
  /** The week's half-price claims. */
  weekHalves: number
  /** Whether the Stygian Onslaught burst runs. */
  burst: boolean
  prefs: ResinPrefs
}

/** Claims at a domain or a blossom for `shares`, as many as `purse` pays for. */
function claimShares(shares: number, purse: Purse): Cost {
  let condensed = Math.min(purse.condensed, Math.floor(shares / 3))
  let left = shares - condensed * 3
  // What is over a Condensed Resin's three goes on Original Resin, or on one more without enough.
  if (left > 0 && left < 3 && condensed < purse.condensed && purse.resin < left * SHARE) {
    condensed += 1
    left = 0
  }
  const paid = Math.min(left, Math.floor(purse.resin / SHARE))
  return { claims: condensed + Math.ceil(paid / 2), condensed, resin: paid * SHARE }
}

/** What all of `need` takes with no Condensed Resin; a weekly boss's is one claim, this week's. */
function wholeCost({ kind, runs }: FarmNeed, half: boolean): Cost {
  if (kind === "weeklyBoss") {
    return { claims: 1, condensed: 0, resin: half ? WEEKLY.half : WEEKLY.full, half }
  }
  if (kind === "worldBoss" || kind === "gem") {
    return { claims: runs, condensed: 0, resin: runs * WORLD_BOSS }
  }
  return { claims: Math.ceil(runs / 2), condensed: 0, resin: runs * SHARE }
}

/** What `purse` pays for of `need` today, and how many claims it takes in all when that is more. */
function costToday(need: FarmNeed, purse: Purse, half: boolean): Cost & { total?: number } {
  const { kind, runs } = need
  if (kind === "weeklyBoss") {
    const cost = wholeCost(need, half)
    if (cost.resin > purse.resin) return NOTHING
    return { ...cost, total: runs > 1 ? runs : undefined }
  }
  if (kind === "worldBoss" || kind === "gem") {
    const claims = Math.min(runs, Math.floor(purse.resin / WORLD_BOSS))
    const total = runs > claims ? runs : undefined
    return { claims, condensed: 0, resin: claims * WORLD_BOSS, total }
  }
  const cost = claimShares(runs, purse)
  const left = Math.max(0, runs - cost.condensed * 3 - cost.resin / SHARE)
  return { ...cost, total: left > 0 ? cost.claims + Math.ceil(left / 2) : undefined }
}

/** The day's resin shared among `needs`, in their order, both as farmNeeds gives them. */
export function shareResin(
  { needs, afterWeekly }: { needs: readonly FarmNeed[]; afterWeekly: number },
  terms: Terms,
): ResinDay {
  const { prefs, weekHalves } = terms
  const left = terms.purse && {
    resin: terms.purse.resin,
    condensed: prefs.condensed ? terms.purse.condensed : 0,
  }
  let halves = terms.halves ?? weekHalves
  const today: ResinRow[] = []
  const later: ResinRow[] = []
  const take = (row: ResinRow) => {
    if (!left || row.claims === 0) return false
    left.resin -= row.resin
    left.condensed -= row.condensed
    today.push(row)
    return true
  }

  const allBurst = terms.burst && prefs.burst === "all"
  if (allBurst) {
    const cost = left ? claimShares(Number.MAX_SAFE_INTEGER, left) : NOTHING
    const row: ResinRow = { id: "burst", kind: "burst", ...cost }
    if (!take(row)) later.push(row)
  } else if (terms.burst) {
    const shares = PRESTIGE_A_DAY / SHARE
    const cost = left ? claimShares(shares, { resin: left.resin, condensed: 0 }) : NOTHING
    const row = { id: "prestige", kind: "prestige" } as const
    if (!take({ ...row, ...cost })) {
      later.push({ ...row, claims: shares / 2, condensed: 0, resin: PRESTIGE_A_DAY })
    }
  }

  /** Any weekly boss, for the half-price claims the plan leaves: known ones only. */
  const anyBoss = () => {
    if (!prefs.allHalves || terms.halves === undefined || halves === 0 || allBurst) return
    const claims = left ? Math.min(halves, Math.floor(left.resin / WEEKLY.half)) : 0
    const row = { id: "anyBoss", kind: "anyBoss", condensed: 0, half: true } as const
    const total = claims < halves ? halves : undefined
    if (take({ ...row, claims, resin: claims * WEEKLY.half, total })) return
    later.push({ ...row, claims: halves, resin: halves * WEEKLY.half })
  }

  needs.forEach((need, i) => {
    if (i === afterWeekly) anyBoss()
    const weekly = need.kind === "weeklyBoss"
    const half = weekly && halves > 0
    if (weekly && !half && !prefs.fullPrice) return
    const { id, kind } = need
    const cost = left && !allBurst ? costToday(need, left, half) : undefined
    if (!cost || !take({ id, kind, need, ...cost })) {
      later.push({ id, kind, need, ...wholeCost(need, half) })
    }
    if (half) halves -= 1
  })
  if (afterWeekly >= needs.length) anyBoss()

  // Of the plan alone; a weekly boss's other claims are for the weeks after.
  const done =
    later.every(row => !row.need) &&
    today.every(row => !row.need || !row.total || row.kind === "weeklyBoss")
  if (left && done && prefs.rest !== "none") {
    const cost = claimShares(Number.MAX_SAFE_INTEGER, left)
    take({ id: "rest", kind: prefs.rest, rest: true, ...cost })
  }
  return { today, later, left }
}
