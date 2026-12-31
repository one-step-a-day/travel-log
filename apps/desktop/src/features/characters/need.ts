// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "@/domain/account"
import { materialData } from "@/domain/names"
import { planCards } from "@/domain/plan"
import {
  type CharacterState,
  compareStages,
  isExp,
  isPlannable,
  type Line,
  plannerBag,
  TALENTS,
  type Talent,
} from "@/domain/planner"

/** Fully raised: level 90 and talents 10; the levels past 90 are not counted. */
const FULL: CharacterState = {
  stage: { level: 90, phase: 6 },
  talents: { auto: 10, skill: 10, burst: 10 },
}

/** The level or a talent still to raise, and of how many materials the bag has too few for it alone. */
export type NeedRow = { of: "level" | Talent; from: number; to: number; short: number }

export type Need = {
  rows: NeedRow[]
  /** The materials of all rows together, in the order shown. */
  lines: Line[]
  /** Whether the snapshot has the bag; without it nothing is said to be short. */
  bagRead: boolean
}

/**
 * What raising a character all the way still takes, against the whole bag, whatever the plan has
 * promised to others; undefined for a character the planner has no costs for.
 */
export function needOf(account: Account, key: string): Need | undefined {
  if (!isPlannable("character", key)) return undefined
  // Nobody's bag is empty: such a list was not in the file.
  const bagRead = account.materials.size > 0
  const bag = plannerBag(account.materials)
  const cardTo = (to: CharacterState) =>
    planCards({ goals: [{ id: key, kind: "character", key, to }], focus: "ready" }, account, bag)[0]
  const card = cardTo(FULL)
  if (!card) return undefined
  const { from, lines } = card
  const shortTo = (to: CharacterState) =>
    bagRead ? (cardTo(to)?.lines.filter(line => line.have < line.need).length ?? 0) : 0

  const rows: NeedRow[] = []
  if (compareStages(from.stage, FULL.stage) < 0) {
    const short = shortTo({ ...from, stage: FULL.stage })
    rows.push({ of: "level", from: from.stage.level, to: FULL.stage.level, short })
  }
  for (const talent of TALENTS) {
    const to = FULL.talents[talent]
    if (from.talents[talent] >= to) continue
    const short = shortTo({ ...from, talents: { ...from.talents, [talent]: to } })
    rows.push({ of: talent, from: from.talents[talent], to, short })
  }
  return { rows, lines: lines.toSorted(byKind), bagRead }
}

/** The game's type number of the talent books and the crown. */
const TALENT_BOOKS = 5

/** What talents take first, then by the game's types, the highest tier first; EXP and Mora last. */
function byKind(a: Line, b: Line) {
  const [x, y] = [materialData(a.key), materialData(b.key)]
  const rank = (key: string, type = 999) =>
    key === "Mora" ? 1e4 : isExp(key) ? 1e3 : type === TALENT_BOOKS ? 0 : type
  return rank(a.key, x.typeOrder) - rank(b.key, y.typeOrder) || (y.rarity ?? 0) - (x.rarity ?? 0)
}
