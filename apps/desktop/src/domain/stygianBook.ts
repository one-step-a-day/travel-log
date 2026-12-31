// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The Stygian Onslaught's records by season: the game's Battle Records Review. */

import type { PickTotal } from "@/domain/abyssStats"
import type { StygianRecord } from "@/domain/account"
import type { GameEvent } from "@/domain/accountTasks"
import {
  allWon,
  currentStygian,
  rankedStygian,
  STYGIAN_MEDALS,
  stygianMedal,
  stygianSummary,
} from "@/domain/challenges"
import type { StygianSeason } from "@/domain/overviewData"

export type ListedSeason = {
  id: number
  /** Its name, dates and enemies; missing for a season the table lacks. */
  season?: StygianSeason
  /** The solo and the co-op record, the better first; never empty. */
  records: StygianRecord[]
  /** The season the snapshot was taken in. */
  current: boolean
}

/**
 * The seasons with a record, the newest first. `seasons` are on the account's server's clock, and
 * `events` the snapshot's: the season it was taken in is the one the overview's card finds.
 */
export function listedSeasons(
  records: readonly StygianRecord[] | undefined,
  seasons: readonly StygianSeason[],
  takenAt: number,
  events?: readonly GameEvent[],
): ListedSeason[] {
  const running = currentStygian(records, seasons, takenAt, events).id
  const played = new Map<number, StygianRecord[]>()
  for (const record of records ?? []) {
    played.set(record.season, [...(played.get(record.season) ?? []), record])
  }
  return [...played]
    .map(([id, of]) => {
      const season = seasons.find(s => s.season === id)
      return { id, season, records: rankedStygian(of), current: id === running }
    })
    .toSorted((a, b) => b.id - a.id)
}

/** A season's better record with its fights won, their time and its medal: the season's highest. */
export function seasonBest({ records }: ListedSeason) {
  const [record] = records
  return (
    record && {
      record,
      ...stygianSummary(record),
      cleared: allWon(record),
      medal: stygianMedal(record),
    }
  )
}

/** How many seasons hold each medal, from the first medal to the last. */
export function medalCounts(listed: readonly ListedSeason[]) {
  const counts = Array.from({ length: STYGIAN_MEDALS }, () => 0)
  for (const season of listed) {
    const medal = seasonBest(season)?.medal
    if (medal !== undefined) counts[medal - 1] = (counts[medal - 1] ?? 0) + 1
  }
  return counts
}

/**
 * The seasons as a whole, by each one's better record: how many have every fight won, the hardest
 * difficulty with every fight won and the fastest such run at it.
 */
export function stygianOverall(listed: readonly ListedSeason[]) {
  const cleared = listed.flatMap(season => {
    const best = seasonBest(season)
    return best?.cleared ? [{ id: season.id, ...best }] : []
  })
  const hardest = Math.max(0, ...cleared.map(({ record }) => record.difficulty))
  const fastest = cleared
    .filter(({ record }) => record.difficulty === hardest)
    .toSorted((a, b) => (a.totalTime ?? 0) - (b.totalTime ?? 0))[0]
  return {
    recorded: listed.length,
    cleared: cleared.length,
    hardest,
    fastest:
      fastest?.totalTime === undefined ? undefined : { id: fastest.id, time: fastest.totalTime },
  }
}

/** How many fights each character was in over every record, and in how many seasons; most first. */
export function fieldedTotals(listed: readonly ListedSeason[]): PickTotal[] {
  const totals = new Map<string, PickTotal>()
  for (const { records } of listed) {
    const seen = new Set<string>()
    for (const key of records.flatMap(record => record.fights.flatMap(fight => fight.team))) {
      const total = totals.get(key) ?? { key, times: 0, periods: 0 }
      total.times++
      if (!seen.has(key)) total.periods++
      seen.add(key)
      totals.set(key, total)
    }
  }
  return [...totals.values()].toSorted(
    (a, b) => b.times - a.times || b.periods - a.periods || a.key.localeCompare(b.key),
  )
}

export const FIGHT_FIGURES = ["strike", "damage"] as const
type FightFigure = (typeof FIGHT_FIGURES)[number]

/** The highest of each fight figure over every record, whose it is and in which season. */
export function fightRecords(listed: readonly ListedSeason[]) {
  return FIGHT_FIGURES.flatMap(name => {
    let top: { name: FightFigure; value: number; by?: string; id: number } | undefined
    // From the oldest, so that the earliest of equal ones holds the record.
    for (const { id, records } of listed.toReversed()) {
      for (const figure of records.flatMap(record => record.fights.flatMap(f => f[name] ?? []))) {
        if (!top || figure.value > top.value) top = { name, ...figure, id }
      }
    }
    return top ?? []
  })
}
