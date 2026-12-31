// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The stored wish records made ready to count: each with its item and star rank. */

import { rankOf, type WishRecord } from "@/domain/wishes"
import { wishTable } from "@/domain/wishTable"

export type StoredWish = Omit<WishRecord, "rank">

/** An English name as GOOD keys are made from it, in lower case as they capitalize "of" too. */
const keyOf = (name: string) => name.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()

/**
 * The game's history has no item ids, only English names, which the exe knows the ids of: an item
 * newer than the exe is stored without one, and gets it here by the wish data.
 */
export function readyRecords(stored: readonly StoredWish[]): WishRecord[] {
  const ids = new Map(
    Object.entries(wishTable().items).map(([id, item]) => [
      item.slice(2).toLowerCase(),
      Number(id),
    ]),
  )
  return stored.map(record => {
    const itemId = record.itemId === 0 ? (ids.get(keyOf(record.name)) ?? 0) : record.itemId
    return { ...record, itemId, rank: rankOf(itemId) }
  })
}
