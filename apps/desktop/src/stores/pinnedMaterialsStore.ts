// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import { toBackendError } from "@/lib/backend"
import { getPinnedMaterials, savePinnedMaterials } from "@/lib/backend/materials"
import { moveItem } from "@/lib/dragGeometry"

export type PinnedEntry = {
  status: "loading" | "ready" | "failed"
  /** As they show: in the order pinned, but for the ones moved since. */
  keys: readonly string[]
  error: string | null
  saveError: string | null
}

/**
 * The items each account follows on the materials page, kept by UID in the
 * database. Every change is saved at once; a list that could not be read is
 * never overwritten.
 */
type PinnedState = {
  byUid: Readonly<Record<number, PinnedEntry>>
  load: (uid: number) => Promise<void>
  /** Pins `key`, last, or unpins it when pinned. */
  toggle: (uid: number, key: string) => void
  /** Moves the item at `from` to `to`. */
  move: (uid: number, from: number, to: number) => void
  /** Drops an account's list read before, as when it is deleted. */
  forget: (uid: number) => void
}

/** The saved list; anything but an array of strings did not come from here. */
function parseKeys(text: string | null): string[] {
  if (text === null) return []
  const value: unknown = JSON.parse(text)
  if (Array.isArray(value) && value.every(key => typeof key === "string")) return value
  throw new Error("pinned materials: not a list of keys")
}

export const usePinnedMaterialsStore = create<PinnedState>((set, get) => {
  const put = (uid: number, entry: Partial<PinnedEntry>) => {
    const before = get().byUid[uid]
    if (before) set({ byUid: { ...get().byUid, [uid]: { ...before, ...entry } } })
  }
  /** Shows an account's list as changed and saves it. */
  const keep = (uid: number, keys: readonly string[]) => {
    put(uid, { keys })
    // One save at a time, so an older list never lands after a newer one.
    saving = saving.then(() =>
      savePinnedMaterials(uid, keys).then(
        () => put(uid, { saveError: null }),
        error => put(uid, { saveError: toBackendError(error).message }),
      ),
    )
  }
  return {
    byUid: {},
    async load(uid) {
      const before = get().byUid[uid]
      if (before && before.status !== "failed") return
      set({
        byUid: {
          ...get().byUid,
          [uid]: { status: "loading", keys: [], error: null, saveError: null },
        },
      })
      try {
        put(uid, { keys: parseKeys(await getPinnedMaterials(uid)), status: "ready" })
      } catch (error) {
        put(uid, { status: "failed", error: toBackendError(error).message })
      }
    },
    toggle(uid, key) {
      const entry = get().byUid[uid]
      if (entry?.status !== "ready") return
      keep(uid, entry.keys.includes(key) ? entry.keys.filter(k => k !== key) : [...entry.keys, key])
    },
    move(uid, from, to) {
      const entry = get().byUid[uid]
      if (entry?.status === "ready") keep(uid, moveItem(entry.keys, from, to))
    },
    forget(uid) {
      const { [uid]: _gone, ...rest } = get().byUid
      set({ byUid: rest })
    },
  }
})

let saving: Promise<void> = Promise.resolve()
