// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; coexists with features/materials/order.ts.

/**
 * The comparison of two snapshots of the bag, and the section totals.
 *
 * Differs from `features/materials/order.ts`'s `materialRows` in that the
 * span is given by the caller: any two snapshots, not just the newest against
 * the one before it.
 *
 * ★ Materials are gone from the bag once used up, never shown as 0. So both
 *   snapshots' keys are taken as a union; taking only the end's would drop
 *   every item that was used up completely.
 */

import type { Account } from "@/domain/account"
import {
  BAGSTAT_SECTIONS,
  type BagStatRules,
  type BagStatSection,
  REGION_ORDER,
  type Region,
  regionOf,
  sectionOf,
  sectionRank,
  UNSORTED,
} from "@/domain/bagstat"
import { BAG_STAT_RULES, BAG_STAT_SECTIONS, CHEF_DISHES, materialData } from "@/domain/names"

/** A snapshot's least info needed to compare. */
export type Held = Pick<Account, "materials">

/** One row of the report. */
export type BagStatRow = {
  /** GOOD key. */
  key: string
  /** Display name; the key stands in when the table lacks one. */
  name: string
  icon?: string
  rarity?: number
  /** The game's type text. */
  type?: string
  id?: number
  /** Which section it falls in. */
  section: BagStatSection | typeof UNSORTED
  /** The rule that decided it, for checking. */
  source?: string
  /** A specialty's region. */
  region?: Region
  /** The character whose speciality the dish is. */
  chef?: string
  /** Count at the start of the span. */
  start: number
  /** Count at the end of the span. */
  end: number
  /** End minus start. */
  delta: number
}

/** A section's rows and totals. */
export type BagStatGroup = {
  section: BagStatSection | typeof UNSORTED
  /** A specialty's region; undefined for other sections. */
  region?: Region
  rows: BagStatRow[]
  /** The section's net change. */
  net: number
  /** Rows that went up. */
  up: number
  /** Rows that went down. */
  down: number
}

/** The whole report's totals, for the header. */
export type BagStatTotals = {
  /** Kinds of materials counted. */
  kinds: number
  /** Kinds that changed. */
  changed: number
  /** Net change. */
  net: number
  up: number
  down: number
}

/** Data the sections need; without it the page falls back to names and types. */
export type SectionData = {
  /** Display name to section; the hand-kept table stands in when this is left out. */
  sectionMap?: Readonly<Record<string, string>>
  /** Dish to the character whose speciality it is. */
  chefMap?: Readonly<Record<string, string>>
  /** The texts the rules match; the bundled ones stand in when this is left out. */
  rules?: BagStatRules
  /**
   * Order a block by how much each row moved, biggest gain first.
   *
   * The same flag the page's 仅显示有变化 box sets: a change report is read
   * top-down as "what went up most", while a plain inventory has no change to
   * sort by and reads rarity down, then name.
   */
  byChange?: boolean
}

const EMPTY: SectionData = {}

/**
 * Compares two snapshots and groups them by section.
 *
 * @param end   the end snapshot
 * @param start the start snapshot; null lists the end's holdings alone
 */
export function bagstatRows(
  end: Held,
  start: Held | null,
  data: SectionData = EMPTY,
): BagStatRow[] {
  const sectionMap = data.sectionMap ?? BAG_STAT_SECTIONS
  const chefMap = data.chefMap ?? CHEF_DISHES
  const rules = data.rules ?? BAG_STAT_RULES
  /** The block order: by movement when the page reports changes, by rarity when it lists a bag. */
  const byChange = data.byChange === true
  // A union: an item used up leaves the snapshot, and only the start's keys keep it.
  const keys = new Set(end.materials.keys())
  if (start !== null) for (const key of start.materials.keys()) keys.add(key)

  const rows: BagStatRow[] = []
  for (const key of keys) {
    const a = start?.materials.get(key) ?? 0
    const b = end.materials.get(key) ?? 0
    const meta = materialData(key)
    const name = meta.name !== "" ? meta.name : key

    const hit = sectionOf({
      key,
      name,
      type: meta.type,
      id: meta.id,
      sectionMap,
      chefMap,
      rules,
    })

    // Excluded kinds keep no row at all.
    if (hit.source === "excluded") continue

    // A row that neither holds nor changes anything says nothing.
    if (a === 0 && b === 0) continue

    rows.push({
      key,
      name,
      icon: meta.icon,
      rarity: meta.rarity,
      type: meta.type,
      id: meta.id,
      section: hit.section,
      source: hit.source,
      region: hit.section === "specialty" ? regionOf(meta.type, rules) : undefined,
      chef: hit.section === "chefDish" ? (chefMap[name] ?? chefOf(name, rules)) : undefined,
      start: a,
      end: b,
      delta: b - a,
    })
  }

  // ★ Two orders, because the page shows two different things and the user
  //   asked for each of them to stand on its own:
  //
  //   with 仅显示有变化 ticked, a block is read top-down as "what went up
  //   most", so the biggest gain comes first. A row that rose sorts above one
  //   that fell: `delta` descending does that on its own.
  //
  //   with the box clear, the page is a plain inventory — everything in the
  //   bag — and neither a change nor its size says anything about the list, so
  //   the block reads as the game's own bag does: rarity down, then name.
  //
  //   Either way the name is the last key, never left to the engine: a Set
  //   iterates in an unstable order between runs, and an unstable order makes
  //   two runs over one dataset differ.
  rows.sort(
    (x, y) =>
      sectionRank(x.section) - sectionRank(y.section) ||
      regionRank(x.region) - regionRank(y.region) ||
      (byChange ? movementRank(x) - movementRank(y) : 0) ||
      (byChange ? y.delta - x.delta : 0) ||
      (y.rarity ?? 0) - (x.rarity ?? 0) ||
      x.name.localeCompare(y.name, "zh"),
  )
  return rows
}

