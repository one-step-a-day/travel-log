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
  type BagStatGrouping,
  type BagStatRules,
  type BagStatSection,
  chefFor,
  REGION_ORDER,
  type Region,
  regionOf,
  sectionOf,
  sectionRank,
  UNSORTED,
} from "@/domain/bagstat"
import {
  BAG_STAT_RULES,
  BAG_STAT_SECTIONS,
  CHEF_DISHES,
  MATERIAL_TABS,
  type MaterialTab,
  materialData,
} from "@/domain/names"
import { byRarityThenName } from "@/features/materials/order"
import { lang, text } from "@/i18n"

/** A snapshot's least info needed to compare. */
export type Held = Pick<Account, "materials">

/** One row of the report. */
export type BagStatRow = {
  /** GOOD key. */
  key: string
  /** Display name; the key stands in when the table lacks one. */
  name: string
  /** The game's Chinese name: the rules and the always-Chinese report read it. */
  zhName?: string
  icon?: string
  rarity?: number
  /** The game's type text in the UI's language. */
  type?: string
  /** The game's Chinese type text, which the rules match. */
  zhType?: string
  /** The type's place on the materials page, tab after tab; none without a type. */
  typeOrder?: number
  id?: number
  /** Which section it falls in. */
  section: BagStatSection | typeof UNSORTED
  /** The author's broad category for the same item, for the page's other grouping. */
  tab: MaterialTab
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
  /** What its rows share: a section, a specialty's region, or one of the author's tabs. */
  key: string
  section: BagStatSection | typeof UNSORTED
  /** A specialty's region; undefined for other sections and for the tabs grouping. */
  region?: Region
  tab: MaterialTab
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
  /** Chinese display name to section; the hand-kept table stands in when this is left out. */
  sectionMap?: Readonly<Record<string, string>>
  /** Dish's Chinese name to the character whose speciality it is. */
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
  /**
   * Which classification the blocks follow. The rows are the same either way;
   * it decides the order they come in and what they are grouped under.
   */
  grouping?: BagStatGrouping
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
  /** Which classification orders the rows; the page's own sections unless it asks for the tabs. */
  const grouping = data.grouping ?? "sections"
  // A union: an item used up leaves the snapshot, and only the start's keys keep it.
  const keys = new Set(end.materials.keys())
  if (start !== null) for (const key of start.materials.keys()) keys.add(key)

  const rows: BagStatRow[] = []
  for (const key of keys) {
    const a = start?.materials.get(key) ?? 0
    const b = end.materials.get(key) ?? 0
    const meta = materialData(key)
    const name = meta.name !== "" ? meta.name : key
    // The section tables are keyed and matched by the game's Chinese text,
    // whatever language the page is shown in; the display name stays localized.
    const zhName = meta.zhName !== "" ? meta.zhName : key

    const hit = sectionOf({
      key,
      name: zhName,
      type: meta.typeId,
      id: meta.id,
      sectionMap,
      chefMap,
      rules,
    })

    // Excluded kinds keep no row at all.
    if (hit.source === "excluded") continue

    // A row that neither holds nor changes anything says nothing.
    if (a === 0 && b === 0) continue

    const chef =
      hit.section === "chefDish" ? chefFor(zhName, chefMap) || chefOf(zhName, rules) : undefined
    rows.push({
      key,
      name,
      zhName,
      icon: meta.icon,
      rarity: meta.rarity,
      type: meta.type,
      zhType: meta.typeId,
      typeOrder: meta.typeOrder,
      id: meta.id,
      section: hit.section,
      tab: meta.tab,
      source: hit.source,
      region: hit.section === "specialty" ? regionOf(meta.typeId, rules) : undefined,
      chef,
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
      groupRank(x, grouping) - groupRank(y, grouping) ||
      // A region only splits the sections' own blocks; under the tabs it would
      // hold a block's rows back from the order the reader asked for.
      (grouping === "sections" ? regionRank(x.region) - regionRank(y.region) : 0) ||
      (byChange ? movementRank(x) - movementRank(y) : 0) ||
      (byChange ? y.delta - x.delta : 0) ||
      (y.rarity ?? 0) - (x.rarity ?? 0) ||
      x.name.localeCompare(y.name, lang),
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

/** The block a row belongs to first: its section, or the author's tab. */
function groupRank(row: BagStatRow, grouping: BagStatGrouping): number {
  return grouping === "tabs" ? MATERIAL_TABS.indexOf(row.tab) : sectionRank(row.section)
}

/** What the rows of one block share: a section, a specialty's region, or one of the author's tabs. */
function groupKey(row: BagStatRow, grouping: BagStatGrouping): string {
  if (grouping === "tabs") return row.tab
  return row.section === "specialty" ? `specialty/${row.region ?? "other"}` : row.section
}

/** Groups rows into blocks; a specialty is split further by region under the sections. */
export function bagstatGroups(
  rows: readonly BagStatRow[],
  grouping: BagStatGrouping = "sections",
): BagStatGroup[] {
  const groups = new Map<string, BagStatGroup>()
  for (const row of rows) {
    const key = groupKey(row, grouping)
    let group = groups.get(key)
    if (group === undefined) {
      group = {
        key,
        section: row.section,
        region: grouping === "sections" ? row.region : undefined,
        tab: row.tab,
        rows: [],
        net: 0,
        up: 0,
        down: 0,
      }
      groups.set(key, group)
    }
    group.rows.push(row)
    group.net += row.delta
    if (row.delta > 0) group.up += 1
    else if (row.delta < 0) group.down += 1
  }
  return [...groups.values()].sort((x, y) =>
    grouping === "tabs"
      ? MATERIAL_TABS.indexOf(x.tab) - MATERIAL_TABS.indexOf(y.tab)
      : sectionRank(x.section) - sectionRank(y.section) ||
        regionRank(x.region) - regionRank(y.region),
  )
}

const NO_TYPE_ORDER = Number.POSITIVE_INFINITY

/** A block of the page under the game's own type branch, such as `食材` or `锻造用矿石`. */
export type BagStatBranchGroup = {
  key: string
  /** The branch's heading; currency has none, forming one untitled block as on the materials page. */
  title: string | undefined
  rows: BagStatRow[]
  net: number
  up: number
  down: number
}

/**
 * Splits rows into the game-type branches the materials page shows inside each
 * tab (`tabGroups` in `features/materials/order.ts`), so both `all` and a single
 * tab chip list the same branches in the same order: `typeOrder`, tab after tab,
 * untyped rows last under `noTypeTitle`, and currency together in one untitled
 * block. Types sharing a display name share a block, as on the materials page.
 *
 * Character speciality dishes (`chefDish` section) share the game's plain dish
 * type with ordinary dishes, so they are pulled out into one branch of their own
 * (`text.bagstat.sections.chefDish`) sitting right after that dish type and before
 * the next type (such as potions). On the page and in the HTML report alike.
 *
 * Non-currency branches keep their rows in arrival order unless `bagOrder` asks
 * for rarity then name (the materials page's tile order). Currency's one block
 * always reads as `tabGroups` makes it: its types in `typeOrder`, each type's
 * rows by rarity then name, concatenated under no heading.
 */
export function bagstatBranchGroups(
  rows: readonly BagStatRow[],
  noTypeTitle: string,
  options: { bagOrder?: boolean } = {},
): BagStatBranchGroup[] {
  const bagOrder = options.bagOrder === true
  const byType = new Map<string | undefined, { order: number; rows: BagStatRow[] }>()
  const currencyByType = new Map<string | undefined, { order: number; rows: BagStatRow[] }>()
  let chef: { order: number; rows: BagStatRow[] } | undefined
  for (const row of rows) {
    const order = row.typeOrder ?? NO_TYPE_ORDER
    if (row.tab !== "currency" && row.section === "chefDish") {
      // Half a step after the plain dish type so speciality dishes follow it directly.
      const chefOrder = order + 0.5
      if (chef) {
        chef.rows.push(row)
        chef.order = Math.min(chef.order, chefOrder)
      } else chef = { order: chefOrder, rows: [row] }
      continue
    }
    const by = row.tab === "currency" ? currencyByType : byType
    const group = by.get(row.type)
    if (group) {
      group.rows.push(row)
      group.order = Math.min(group.order, order)
    } else by.set(row.type, { order, rows: [row] })
  }
  const branches: {
    key: string
    title: string | undefined
    order: number
    rows: BagStatRow[]
  }[] = [...byType.entries()].map(([type, { order, rows: branchRows }]) => ({
    key: type === undefined ? "branch:none" : `branch:${type}`,
    title: type ?? noTypeTitle,
    order,
    rows: bagOrder ? [...branchRows].sort(byRarityThenName) : branchRows,
  }))
  if (chef !== undefined) {
    branches.push({
      key: "branch:chefDish",
      title: text.bagstat.sections.chefDish,
      order: chef.order,
      rows: bagOrder ? [...chef.rows].sort(byRarityThenName) : chef.rows,
    })
  }
  const currencyTypes = [...currencyByType.values()].sort((a, b) => a.order - b.order)
  const firstCurrency = currencyTypes[0]
  if (firstCurrency !== undefined) {
    branches.push({
      key: "branch:currency",
      title: undefined,
      order: firstCurrency.order,
      rows: currencyTypes.flatMap(({ rows: bucket }) => [...bucket].sort(byRarityThenName)),
    })
  }
  return branches
    .sort((a, b) => a.order - b.order)
    .map(({ key, title, rows: branchRows }) => {
      let net = 0
      let up = 0
      let down = 0
      for (const row of branchRows) {
        net += row.delta
        if (row.delta > 0) up += 1
        else if (row.delta < 0) down += 1
      }
      return { key, title, rows: branchRows, net, up, down }
    })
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
  /** One of the author's tabs, or none for all. */
  tab?: MaterialTab
}

/** The rows the filters keep. */
export function visibleBagstatRows(
  rows: readonly BagStatRow[],
  filter: BagStatFilter = {},
): BagStatRow[] {
  const query = (filter.query ?? "").trim().toLowerCase()
  return rows.filter(row => {
    if (filter.section !== undefined && row.section !== filter.section) return false
    if (filter.tab !== undefined && row.tab !== filter.tab) return false
    if (filter.onlyChanged === true && row.delta === 0) return false
    if (query !== "" && !row.name.toLowerCase().includes(query)) return false
    return true
  })
}

/** How many rows each block has, for the chip's count. */
export function groupCounts(
  rows: readonly BagStatRow[],
  grouping: BagStatGrouping = "sections",
): Map<string, number> {
  const keys: readonly string[] =
    grouping === "tabs" ? MATERIAL_TABS : [...BAGSTAT_SECTIONS, UNSORTED]
  const counts = new Map<string, number>(keys.map(key => [key, 0]))
  for (const row of rows) {
    const key = grouping === "tabs" ? row.tab : row.section
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** Top N by absolute net change, for the page's summary. */
export function topMovers(rows: readonly BagStatRow[], n: number): BagStatRow[] {
  return [...rows]
    .filter(row => row.delta !== 0)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.name.localeCompare(y.name, lang))
    .slice(0, n)
}
