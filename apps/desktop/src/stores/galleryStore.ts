// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import { toBackendError } from "@/lib/backend"
import {
  type GalleryIndex,
  type GalleryState,
  galleryState,
  loadGalleryIndex,
} from "@/lib/backend/gallery"

type Status = "idle" | "loading" | "ready" | "failed"

type GalleryStore = {
  status: Status
  index: GalleryIndex | null
  error: string | null
  /** Where the originals come from; null until read. */
  library: GalleryState | null
  category: number | null
  sub: string | null
  query: string
  /** Reads the index and the library state, once per run or after a failure. */
  load: () => void
  setLibrary: (library: GalleryState) => void
  pickCategory: (category: number | null) => void
  pickSub: (sub: string | null) => void
  setQuery: (query: string) => void
  resetFilters: () => void
  retry: () => void
}

export const useGalleryStore = create<GalleryStore>((set, get) => ({
  status: "idle",
  index: null,
  error: null,
  library: null,
  category: null,
  sub: null,
  query: "",
  load: () => {
    const { status } = get()
    if (status === "loading" || status === "ready") return
    set({ status: "loading", error: null })
    void Promise.all([loadGalleryIndex(), galleryState()])
      .then(([index, library]) => {
        set({ status: "ready", index, library })
      })
      .catch((error: unknown) => {
        set({ status: "failed", error: toBackendError(error).message })
      })
  },
  setLibrary: library => set({ library }),
  pickCategory: category => set({ category, sub: null }),
  pickSub: sub => set({ sub }),
  setQuery: query => set({ query }),
  resetFilters: () => set({ category: null, sub: null, query: "" }),
  retry: () => {
    set({ status: "idle", error: null })
    get().load()
  },
}))
