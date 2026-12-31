// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, expect, it, vi } from "vitest"
import { EMPTY_GEAR } from "@/domain/gear"
import { askGoesOn, endGoesOn } from "@/domain/gearAsk"
import type { Artifact } from "@/domain/good"
import { ingameEnhance, ingameEnhanceVerdict } from "@/lib/backend/ingame"
import { type EnhanceJob, useEnhanceStore } from "./enhanceStore"

vi.mock("@/domain/gearAsk", () => ({ askGoesOn: vi.fn(), endGoesOn: vi.fn() }))
vi.mock("@/lib/backend/ingame", () => ({
  ingameEnhance: vi.fn(() => Promise.resolve()),
  ingameEnhanceVerdict: vi.fn(() => Promise.resolve()),
  ingameCancel: vi.fn(() => Promise.resolve()),
}))

const piece = (guid: string, level: number): Artifact & { guid: string } => ({
  setKey: "GladiatorsFinale",
  slotKey: "flower",
  level,
  rarity: 5,
  mainStatKey: "hp",
  location: "",
  lock: true,
  substats: [],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
  guid,
})
const [first, second] = [piece("11", 0), piece("12", 4)]
const job: EnhanceJob = {
  uid: 100000001,
  character: "HuTao",
  least: 0.05,
  account: { characters: [], weapons: [], artifacts: [piece("10", 20), first, second] },
  gear: EMPTY_GEAR,
  order: ["12", "11", "10"],
  total: 3,
  pieces: [
    { artifact: first, asked: true },
    { artifact: second, asked: false },
  ],
  kept: ["10", "11", "12"],
  mora: 1000,
}
/** A step as the backend tells it. */
const step = (guid: string, level: number, ask: boolean, used = 2) => ({
  guid,
  level,
  piece: JSON.stringify({
    setKey: "GladiatorsFinale",
    slotKey: "flower",
    level,
    rarity: 5,
    mainStatKey: "hp",
    gi_guid: guid,
  }),
  used,
  ask,
})
const NO_FAILURE = { failure: null, unsure: false, changed: null, star: false }
const finished = {
  ...NO_FAILURE,
  pending: false,
  unread: false,
  other: null,
  nextTierOn: null,
  fiveStarsOff: null,
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0))
const answers = (go: boolean | Error) =>
  vi.mocked(askGoesOn).mockReturnValue({
    answer: go instanceof Error ? Promise.reject(go) : Promise.resolve({ go }),
    stop: vi.fn(),
  })
const store = () => useEnhanceStore.getState()

beforeEach(async () => {
  vi.mocked(askGoesOn).mockReset()
  vi.mocked(ingameEnhance).mockClear()
  vi.mocked(ingameEnhanceVerdict).mockClear()
  vi.mocked(endGoesOn).mockClear()
  store().noteFinished(finished)
  store().close()
  store().ask(job)
  await store().start()
})

it("starts the job with each piece's guid, level and whether it is asked about", () => {
  expect(ingameEnhance).toHaveBeenCalledWith(
    100000001,
    ["12", "11", "10"],
    3,
    [
      { guid: "11", level: 0, asked: true },
      { guid: "12", level: 4, asked: false },
    ],
    ["10", "11", "12"],
  )
  expect(store()).toMatchObject({ running: true, used: 0, stopped: [] })
})

it("asks about the piece as the step has it, among the others as they were", async () => {
  answers(true)
  store().noteStep(step("11", 4, true))
  expect(store().judging).toBe(true)
  const [[asked] = []] = vi.mocked(askGoesOn).mock.calls
  expect(asked).toMatchObject({ character: "HuTao", least: 0.05, piece: 1 })
  expect(asked?.account.artifacts.map(({ guid, level }) => [guid, level])).toEqual([
    ["10", 20],
    ["11", 4],
    ["12", 4],
  ])
  await settle()
  expect(ingameEnhanceVerdict).toHaveBeenCalledWith("11", true)
  expect(store()).toMatchObject({ judging: false, stopped: [], used: 2 })
})

it("asks nothing for a step that does not wait, and counts what it used up", () => {
  store().noteStep(step("12", 6, false, 15))
  store().noteStep(step("12", 8, false, 8))
  expect(askGoesOn).not.toHaveBeenCalled()
  expect(store().used).toBe(23)
  expect(store().levelled["12"]?.level).toBe(8)
})

it("stops a piece not worth going on with, and one no answer came for", async () => {
  answers(false)
  store().noteStep(step("11", 4, true))
  await settle()
  expect(ingameEnhanceVerdict).toHaveBeenLastCalledWith("11", false)
  answers(new Error("no"))
  store().noteStep(step("12", 8, true))
  await settle()
  expect(ingameEnhanceVerdict).toHaveBeenLastCalledWith("12", false)
  expect(store().stopped).toEqual(["11", "12"])
})

const stopFirst = async () => {
  answers(false)
  store().noteStep(step("11", 4, true))
  await settle()
  store().noteFinished(finished)
}

it("leaves the pieces stopped to be settled once the job has ended", async () => {
  await stopFirst()
  expect(endGoesOn).toHaveBeenCalled()
  expect(store()).toMatchObject({ running: false, toSettle: [{ guid: "11", level: 4 }] })
  store().settle("11", "dropped")
  expect(store()).toMatchObject({ toSettle: [], settled: { "11": "dropped" } })
})

it("no longer settles a stopped piece once the job's end is closed", async () => {
  await stopFirst()
  store().close()
  expect(store()).toMatchObject({ asked: null, toSettle: [] })
})

it("no longer settles the pieces of a job before the one asked for", async () => {
  await stopFirst()
  store().ask(job)
  expect(store().toSettle).toEqual([])
  await store().start()
  store().noteFinished(finished)
  expect(store().toSettle).toEqual([])
})

it("answers nothing once the job has ended", async () => {
  answers(true)
  store().noteStep(step("11", 4, true))
  store().noteFinished({ ...finished, failure: "user" })
  await settle()
  expect(ingameEnhanceVerdict).not.toHaveBeenCalled()
})

it("keeps what the player ticked by character", () => {
  store().tick("HuTao", "11", false)
  store().tick("Amber", "11", true)
  expect(store().ticks).toEqual({ HuTao: { "11": false }, Amber: { "11": true } })
})
