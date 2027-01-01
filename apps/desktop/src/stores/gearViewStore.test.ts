// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, expect, it, vi } from "vitest"
import type { Snapshot } from "@/lib/backend"

vi.mock("@/lib/backend", async importOriginal => ({
  ...(await importOriginal<object>()),
  getSnapshotExport: vi.fn(async () => null),
}))

const KEY = "moongazer:gear:asLevelled"

/** The store as it starts with these preferences stored. */
async function start(stored: Map<string, string>) {
  vi.resetModules()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  const { useGearViewStore } = await import("./gearViewStore")
  return useGearViewStore
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Made-up UIDs. */
const A = 100000001
const B = 200000002

function snapshot(id: number, uid: number | null): Snapshot {
  return {
    id,
    takenAt: id * 1000,
    importedAt: id * 1000,
    source: "Fake",
    uid,
    summary: {
      characters: 0,
      weapons: 0,
      artifacts: 0,
      materials: 0,
      mora: null,
      primogems: null,
      artifacts4: null,
      artifacts3: null,
      essence: null,
    },
    hasRaw: true,
    review: false,
    session: null,
    live: false,
  }
}

it("counts artifacts at their current level unless the player chose otherwise", async () => {
  expect((await start(new Map())).getState().expected).toBe(false)
  expect((await start(new Map([[KEY, "0"]]))).getState().expected).toBe(false)
  expect((await start(new Map([[KEY, "1"]]))).getState().expected).toBe(true)
}, 30_000)

it("keeps the player's choice between runs", async () => {
  const stored = new Map<string, string>()
  const store = await start(stored)
  store.getState().setExpected(true)
  expect((await start(stored)).getState().expected).toBe(true)
  store.getState().setExpected(false)
  expect((await start(stored)).getState().expected).toBe(false)
}, 30_000)

it("closes the recommended party opened once another account is shown, with no page mounted", async () => {
  const view = await start(new Map())
  const { useAccountStore } = await import("./accountStore")
  const { useSnapshotStore } = await import("./snapshotStore")
  const shown = () => useAccountStore.getState().shown
  const [a1, b2, b3, none4] = [snapshot(1, A), snapshot(2, B), snapshot(3, B), snapshot(4, null)]
  useSnapshotStore.setState({ snapshots: [b2, a1] })
  await vi.waitFor(() => expect(shown()).toBe(b2))
  view.getState().setPreset("fake-party")

  // The same account's newer snapshots, the second without a UID: it counts to the account before it.
  useSnapshotStore.setState({ snapshots: [b3, b2, a1] })
  await vi.waitFor(() => expect(shown()).toBe(b3))
  expect(view.getState().preset).toBe("fake-party")
  useSnapshotStore.setState({ snapshots: [none4, b3, b2, a1] })
  await vi.waitFor(() => expect(shown()).toBe(none4))
  expect(view.getState().preset).toBe("fake-party")

  useAccountStore.getState().selectAccount(1)
  await vi.waitFor(() => expect(shown()).toBe(a1))
  expect(view.getState().preset).toBeNull()
}, 30_000)
