// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import type { WeaponType } from "@/domain/elements"
import type { EquipFilter, MaxFilter } from "@/domain/good"

export type WeaponSort = "rarity" | "level" | "refinement"
export type WeaponView = "cards" | "table"

/** What the weapons are filtered by; null shows them all. */
export type WeaponFilters = {
  type: WeaponType | null
  rarity: number | null
  equip: EquipFilter
  level: MaxFilter
  refinement: MaxFilter
  query: string
}

const NO_FILTERS: WeaponFilters = {
  type: null,
  rarity: null,
  equip: "all",
  level: null,
  refinement: null,
  query: "",
}

/** How the weapons are shown, filtered and sorted. */
type WeaponListState = {
  filters: WeaponFilters
  sort: WeaponSort
  /** Highest first. */
  desc: boolean
  view: WeaponView
  setFilters: (change: Partial<WeaponFilters>) => void
  setSort: (sort: WeaponSort) => void
  setDesc: (desc: boolean) => void
  setView: (view: WeaponView) => void
  /** Puts the filters and search back; the sort and view stay. */
  reset: () => void
}

export const useWeaponListStore = create<WeaponListState>(set => ({
  filters: NO_FILTERS,
  sort: "rarity",
  desc: true,
  view: "cards",
  setFilters: change => set(s => ({ filters: { ...s.filters, ...change } })),
  setSort: sort => set({ sort }),
  setDesc: desc => set({ desc }),
  setView: view => set({ view }),
  reset: () => set({ filters: NO_FILTERS }),
}))
