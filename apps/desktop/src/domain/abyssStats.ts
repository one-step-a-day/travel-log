// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** What the Spiral Abyss record book says across its periods. */

import { ABYSS_STARS, type ListedPeriod } from "@/domain/abyssBook"
import { ABYSS_FIGURES, type AbyssFigure, type AbyssPeriod } from "@/domain/account"

/** A listed period the record book has. */
export type Recorded = ListedPeriod & { record: AbyssPeriod }

/** The periods the record book has, the oldest first. */
export function recordedPeriods(periods: readonly ListedPeriod[]): Recorded[] {
  return periods
    .flatMap(period => (period.record ? [{ ...period, record: period.record }] : []))
    .toSorted((a, b) => a.id - b.id)
}

/**
 * How many periods are recorded, how many of them had every star, the longest run of such ones
 * that follow each other, and the stars of a period on average. The period the snapshot was taken
 * in counts as any other, with the stars it has so far.
 */
export function starSummary(book: readonly Recorded[]) {
  let streak = 0
  let run = 0
  book.forEach((period, i) => {
    const follows = i > 0 && book[i - 1]?.id === period.id - 1
    run = period.stars < ABYSS_STARS ? 0 : follows ? run + 1 : 1
    streak = Math.max(streak, run)
  })
  const stars = book.reduce((sum, period) => sum + period.stars, 0)
  return {
    recorded: book.length,
    full: book.filter(period => period.stars >= ABYSS_STARS).length,
    streak,
    average: book.length > 0 ? stars / book.length : 0,
  }
}

export type PickTotal = {
  key: string
  /** Times fielded in the periods that list the character. */
  times: number
  /** In how many periods the character was among those fielded most. */
  periods: number
}

/** Every character the periods list as fielded most, the most fielded first. */
export function pickTotals(book: readonly Recorded[]): PickTotal[] {
  const totals = new Map<string, PickTotal>()
  for (const { record } of book) {
    const seen = new Set<string>()
    for (const { key, times } of record.picked) {
      const total = totals.get(key) ?? { key, times: 0, periods: 0 }
      total.times += times
      if (!seen.has(key)) total.periods++
      seen.add(key)
      totals.set(key, total)
    }
  }
  return [...totals.values()].sort(
    (a, b) => b.times - a.times || b.periods - a.periods || a.key.localeCompare(b.key),
  )
}

export type FigureRecord = { value: number; by?: string; period: Recorded }

/** The highest of each figure and the period it is of: the earliest, where periods tie. */
export function figureRecords(book: readonly Recorded[]) {
  const best: Partial<Record<AbyssFigure, FigureRecord>> = {}
  for (const period of book) {
    for (const name of ABYSS_FIGURES) {
      const figure = period.record.figures[name]
      if (figure && figure.value > (best[name]?.value ?? Number.NEGATIVE_INFINITY)) {
        best[name] = { ...figure, period }
      }
    }
  }
  return best
}

/**
 * Where a period's figure stands among the periods that have it: 1 is the highest, and periods
 * that tie share a place. None where the period lacks the figure.
 */
export function figureRank(book: readonly Recorded[], name: AbyssFigure, id: number) {
  const values = book.flatMap(period => period.record.figures[name]?.value ?? [])
  const own = book.find(period => period.id === id)?.record.figures[name]?.value
  if (own === undefined) return undefined
  return { rank: 1 + values.filter(value => value > own).length, of: values.length }
}

/** The recorded period before `id`, by which a period's change is told; none for the oldest. */
export function periodBefore(book: readonly Recorded[], id: number) {
  return book.findLast(period => period.id < id)
}

/** The highest of each figure the periods have, in the game's order. */
export function heldRecords(book: readonly Recorded[]) {
  const records = figureRecords(book)
  return ABYSS_FIGURES.flatMap(name => {
    const record = records[name]
    return record ? [{ name, ...record }] : []
  })
}
