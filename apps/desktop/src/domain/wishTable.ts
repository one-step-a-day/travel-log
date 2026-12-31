// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The event wishes and what the item ids of wish records are, in the UI's language: the data this
 * version came with, or newer data from Moongazer's server.
 */

import { wishes as data } from "@/domain/gameData"
import versions from "@/generated/wishVersions.json"
import { lang } from "@/i18n"
import type { WishesIndex } from "@/lib/backend/publicData"

export type Banner = {
  name: string
  version: string
  /** 1 the version's first half, 2 (and for 1.3, 3) the second. */
  phase: number
  from: number
  to: number
  type: number
  up5: number[]
  up4: number[]
}

export type UgcItem = { name: string; rank: number; icon?: string }

type Content = {
  /** Oldest first. */
  banners: readonly Banner[]
  /** `c:` or `w:` and the GOOD key, by item id. */
  items: Record<string, string>
  /** The five-stars of the standard wish. */
  standard: readonly number[]
  /** Miliastra Wonderland's, by item id. */
  ugcItems: Record<string, UgcItem>
}

export type WishTable = Content & {
  /** The hash of its content. */
  version: string
  updatedAt: string
  /** The game versions of the banners, oldest first. */
  versions: readonly string[]
}

const tableOf = (of: { version: string; updatedAt: string }, content: Content): WishTable => ({
  ...of,
  ...content,
  versions: [...new Set(content.banners.map(banner => banner.version))],
})

/** The one this version came with. */
export const BUNDLED_WISHES = tableOf(versions[lang], data)
let table = BUNDLED_WISHES

/** The one gone by. Another can take its place while the app runs, so nothing may keep a part of it. */
export const wishTable = () => table

export function setWishTable(next: WishTable) {
  table = next
}

/** The banner types this version knows: the character event's two, the weapon event's and the chronicled wish's. */
const TYPES = [301, 400, 302, 500]
/** Before the first wish, and longer than any wish runs: a time past these is a mistake. */
const EARLIEST = Date.UTC(2020, 8, 1)
const LONGEST = 366 * 86_400_000
/**
 * Next to nothing is ever taken out of the data, so less than this share of the bundled data is a
 * mistake. The standard five-stars are few, and one wrongly among them may go.
 */
const LEAST = { banners: 0.9, items: 0.9, standard: 0.5, ugcItems: 0.9 }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isWhole = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0
const isIds = (value: unknown): value is number[] => Array.isArray(value) && value.every(isWhole)

/** One banner; none for a type this version does not know. */
function bannerFrom(item: unknown, index: number): Banner[] {
  if (isRecord(item) && isWhole(item.type)) {
    const { name, version, phase, from, to, type, up5, up4 } = item
    if (!TYPES.includes(type)) return []
    if (
      typeof name === "string" &&
      typeof version === "string" &&
      version !== "" &&
      isWhole(phase) &&
      isWhole(from) &&
      isWhole(to) &&
      EARLIEST <= from &&
      from < to &&
      to - from <= LONGEST &&
      isIds(up5) &&
      isIds(up4)
    ) {
      return [{ name, version, phase, from, to, type, up5, up4 }]
    }
  }
  throw new Error(`wish data: banner ${index} is not right`)
}

/** What this version can use of the data; throws when a part of it is not right. */
function contentFrom({ banners, items, standard, ugcItems }: Record<string, unknown>): Content {
  if (!Array.isArray(banners) || !isRecord(items) || !isIds(standard) || !isRecord(ugcItems)) {
    throw new Error("wish data: a table is missing")
  }
  const known = Object.entries(items).flatMap(([id, item]) => {
    if (!isWhole(Number(id)) || typeof item !== "string") {
      throw new Error("wish data: an item is not right")
    }
    // Any other kind of item is for later versions.
    return /^[cw]:./.test(item) ? [[id, item] as const] : []
  })
  const ugc = Object.entries(ugcItems).map(([id, item]) => {
    if (!isRecord(item) || typeof item.name !== "string" || !isWhole(item.rank)) {
      throw new Error("wish data: a Wonderland item is not right")
    }
    const { name, rank, icon } = item
    return [id, { name, rank, ...(typeof icon === "string" && { icon }) }] as const
  })
  const content = {
    banners: banners.flatMap(bannerFrom),
    items: Object.fromEntries(known),
    standard,
    ugcItems: Object.fromEntries(ugc),
  }
  if (content.banners.some(({ from }, i, all) => from < (all[i - 1]?.from ?? 0))) {
    throw new Error("wish data: the banners are out of order")
  }
  for (const part of ["banners", "items", "standard", "ugcItems"] as const) {
    const count = Object.keys(content[part]).length
    if (count < LEAST[part] * Object.keys(BUNDLED_WISHES[part]).length) {
      throw new Error(`wish data: only ${count} ${part}`)
    }
  }
  return content
}

/**
 * The table to go by: the server's, unless the one that came with this version is newer, as after
 * an update while offline. Throws when the server's is not right.
 */
export function wishTableFrom({ version, updatedAt, wishes }: WishesIndex): WishTable {
  if (version === BUNDLED_WISHES.version) return BUNDLED_WISHES
  if (!(Date.parse(updatedAt) > Date.parse(BUNDLED_WISHES.updatedAt))) return BUNDLED_WISHES
  return tableOf({ version, updatedAt }, contentFrom(wishes))
}
