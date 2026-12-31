// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * What each stat makes of the number a character is geared by: every stat's part in it, and in what
 * a change of pieces adds, by the Shapley value. The parts always add up to the whole.
 */

import { LIMIT_STATS } from "./gear"
import {
  bareStart,
  type Judge,
  type PointStat,
  type Sets,
  type Sum,
  setsOf,
  statPlaces,
  sumWith,
} from "./gearJudge"
import type { Artifact } from "./good"

/** Where a part comes from: what the character does with nothing, a stat, or the sets in battle. */
export type ShareKey = "base" | PointStat | "sets"
export type Share = { key: ShareKey; amount: number }

/** The parts of what a character does, in the reading's own unit: the entry's, or points. */
export type Makeup = {
  /** With the pieces worn. */
  now: Share[]
  /** With those suggested or tried, where they are others. */
  next?: Share[]
  /** Those of the difference between the two. */
  change?: Share[]
}

/** A stat closer than this to another is the same but for rounding. */
const SAME = 1e-6

/**
 * Splits what `count` steps add together into what each adds, averaged over every order of taking
 * them. `numberOf` tells the number with the steps whose bits are set taken.
 */
function split(count: number, numberOf: (taken: number) => number): number[] {
  const values = Float64Array.from({ length: 2 ** count }, (_, taken) => numberOf(taken))
  // How often a step comes right after a given lot of others, by how many those are.
  const weights = [1 / count]
  for (let size = 1; size < count; size++) {
    weights.push(((weights[size - 1] ?? 0) * size) / (count - size))
  }
  const sizeOf = (taken: number): number => (taken ? (taken & 1) + sizeOf(taken >> 1) : 0)
  return Array.from({ length: count }, (_, step) => {
    const bit = 1 << step
    let share = 0
    for (let taken = 0; taken < values.length; taken++) {
      if (taken & bit) continue
      const more = (values[taken | bit] ?? 0) - (values[taken] ?? 0)
      share += more * (weights[sizeOf(taken)] ?? 0)
    }
    return share
  })
}

type State = { sum: Sum; sets: Sets }

/** What each stat that differs, and the sets if they do, add from one state to the other. */
function between(judge: Judge, from: State, to: State): Share[] {
  const differs = (at: number) => Math.abs((to.sum[at] ?? 0) - (from.sum[at] ?? 0)) > SAME
  const stats = LIMIT_STATS.filter(stat => statPlaces(stat).some(differs))
  const keys: ShareKey[] = [...stats]
  if (from.sets.join() !== to.sets.join()) keys.push("sets")
  const amounts = split(keys.length, taken => {
    const sum = Float64Array.from(from.sum)
    for (const [step, stat] of stats.entries()) {
      if (taken & (1 << step)) for (const at of statPlaces(stat)) sum[at] = to.sum[at] ?? 0
    }
    return judge.value(sum, taken & (1 << stats.length) ? to.sets : from.sets)
  })
  return keys.map((key, step) => ({ key, amount: amounts[step] ?? 0 }))
}

const stateOf = (judge: Judge, pieces: readonly Artifact[]): State => {
  const sets = setsOf(pieces)
  return { sum: sumWith(judge, pieces, sets), sets }
}

const pointsOf = (judge: Judge, pieces: readonly Artifact[]) => {
  const { sum, sets } = stateOf(judge, pieces)
  return judge.pointsBy?.(pieces, sum, sets)
}

/** The parts of what a character does with these pieces. */
export function sharesOf(judge: Judge, pieces: readonly Artifact[]): Share[] {
  const points = pointsOf(judge, pieces)
  if (points) return [...points].map(([key, amount]) => ({ key, amount }))
  const bare: State = { sum: bareStart(judge), sets: [] }
  const base: Share = { key: "base", amount: judge.value(bare.sum, bare.sets) }
  return [base, ...between(judge, bare, stateOf(judge, pieces))]
}

/** The parts of what changing one lot of pieces for the other adds. */
export function changeShares(
  judge: Judge,
  from: readonly Artifact[],
  to: readonly Artifact[],
): Share[] {
  const [before, after] = [pointsOf(judge, from), pointsOf(judge, to)]
  if (!before || !after) return between(judge, stateOf(judge, from), stateOf(judge, to))
  return [...new Set([...before.keys(), ...after.keys()])].map(key => ({
    key,
    amount: (after.get(key) ?? 0) - (before.get(key) ?? 0),
  }))
}

export function makeupOf(
  judge: Judge,
  worn: readonly Artifact[],
  five: readonly Artifact[],
): Makeup {
  const now = sharesOf(judge, worn)
  if (five.length === worn.length && five.every(piece => worn.includes(piece))) return { now }
  return { now, next: sharesOf(judge, five), change: changeShares(judge, worn, five) }
}
