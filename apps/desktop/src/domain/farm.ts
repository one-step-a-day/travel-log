// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * What of the plan's short materials resin buys today, a source at a time, in the order the
 * player spends it: what closes tomorrow before what stays open, the weekly bosses first on
 * Sunday, their last day.
 */

import { familyOptions, isUnknown } from "@/domain/customCharacter"
import { weaponFamilyOptions } from "@/domain/customWeapon"
import { planner as data } from "@/domain/gameData"
import type { Card, Goal, MaterialTotal } from "@/domain/plan"
import { type DomainDay, openGroup, openOn } from "@/domain/planner"
import {
  estimateResin,
  type ResinTerms,
  resinSourceOf,
  runsFor,
  weeklyBossOf,
  weeklyRuns,
  whole,
} from "@/domain/resinEstimate"

const SUNDAY = 6

/** The kinds of place a material comes from; an ascension gem comes from the world bosses too. */
export type FarmKind = "weeklyBoss" | "book" | "weapon" | "worldBoss" | "gem" | "exp" | "mora"

/** One place's materials the plan is short of: a boss's, a domain series' tiers, or one alone. */
export type FarmNeed = {
  /** The series' lowest tier, the boss's first drop, or the material. */
  id: string
  kind: FarmKind
  /** Those short, as the plan lists them. */
  totals: MaterialTotal[]
  /** The goals short of them, in the plan's order. */
  goals: Goal[]
  /**
   * How many claims make up what is short, on average: of 20 resin at domains and blossoms. A
   * gem's is not known, so it is one.
   */
  runs: number
}

const FAMILIES = new Map(
  [...familyOptions("book"), ...weaponFamilyOptions("weapon"), ...familyOptions("gem")].flatMap(
    family => family.map(key => [key, family] as const),
  ),
)

/** Every tier of a series, the lowest first; the material alone when it has none. */
export function seriesOf(key: string): readonly string[] {
  return FAMILIES.get(key) ?? [key]
}
const GEMS = new Set(familyOptions("gem").flat())

/** Every weekly boss's drops, a boss at a time. */
const WEEKLY_DROPS = data.convert.weekly.map(boss => boss.members)
export const WEEKLY_KEYS = WEEKLY_DROPS.flat()

/** What tells a weekly boss apart: its first drop. */
const bossId = (drops: readonly string[] | undefined) => drops?.[0] ?? ""

/**
 * The weekly bosses claimed since the first of `history`, WEEKLY_KEYS' counts oldest first: one's
 * three drops together went up. Converting them into each other leaves that sum as it is, and
 * raising talents only lowers it.
 */
export function claimedBosses(history: readonly (readonly number[])[]): Set<string> {
  let from = 0
  return new Set(
    WEEKLY_DROPS.filter(drops => {
      const start = from
      from += drops.length
      const sums = history.map(counts =>
        counts.slice(start, start + drops.length).reduce((sum, n) => sum + n, 0),
      )
      return sums.some((sum, i) => sum > (sums[i - 1] ?? sum))
    }).map(bossId),
  )
}

function idOf(kind: FarmKind, key: string) {
  if (kind === "weeklyBoss") return bossId(WEEKLY_DROPS[weeklyBossOf(key) ?? -1])
  return seriesOf(key)[0] ?? key
}

function runsOf({ kind, totals }: FarmNeed, estimated: ReadonlyMap<string, number>, terms: Terms) {
  if (kind === "gem") return 1
  if (kind === "exp" || kind === "mora") return estimated.get(kind) ?? 0
  const short = totals.map(total => total.need - total.have)
  if (kind === "weeklyBoss") return weeklyRuns(short, terms)
  return whole(
    totals.reduce(
      (sum, { key }, i) => sum + runsFor(kind, key, short[i] ?? 0, terms.worldLevel),
      0,
    ),
  )
}

type Terms = ResinTerms & {
  today: DomainDay
  tomorrow: DomainDay
  /** The weekly bosses claimed this week, as claimedBosses gives them. */
  claimed: ReadonlySet<string>
}

/** When the weekly bosses come in the day, of turnOf's: first on Sunday, their last day. */
const weeklyTurn = (day: DomainDay) => (day.weekday === SUNDAY ? 0 : 2)

/** Where a need comes in the day: the lower the earlier. */
function turnOf({ kind, totals }: FarmNeed, { today, tomorrow }: Terms) {
  if (kind === "weeklyBoss") return weeklyTurn(today)
  if (kind !== "book" && kind !== "weapon") return 4
  const group = openGroup(totals[0]?.key ?? "")
  return group !== undefined && openOn(group, tomorrow) ? 3 : 1
}

/** Among alike ones of a goal, as its card lists them: EXP and Mora last. */
const KIND_ORDER: readonly FarmKind[] = ["worldBoss", "gem", "exp", "mora"]

/**
 * What to spend today's resin on, first to last; alike ones by the first card short of them.
 * Left out: the domains closed today, the weekly bosses claimed already, what the planner's
 * settings leave out of the estimate, and a gem every goal of which is short of a boss's drop,
 * as that boss gives it. `afterWeekly` is where a weekly boss the plan does not need would come:
 * after those it does.
 */
export function farmNeeds(
  cards: readonly Pick<Card, "goal" | "lines">[],
  totals: ReadonlyMap<string, MaterialTotal>,
  terms: Terms,
) {
  const skips = new Set(terms.skips)
  /** The goals with a line of `need` they have too little for, in card order. */
  const goalsOf = (need: FarmNeed) => {
    const keys = new Set(need.totals.map(total => total.key))
    return cards
      .filter(card => card.lines.some(line => keys.has(line.key) && line.have < line.need))
      .map(card => card.goal)
  }
  const needs = new Map<string, FarmNeed>()
  for (const total of totals.values()) {
    const { key } = total
    if (isUnknown(key) || total.have >= total.need) continue
    const kind = GEMS.has(key) ? "gem" : resinSourceOf(key)
    if (!kind) continue
    const domain = kind === "book" || kind === "weapon"
    if (domain && skips.has("domain")) continue
    if ((kind === "worldBoss" || kind === "gem") && skips.has("worldBoss")) continue
    const group = openGroup(key)
    if (domain && (group === undefined || !openOn(group, terms.today))) continue
    const id = idOf(kind, key)
    if (kind === "weeklyBoss" && terms.claimed.has(id)) continue
    const need = needs.get(id) ?? { id, kind, totals: [], goals: [], runs: 0 }
    need.totals.push(total)
    needs.set(id, need)
  }
  const estimated = new Map(
    estimateResin(totals.values(), terms).rows.map(row => [row.source as string, row.runs]),
  )
  const all = [...needs.values()].map(need => ({ ...need, goals: goalsOf(need) }))
  const place = new Map(cards.map((card, i) => [card.goal, i]))
  const first = ({ goals: [goal] }: FarmNeed) => (goal && place.get(goal)) ?? cards.length
  const farmed = new Set(all.flatMap(need => (need.kind === "worldBoss" ? need.goals : [])))
  const ordered = all
    .filter(need => need.kind !== "gem" || !need.goals.every(goal => farmed.has(goal)))
    .map(need => ({ ...need, runs: runsOf(need, estimated, terms) }))
    .filter(need => need.runs > 0)
    .toSorted(
      (a, b) =>
        turnOf(a, terms) - turnOf(b, terms) ||
        first(a) - first(b) ||
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
    )
  const weekly = weeklyTurn(terms.today)
  return {
    needs: ordered,
    afterWeekly: ordered.filter(need => turnOf(need, terms) <= weekly).length,
  }
}
