// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import type { EquipFilter, SlotKey } from "@/domain/good"

export type ArtifactSort = "level" | "substats" | "acquired"

/** What the artifacts are filtered by; null shows them all. */
export type ArtifactFilters = {
  slot: SlotKey | null
  /** A set key. */
  set: string | null
  /** A main stat's key. */
  main: string | null
  /** Substat keys: a piece has to hold every one of them, activated or not. */
  subs: readonly string[]
  equip: EquipFilter
}

const NO_FILTERS: ArtifactFilters = { slot: null, set: null, main: null, subs: [], equip: "all" }

/** How the artifact cards are filtered and sorted. */
type ArtifactListState = {
  filters: ArtifactFilters
  sort: ArtifactSort
  setFilters: (change: Partial<ArtifactFilters>) => void
  setSort: (sort: ArtifactSort) => void
  /** Puts the filters back; the sort stays. */
  reset: () => void
}

export const useArtifactListStore = create<ArtifactListState>(set => ({
  filters: NO_FILTERS,
  sort: "level",
  setFilters: change => set(s => ({ filters: { ...s.filters, ...change } })),
  setSort: sort => set({ sort }),
  reset: () => set({ filters: NO_FILTERS }),
}))
