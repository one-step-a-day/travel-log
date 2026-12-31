// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, expect, it, vi } from "vitest"
import { getPinnedMaterials, savePinnedMaterials } from "@/lib/backend/materials"
import { usePinnedMaterialsStore } from "./pinnedMaterialsStore"

vi.mock("@/lib/backend/materials", () => ({
  getPinnedMaterials: vi.fn(),
  savePinnedMaterials: vi.fn(),
}))

const UID = 1
const { load, toggle, move, forget } = usePinnedMaterialsStore.getState()
const entry = () => usePinnedMaterialsStore.getState().byUid[UID]
const saved = () => vi.mocked(savePinnedMaterials).mock.calls.map(([, keys]) => keys)
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

/** The account's list as read anew: `keys`, or one that could not be read. */
async function read(keys: string[] | null) {
  if (keys) vi.mocked(getPinnedMaterials).mockResolvedValue(JSON.stringify(keys))
  else vi.mocked(getPinnedMaterials).mockRejectedValue(new Error("no"))
  forget(UID)
  await load(UID)
}

beforeEach(() => {
  vi.mocked(getPinnedMaterials).mockReset()
  vi.mocked(savePinnedMaterials).mockReset()
  vi.mocked(savePinnedMaterials).mockResolvedValue(undefined)
})

it("moves an item and saves the new order at once", async () => {
  await read(["a", "b", "c"])
  move(UID, 0, 2)
  expect(entry()?.keys).toEqual(["b", "c", "a"])
  await settle()
  expect(saved()).toEqual([["b", "c", "a"]])
})

it("pins a new item last, after the ones moved", async () => {
  await read(["a", "b"])
  move(UID, 1, 0)
  toggle(UID, "c")
  expect(entry()?.keys).toEqual(["b", "a", "c"])
  toggle(UID, "a")
  expect(entry()?.keys).toEqual(["b", "c"])
  await settle()
  expect(saved().at(-1)).toEqual(["b", "c"])
})

it("saves one list at a time, in the order of the changes", async () => {
  await read(["a", "b", "c"])
  let finish = () => {}
  vi.mocked(savePinnedMaterials).mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        finish = resolve
      }),
  )
  move(UID, 0, 2)
  move(UID, 0, 1)
  await settle()
  expect(saved()).toEqual([["b", "c", "a"]])
  finish()
  await settle()
  expect(saved()).toEqual([
    ["b", "c", "a"],
    ["c", "b", "a"],
  ])
})

it("says that a save failed until one goes through", async () => {
  await read(["a", "b"])
  vi.mocked(savePinnedMaterials).mockRejectedValueOnce(new Error("disk"))
  move(UID, 0, 1)
  await settle()
  expect(entry()?.saveError).toBe("disk")
  move(UID, 0, 1)
  await settle()
  expect(entry()?.saveError).toBeNull()
})

it("never saves over a list that could not be read", async () => {
  await read(null)
  move(UID, 0, 1)
  toggle(UID, "a")
  await settle()
  expect(entry()).toMatchObject({ status: "failed", keys: [] })
  expect(savePinnedMaterials).not.toHaveBeenCalled()
})
