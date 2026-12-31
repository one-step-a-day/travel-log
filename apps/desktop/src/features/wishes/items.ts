// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "@/domain/account"
import { lookup, unnamed } from "@/domain/names"
import { itemOf, type Luck, type PoolSummary, rankOf } from "@/domain/wishes"
import { wishTable } from "@/domain/wishTable"
import { text } from "@/i18n"

/**
 * An item of a wish record by id: its name and icon, or the record's own name for one this version
 * has no name for.
 */
export function itemView(itemId: number, fallback = "") {
  const item = itemOf(itemId)
  if (!item) return { name: fallback || String(itemId), icon: undefined, kind: undefined }
  const { name, icon } = lookup(item.kind, item.key)
  const own = fallback !== "" && unnamed(item.kind, [item.key]).length > 0
  return { name: own ? fallback : name, icon, kind: item.kind }
}

/**
 * The name, type and rank an export writes by item id: of every item, as a read under way may have
 * stored records newer than those shown. One this version has no name for is left out: of its
 * records the export has the item id alone, or the name of those stored without an id.
 */
export function exportedItems() {
  const items: Record<number, [string, string, number]> = {}
  for (const itemId of Object.keys(wishTable().items).map(Number)) {
    const item = itemOf(itemId)
    const rank = rankOf(itemId)
    if (!item || rank === 0 || unnamed(item.kind, [item.key]).length > 0) continue
    items[itemId] = [lookup(item.kind, item.key).name, text.wishes.itemTypes[item.kind], rank]
  }
  return items
}

/** A pity number's color by luck. */
export const LUCK_TEXT: Record<Luck, string> = {
  good: "text-(--ok)",
  fair: "text-(--warn)",
  bad: "text-(--err)",
}

/** A pity number's backing by luck, low in saturation. */
export const LUCK_TONES: Record<Luck, string> = {
  good: "bg-[color-mix(in_srgb,var(--ok)_26%,transparent)]",
  fair: "bg-[color-mix(in_srgb,var(--warn)_24%,transparent)]",
  bad: "bg-[color-mix(in_srgb,var(--err)_24%,transparent)]",
}

/** A bar's fill by luck: the same colors, solid. */
export const LUCK_BARS: Record<Luck, string> = {
  good: "bg-[color-mix(in_srgb,var(--ok)_70%,var(--surface))]",
  fair: "bg-[color-mix(in_srgb,var(--warn)_70%,var(--surface))]",
  bad: "bg-[color-mix(in_srgb,var(--err)_70%,var(--surface))]",
}

/**
 * The weapon banner's Epitomized Path points for the forecast to start from:
 * the snapshot's when it has them; else 1 after an off-banner five-star.
 */
export function fateOf(pools: readonly PoolSummary[], account: Account | undefined): number {
  return (
    account?.tasks?.wishPath?.points ??
    (pools.find(pool => pool.key === "weapon")?.guaranteed ? 1 : 0)
  )
}

/** Whether the page leaves a pool out, as the display settings say. */
export function poolHidden(pool: PoolSummary, hideEmpty: boolean, hideNovice: boolean) {
  return (hideEmpty && pool.total === 0) || (hideNovice && pool.key === "novice")
}
