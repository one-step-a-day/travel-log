// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type ArtifactMarks, type SubstatMark, weightedStats } from "@/domain/artifactMark"
import type { Artifact } from "@/domain/good"
import { rollHistory } from "@/domain/rolls"

/**
 * How often a stat was rolled, by miao-plugin's count (`estimated`) where a piece has no record of
 * it, and the rolls times its weight.
 */
export type Rolls = { count: number; estimated: boolean; effective: number }
/** `rolls` is undefined for a stat only a main stat can be. */
export type RollRow = { key: string; weight: number; rolls?: Rolls }

const MAIN_ONLY = /_dmg_$|^heal_$/

/** Every stat that counts or was rolled, with its rolls over the pieces, the heaviest first. */
export function rollRows(
  characterKey: string,
  marks: ArtifactMarks,
  pieces: readonly Artifact[],
): RollRow[] {
  const rows = new Map<string, RollRow>()
  for (const { key, weight } of weightedStats(marks.rules, characterKey)) {
    const rolls = { count: 0, estimated: false, effective: 0 }
    rows.set(key, MAIN_ONLY.test(key) ? { key, weight } : { key, weight, rolls })
  }
  for (const piece of pieces) {
    const history = rollHistory(piece)
    const mark = marks.pieces.find(mark => mark.slotKey === piece.slotKey)
    mark?.substats.forEach(({ key, weight, rolls, effective }, index) => {
      const exact = history?.[index]?.length
      const before = rows.get(key)?.rolls
      rows.set(key, {
        key,
        weight,
        rolls: {
          count: (before?.count ?? 0) + (exact ?? rolls),
          estimated: (before?.estimated ?? false) || exact === undefined,
          effective: (before?.effective ?? 0) + effective,
        },
      })
    })
  }
  return [...rows.values()].sort(
    (a, b) => b.weight - a.weight || (b.rolls?.count ?? 0) - (a.rolls?.count ?? 0),
  )
}

/** The rows' rolls added up. */
export function sumRolls(rows: readonly RollRow[]): Rolls {
  const rolled = rows.flatMap(row => row.rolls ?? [])
  return {
    count: rolled.reduce((sum, rolls) => sum + rolls.count, 0),
    estimated: rolled.some(rolls => rolls.estimated),
    effective: rolled.reduce((sum, rolls) => sum + rolls.effective, 0),
  }
}

/** How many rolls, "≈" before a count that is not from the pieces' records. */
export const countText = ({ count, estimated }: Pick<Rolls, "count" | "estimated">) =>
  estimated ? `≈${count.toFixed(1)}` : String(count)

/** A substat's rolls by miao-plugin's count, or 0 when its stat has no weight. */
export function scoredRolls(mark: SubstatMark | undefined) {
  if (!mark) return undefined
  return mark.points > 0 ? mark.rolls : 0
}

/** The stats the effective rolls are told apart by, in the order they are drawn. */
export const ROLL_FAMILIES = [
  "hp",
  "atk",
  "def",
  "eleMas",
  "critRate_",
  "critDMG_",
  "enerRech_",
] as const
export type RollFamily = (typeof ROLL_FAMILIES)[number]

/**
 * The effective rolls of each stat that has some, flat and percentage HP, ATK and DEF as one, and
 * what is left of all the rolls.
 */
export function rollShares(rows: readonly RollRow[]) {
  const amountOf = (family: RollFamily) =>
    rows.reduce(
      (sum, { key, rolls }) =>
        key === family || key === `${family}_` ? sum + (rolls?.effective ?? 0) : sum,
      0,
    )
  const shares = ROLL_FAMILIES.map(key => ({ key, amount: amountOf(key) })).filter(
    ({ amount }) => amount >= 0.05,
  )
  const { count, effective } = sumRolls(rows)
  return { shares, rest: Math.max(count - effective, 0) }
}
