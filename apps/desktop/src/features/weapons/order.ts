// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { WeaponType } from "@/domain/elements"
import { passesEquipFilter, passesMaxFilter, type Weapon } from "@/domain/good"
import { lookup, weaponData } from "@/domain/names"
import { lang } from "@/i18n"
import type { WeaponFilters, WeaponSort } from "@/stores/weaponListStore"

/** A weapon with what the name table says about it, as the table and cards show it. */
export type WeaponRow = {
  /** The weapon's place in the export: weapons have no id of their own. */
  id: number
  weapon: Weapon
  name: string
  icon?: string
  /** Unknown for keys newer than the bundled data. */
  rarity?: number
  type?: WeaponType
  /** The wielder's name and icon; none when unequipped. */
  wielder?: { name: string; icon?: string }
}

export function weaponRows(weapons: readonly Weapon[]): WeaponRow[] {
  return weapons.map((weapon, id) => ({
    id,
    weapon,
    ...weaponData(weapon.key),
    wielder: weapon.location ? lookup("characters", weapon.location) : undefined,
  }))
}

/** The sort options, in the priority ties fall back on. */
export const WEAPON_SORTS: readonly WeaponSort[] = ["rarity", "level", "refinement"]

const VALUES: Record<WeaponSort, (row: WeaponRow) => number> = {
  rarity: row => row.rarity ?? 0,
  level: row => row.weapon.level,
  refinement: row => row.weapon.refinement,
}

/** The best refinement a weapon has. */
export const MAX_REFINEMENT = 5

/** 1–2★ weapons ascend only to 70; unknown ones count as higher rarities. */
export function maxLevel(row: WeaponRow) {
  return row.rarity !== undefined && row.rarity <= 2 ? 70 : 90
}

function passes(row: WeaponRow, filters: WeaponFilters) {
  const { weapon } = row
  const query = filters.query.trim().toLowerCase()
  return (
    (filters.type === null || row.type === filters.type) &&
    (filters.rarity === null || row.rarity === filters.rarity) &&
    passesEquipFilter(weapon.location, filters.equip) &&
    passesMaxFilter(weapon.level >= maxLevel(row), filters.level) &&
    passesMaxFilter(weapon.refinement >= MAX_REFINEMENT, filters.refinement) &&
    row.name.toLowerCase().includes(query)
  )
}

/** How many rows are left with one of the filters changed and the others as they are. */
export function countWith(
  rows: readonly WeaponRow[],
  filters: WeaponFilters,
  change: Partial<WeaponFilters>,
) {
  const changed = { ...filters, ...change }
  return rows.filter(row => passes(row, changed)).length
}

/**
 * The rows the table and cards show, in their order: those that pass every filter and hold the
 * search in their name, sorted by the chosen value, then by the other two in the order rarity,
 * level, refinement, all highest or all lowest first, then by name and key.
 */
export function visibleWeapons(
  rows: readonly WeaponRow[],
  filters: WeaponFilters,
  sort: WeaponSort,
  desc: boolean,
) {
  const sorts = [sort, ...WEAPON_SORTS.filter(other => other !== sort)]
  const sign = desc ? 1 : -1
  return rows
    .filter(row => passes(row, filters))
    .sort(
      (a, b) =>
        sorts.reduce((order, by) => order || sign * (VALUES[by](b) - VALUES[by](a)), 0) ||
        a.name.localeCompare(b.name, lang) ||
        a.weapon.key.localeCompare(b.weapon.key),
    )
}