/**
 * Changed rows first, then the ones that only hold; a block opens on movement.
 * Exported so the page can ask which order it is in without repeating the rule.
 */
export function movementRank(row: BagStatRow): number {
  return row.delta === 0 ? 1 : 0
}

/** The tea party series belongs to Sumeru's chef dishes as a whole. */
function chefOf(name: string, rules: BagStatRules): string | undefined {
  return name.startsWith(rules.teaPartyPrefix) ? "teaParty" : undefined
}

function regionRank(region: Region | undefined): number {
  if (region === undefined) return 99
  const i = (REGION_ORDER as readonly string[]).indexOf(region)
  return i === -1 ? 98 : i
}

/** Groups rows into blocks by section; a specialty is split further by region. */
export function bagstatGroups(rows: readonly BagStatRow[]): BagStatGroup[] {
  const groups = new Map<string, BagStatGroup>()
  for (const row of rows) {
    const key = row.section === "specialty" ? `specialty/${row.region ?? "other"}` : row.section
    let group = groups.get(key)
    if (group === undefined) {
      group = { section: row.section, region: row.region, rows: [], net: 0, up: 0, down: 0 }
      groups.set(key, group)
    }
    group.rows.push(row)
    group.net += row.delta
    if (row.delta > 0) group.up += 1
    else if (row.delta < 0) group.down += 1
  }
  return [...groups.values()].sort(
    (x, y) =>
      sectionRank(x.section) - sectionRank(y.section) ||
      regionRank(x.region) - regionRank(y.region),
  )
}

/** The whole report's totals. */
export function bagstatTotals(rows: readonly BagStatRow[]): BagStatTotals {
  let changed = 0
  let net = 0
  let up = 0
  let down = 0
  for (const row of rows) {
    net += row.delta
    if (row.delta > 0) {
      up += 1
      changed += 1
    } else if (row.delta < 0) {
      down += 1
      changed += 1
    }
  }
  return { kinds: rows.length, changed, net, up, down }
}

/** What the page's filters keep. */
export type BagStatFilter = {
  /** Only rows that changed. */
  onlyChanged?: boolean
  /** A name to look for. */
  query?: string
  /** A section, or none for all. */
  section?: BagStatSection | typeof UNSORTED
}

/** The rows the filters keep. */
export function visibleBagstatRows(
  rows: readonly BagStatRow[],
  filter: BagStatFilter = {},
): BagStatRow[] {
  const query = (filter.query ?? "").trim().toLowerCase()
  return rows.filter(row => {
    if (filter.section !== undefined && row.section !== filter.section) return false
    if (filter.onlyChanged === true && row.delta === 0) return false
    if (query !== "" && !row.name.toLowerCase().includes(query)) return false
    return true
  })
}

/**
 * Whether a card draws its change.
 *
 * The page shows two things and they must not be mixed: with 仅显示有变化 clear
 * it lists the bag — what is held — and a `+100` beside a count compares against
 * nothing the reader asked about; with the box ticked it reports changes and the
 * figure is the point. A row that did not move has no figure to draw either way.
 */
export function showsDelta(row: BagStatRow, showDelta: boolean): boolean {
  return showDelta && row.delta !== 0
}

/** How many rows each section has, for the chip's count. */
export function sectionCounts(rows: readonly BagStatRow[]): Map<string, number> {
  const counts = new Map<string, number>(BAGSTAT_SECTIONS.map(s => [s, 0]))
  counts.set(UNSORTED, 0)
  for (const row of rows) counts.set(row.section, (counts.get(row.section) ?? 0) + 1)
  return counts
}

/** Top N by absolute net change, for the page's summary. */
export function topMovers(rows: readonly BagStatRow[], n: number): BagStatRow[] {
  return [...rows]
    .filter(row => row.delta !== 0)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.name.localeCompare(y.name, "zh"))
    .slice(0, n)
}
