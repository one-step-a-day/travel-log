// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { PoolSummary } from "@/domain/wishes"
import { featuredRate, RADIANCE_MAX, radianceRate } from "@/domain/wishOdds"
import { text } from "@/i18n"
import { itemView } from "./items"

const a = text.wishes.archive

/** The runs the sequence and the bars show at a time. */
export const PAGE_SIZE = 12

type Ranked = { rank: number }

/** The wishes since the last of exactly this rank, as each pull's own `pity` counts them. */
export function ongoingInterval(pulls: readonly Ranked[], rank: number): number {
  return pulls.length - 1 - pulls.findLastIndex(pull => pull.rank === rank)
}

export type Fragment<T> = { start: number; end: number; terminal?: T }

/** The pulls, oldest first, cut into runs that each end in one of the top rank; the current run first. */
export function presentPool<T extends Ranked>(pulls: readonly T[], top = 5): PoolPresentation<T> {
  const fragments: Fragment<T>[] = []
  let start = 0
  let scale = 0
  for (const [i, pull] of pulls.entries()) {
    if (pull.rank < top) continue
    fragments.push({ start, end: i + 1, terminal: pull })
    scale = Math.max(scale, i + 1 - start)
    start = i + 1
  }
  // Include the in-progress run, even right after one of the top rank.
  if (pulls.length) {
    fragments.push({ start, end: pulls.length })
    scale = Math.max(scale, pulls.length - start)
  }
  return { fragments: fragments.reverse(), scale }
}
export type PoolPresentation<T> = { fragments: Fragment<T>[]; scale: number }

/**
 * What Capturing Radiance's counter comes to, known or with each value's
 * chance: its likeliest value and every one it may have, likeliest first; the
 * chance a 50/50 is won by Capturing Radiance outright, `exact` where every
 * value gives the same; the chance its five-star is the featured one; and for
 * each of the counter's steps the chance it has got that far: 1 and 0 where
 * every value agrees, whatever the chances add up to.
 */
export function readRadiance(radiance: number | readonly number[]) {
  const odds =
    typeof radiance === "number"
      ? Array.from({ length: RADIANCE_MAX + 1 }, (_, count) => Number(count === radiance))
      : radiance
  const mean = (of: (count: number) => number) =>
    odds.reduce((sum, share, count) => sum + share * of(count), 0)
  const values = odds
    .flatMap((share, count) => (share > 0 ? [{ count, share }] : []))
    .sort((a, b) => b.share - a.share)
  const counts = values.map(value => value.count)
  const least = Math.min(...counts)
  const most = Math.max(...counts)
  return {
    counter: values[0]?.count ?? 0,
    values,
    trigger: mean(radianceRate),
    exact: new Set(values.map(value => radianceRate(value.count))).size === 1,
    featured: mean(featuredRate),
    reach: Array.from({ length: RADIANCE_MAX }, (_, step) =>
      step >= most ? 0 : step < least ? 1 : mean(count => Number(count > step)),
    ),
  }
}

/**
 * The character banner's Capturing Radiance as its badge shows it, with the
 * five-stars the counter hangs on; nothing before any record.
 */
export function presentRadiance(pool: PoolSummary) {
  if (!pool.total) return undefined
  return {
    ...readRadiance(pool.radianceOdds),
    guaranteed: pool.guaranteed,
    startOpen: pool.radianceStartOpen,
    open: pool.radianceOpen.map(pull => ({
      ...itemView(pull.itemId, pull.name),
      id: pull.id,
      time: pull.time,
      maybe: pull.maybe ?? 0,
      /** Without an official record it cannot be spoken for yet. */
      live: !!pull.live,
    })),
  }
}
export type Radiance = NonNullable<ReturnType<typeof presentRadiance>>

/** The counter out of its limit, with a question mark while it is only the likeliest value. */
export function radianceCount(value: Pick<Radiance, "counter" | "values">) {
  return `${value.counter}/${RADIANCE_MAX}${value.values.length > 1 ? "?" : ""}`
}

/** A chance of the counter's in a few characters: an estimate where the counter leaves it open. */
const chanceText = (chance: number, exact: boolean) =>
  exact ? `${Math.round(chance * 1000) / 10}%` : a.about(chance)

/** The chance the next 50/50 is won by Capturing Radiance outright; in a word when it is certain. */
export const radianceChance = (value: Pick<Radiance, "trigger" | "exact">) =>
  value.trigger === 1 ? a.certain : chanceText(value.trigger, value.exact)

/** The chance the next 50/50's five-star is the featured one. */
export const featuredChance = (value: Pick<Radiance, "featured" | "exact">) =>
  chanceText(value.featured, value.exact)

/** How strong the badge reads, 0 to 4: no chance, the chances at 6, 7 and 8, and certain. */
export function radianceLevel(trigger: number) {
  if (trigger === 0) return 0
  if (trigger === 1) return 4
  return trigger < 0.03 ? 1 : trigger < 0.15 ? 2 : 3
}
