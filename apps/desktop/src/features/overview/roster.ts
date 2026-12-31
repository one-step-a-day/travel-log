// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "@/domain/account"
import { ELEMENTS, type Element, WEAPON_TYPES, type WeaponType } from "@/domain/elements"
import { SLOTS, type SlotKey } from "@/domain/good"
import { characterData, weaponData } from "@/domain/names"

/** How many fall in each of a card's four bands, the best first; together they are everything. */
export type Tiers = [number, number, number, number]

export type Roster<Kind extends string> = {
  total: number
  /** How many of each rarity, the highest first. */
  stars: { star: number; count: number }[]
  /** The card's one more number; missing when the export cannot tell. */
  side?: number
  tiers: Tiers
  kinds: { kind: Kind; count: number }[]
}

const tally = <T>(items: readonly T[], test: (item: T) => boolean) => items.filter(test).length

/** By level: 90 and above, 80 to 89, 70 to 79, lower. */
function levelTiers(items: readonly { level: number }[]): Tiers {
  return [
    tally(items, ({ level }) => level >= 90),
    tally(items, ({ level }) => level >= 80 && level < 90),
    tally(items, ({ level }) => level >= 70 && level < 80),
    tally(items, ({ level }) => level < 70),
  ]
}

/** The characters by rarity, level and element, and how many are at Friendship Lv. 10. */
export function characterRoster(account: Account): Roster<Element> {
  const all = account.characters.map(({ key, level }) => ({ level, ...characterData(key) }))
  return {
    total: all.length,
    stars: [5, 4].map(star => ({ star, count: tally(all, c => c.rarity === star) })),
    side: account.maxFriendship,
    tiers: levelTiers(all),
    kinds: ELEMENTS.map(kind => ({ kind, count: tally(all, c => c.element === kind) })),
  }
}

/** The weapons by rarity, level and type, and how many are at refinement rank 5. */
export function weaponRoster(account: Account): Roster<WeaponType> {
  const all = account.weapons.map(weapon => ({ ...weapon, ...weaponData(weapon.key) }))
  return {
    total: all.length,
    stars: [5, 4, 3].map(star => ({ star, count: tally(all, w => w.rarity === star) })),
    side: tally(all, w => w.refinement >= 5),
    tiers: levelTiers(all),
    kinds: WEAPON_TYPES.map(kind => ({ kind, count: tally(all, w => w.type === kind) })),
  }
}

export type ArtifactRoster = Roster<SlotKey> & {
  /**
   * Set when there are artifacts and none is 4-star or 3-star: taken as filtered out by the
   * export, not as a count of 0.
   */
  lowerLeftOut: boolean
}

/** The artifacts by rarity, enhancement and slot, and how many are equipped. */
export function artifactRoster(account: Account): ArtifactRoster {
  const all = account.artifacts
  const stars = [5, 4, 3].map(star => ({ star, count: tally(all, a => a.rarity === star) }))
  const lowerLeftOut = all.length > 0 && stars.slice(1).every(({ count }) => count === 0)
  return {
    total: all.length,
    stars: lowerLeftOut ? stars.slice(0, 1) : stars,
    lowerLeftOut,
    side: tally(all, a => a.location !== ""),
    // +20, +16 to +19, +1 to +15, and not enhanced.
    tiers: [
      tally(all, a => a.level >= 20),
      tally(all, a => a.level >= 16 && a.level < 20),
      tally(all, a => a.level >= 1 && a.level < 16),
      tally(all, a => a.level < 1),
    ],
    kinds: SLOTS.map(kind => ({ kind, count: tally(all, a => a.slotKey === kind) })),
  }
}
