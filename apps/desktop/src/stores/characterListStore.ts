// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import type { Element, WeaponType } from "@/domain/elements"
import type { MaxFilter } from "@/domain/good"

export type CharacterSort = "level" | "rarity" | "constellation" | "mark"
export type CharacterView = "cards" | "list"
export type CharacterRarity = 4 | 5
export const DETAIL_VIEWS = ["overview", "artifacts", "growth"] as const
export type DetailView = (typeof DETAIL_VIEWS)[number]

/** What the list is filtered by; null leaves a filter out. */
export type CharacterFilters = {
  element: Element | null
  /** The weapon type the character uses. */
  weapon: WeaponType | null
  rarity: CharacterRarity | null
  level: MaxFilter
  friendship: MaxFilter
  constellation: MaxFilter
  query: string
}

export const NO_FILTERS: CharacterFilters = {
  element: null,
  weapon: null,
  rarity: null,
  level: null,
  friendship: null,
  constellation: null,
  query: "",
}

/**
 * How the character list is filtered, sorted and shown. The detail page's
 * avatar column and its previous and next buttons follow the same order.
 */
type CharacterListState = {
  filters: CharacterFilters
  sort: CharacterSort
  view: CharacterView
  /** The detail page's tab, kept while going from one character to the next. */
  detailView: DetailView
  setFilters: (change: Partial<CharacterFilters>) => void
  setSort: (sort: CharacterSort) => void
  setView: (view: CharacterView) => void
  setDetailView: (detailView: DetailView) => void
  /** Puts the filters and search back; the sort and view stay. */
  reset: () => void
}

export const useCharacterListStore = create<CharacterListState>(set => ({
  filters: NO_FILTERS,
  sort: "level",
  view: "cards",
  detailView: "overview",
  setFilters: change => set(state => ({ filters: { ...state.filters, ...change } })),
  setSort: sort => set({ sort }),
  setView: view => set({ view }),
  setDetailView: detailView => set({ detailView }),
  reset: () => set({ filters: NO_FILTERS }),
}))
