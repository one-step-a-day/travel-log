// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * What the report draws each block with: the name-card art and the character
 * of every one of the author's tabs, and how many of an item one can hold.
 */

import type { BagStatSection, UNSORTED } from "@/domain/bagstat"
import { MATERIAL_TABS, type MaterialTab } from "@/domain/names"

/** The characters whose art stands in for a block; the keys name the bundled files. */
export type ArtKey =
  | "aether"
  | "lumine"
  | "zhongli"
  | "tighnari"
  | "paimon"
  | "xiangling"
  | "shenhe"
  | "ningguang"
  | "escoffier"
  | "xiao"

export type Block = {
  /** The name-card background's key; null for a block without one. */
  secbg: string | null
  art: ArtKey | null
  cc: string
  ccm: string
}

const GOLD = { cc: "#C0AD8D", ccm: "rgba(192,173,141,0.40)" }

/** The author's seven tabs, each borrowing the look of the section it covers most. */
export const TAB_BLOCKS: Record<MaterialTab, Block> = {
  develop: { secbg: "develop", art: "aether", ...GOLD },
  currency: { secbg: "currency", art: "zhongli", ...GOLD },
  specialty: { secbg: "specialty", art: "tighnari", cc: "#5F9448", ccm: "rgba(95,148,72,0.40)" },
  food: { secbg: "food", art: "paimon", cc: "#7FA6CC", ccm: "rgba(127,166,204,0.40)" },
  material: { secbg: "food-raw", art: "xiangling", cc: "#D2572C", ccm: "rgba(210,87,44,0.40)" },
  item: { secbg: "item", art: "lumine", ...GOLD },
  other: { secbg: null, art: null, ...GOLD },
}

/**
 * The order the report's blocks are drawn in: the currencies first, since
 * they are what most readers look for as soon as the page opens, then the
 * page's tabs as it lists them.
 */
export const REPORT_TABS: readonly MaterialTab[] = [
  "currency",
  ...MATERIAL_TABS.filter(tab => tab !== "currency"),
]

/**
 * How many of an item one can hold, by our own section. The report's caps
 * follow its own sections, which ours split further: wood and furnishings
 * have no section there and take the default, quest items count as items.
 */
export const CAP: Record<BagStatSection | typeof UNSORTED, number> = {
  ingredient: 9999,
  processed: 9999,
  specialty: 9999,
  ore: 99999,
  wood: 9999,
  furnish: 9999,
  monster: 9999,
  quest: 99999,
  charDevelop: 99999,
  weaponDevelop: 99999,
  artifactDevelop: 99999,
  dish: 2000,
  chefDish: 2000,
  item: 99999,
  currency: 1_000_000_000,
  unsorted: 9999,
}
