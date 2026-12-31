// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "@/domain/account"
import type { PieceMark } from "@/domain/artifactMark"
import { type GearData, MAIN_OPTIONS } from "@/domain/gear"
import { gearable } from "@/domain/gearTeam"
import { type Artifact, passesEquipFilter, SLOTS } from "@/domain/good"
import { byGuidDown } from "@/domain/ingame"
import { lookup } from "@/domain/names"
import { lang } from "@/i18n"
import type { ArtifactFilters, ArtifactSort } from "@/stores/artifactListStore"

/** An artifact with its set's and wielder's names, as a card shows it. */
export type ArtifactRow = {
  /** The artifact's place in the export: artifacts have no id of their own. */
  id: number
  artifact: Artifact
  setName: string
  /** The wielder's name and icon; none when unequipped. */
  wielder?: { name: string; icon?: string }
  /** Its score for the character that wears it; none for one that has no weights. */
  mark?: PieceMark
}

const byName = new Intl.Collator(lang).compare

/** The main stats a filter lists, in its order; any other the pieces have comes after them. */
const MAIN_STATS = [...new Set(["hp", "atk", "hp_", ...Object.values(MAIN_OPTIONS).flat()])]
/** The substats there are, in the filter's order. */
export const SUBSTATS = [
  "critRate_",
  "critDMG_",
  "atk_",
  "hp_",
  "def_",
  "eleMas",
  "enerRech_",
  "atk",
  "hp",
  "def",
]

/**
 * The rows in the page's order: level, then rarity, both highest first, then
 * set name, then slot from flower to circlet, then the export's order. The equipped ones are
 * scored by their wielder's weights, the player's own in `gear` if there are any.
 */
export function artifactRows(
  account: Pick<Account, "characters" | "weapons" | "artifacts">,
  gear: Pick<GearData, "weights">,
): ArtifactRow[] {
  const marks = new Map<Artifact, PieceMark>()
  for (const { worn, scorer } of gearable(account, gear)) {
    for (const piece of worn) marks.set(piece, scorer.mark(piece))
  }
  return account.artifacts
    .map((artifact, id) => ({
      id,
      artifact,
      setName: lookup("artifactSets", artifact.setKey).name,
      wielder: artifact.location ? lookup("characters", artifact.location) : undefined,
      mark: marks.get(artifact),
    }))
    .sort(
      (a, b) =>
        b.artifact.level - a.artifact.level ||
        b.artifact.rarity - a.artifact.rarity ||
        byName(a.setName, b.setName) ||
        SLOTS.indexOf(a.artifact.slotKey) - SLOTS.indexOf(b.artifact.slotKey) ||
        a.id - b.id,
    )
}

/**
 * The filters as they apply to these rows: a set or main stat picked in another snapshot may be
 * missing here, and counts as not picked.
 */
export function filtersFor(rows: readonly ArtifactRow[], filters: ArtifactFilters) {
  const { set, main } = filters
  const lost = {
    ...(set !== null && !rows.some(row => row.artifact.setKey === set) && { set: null }),
    ...(main !== null && !rows.some(row => row.artifact.mainStatKey === main) && { main: null }),
  }
  return Object.keys(lost).length > 0 ? { ...filters, ...lost } : filters
}

function passes({ artifact }: ArtifactRow, { slot, set, main, subs, equip }: ArtifactFilters) {
  return (
    (slot === null || artifact.slotKey === slot) &&
    (set === null || artifact.setKey === set) &&
    (main === null || artifact.mainStatKey === main) &&
    subs.every(
      sub =>
        artifact.substats.some(({ key }) => key === sub) ||
        artifact.unactivatedSubstats.some(({ key }) => key === sub),
    ) &&
    passesEquipFilter(artifact.location, equip)
  )
}

/** How many rows are left with one of the filters changed and the others as they are. */
export function countWith(
  rows: readonly ArtifactRow[],
  filters: ArtifactFilters,
  change: Partial<ArtifactFilters>,
) {
  const changed = { ...filters, ...change }
  return rows.filter(row => passes(row, changed)).length
}

/** The values of a filter that the others leave, the one picked in any case. */
function left(rows: readonly ArtifactRow[], filters: ArtifactFilters, filter: "set" | "main") {
  const others = { ...filters, [filter]: null }
  const kept = rows.filter(row => passes(row, others))
  const values = kept.map(({ artifact: { setKey, mainStatKey } }) =>
    filter === "set" ? setKey : mainStatKey,
  )
  const counts = new Map<string, number>()
  const picked = filters[filter]
  if (picked !== null) counts.set(picked, 0)
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].map(([key, count]) => ({ key, count }))
}

/** The sets the other filters leave, by name. */
export function setsLeft(rows: readonly ArtifactRow[], filters: ArtifactFilters) {
  return left(rows, filters, "set")
    .map(set => ({ ...set, ...lookup("artifactSets", set.key) }))
    .sort((a, b) => byName(a.name, b.name))
}

/** The main stats the other filters leave. */
export function mainsLeft(rows: readonly ArtifactRow[], filters: ArtifactFilters) {
  const place = (key: string) => {
    const at = MAIN_STATS.indexOf(key)
    return at < 0 ? MAIN_STATS.length : at
  }
  return left(rows, filters, "main").sort((a, b) => place(a.key) - place(b.key))
}

/** Newest first: the game's guids count up. Pieces without one, from other tools, come last. */
function byAcquired(a: ArtifactRow, b: ArtifactRow) {
  const [x, y] = [a.artifact.guid, b.artifact.guid].map(guid =>
    guid !== undefined && /^\d+$/.test(guid) ? guid : undefined,
  )
  if (x === undefined || y === undefined)
    return (x === undefined ? 1 : 0) - (y === undefined ? 1 : 0)
  return byGuidDown(x, y)
}

/**
 * The rows that pass the filters, in their order or, by substats, those with the most activated
 * substats first, or by acquisition, newest first; ties in their order.
 */
export function visibleArtifacts(
  rows: readonly ArtifactRow[],
  filters: ArtifactFilters,
  sort: ArtifactSort,
) {
  const kept = rows.filter(row => passes(row, filters))
  if (sort === "substats") {
    return kept.sort((a, b) => b.artifact.substats.length - a.artifact.substats.length)
  }
  return sort === "acquired" ? kept.sort(byAcquired) : kept
}
