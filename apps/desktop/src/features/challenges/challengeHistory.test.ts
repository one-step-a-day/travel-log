// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Snapshot } from "@/lib/backend"
import { getChallengeHistory } from "@/lib/backend/challenges"
import { askedOf, standingRead, useChallengeHistory } from "./challengeHistory"

/**
 * Just enough of React to run the hook with no DOM: one state kept across renders, and an effect
 * that runs again when its dependencies change or the page is mounted anew.
 */
const react = vi.hoisted(() => ({
  held: false,
  state: undefined as unknown,
  deps: undefined as unknown[] | undefined,
}))

vi.mock("react", async original => ({
  ...(await original<typeof import("react")>()),
  useState(initial: () => unknown) {
    if (!react.held) react.state = initial()
    react.held = true
    return [
      react.state,
      (next: unknown) => {
        react.state = next
      },
    ]
  },
  useEffect(effect: () => void, deps: unknown[]) {
    if (react.deps && deps.every((d, i) => Object.is(d, react.deps?.[i]))) return
    react.deps = deps
    effect()
  },
  useMemo: (make: () => unknown) => make(),
}))

/** The shown account: its UID and its snapshots. */
const shown = vi.hoisted(() => ({ uid: 1 as number | null, list: [] as unknown[] }))

vi.mock("@/stores/accountStore", () => ({
  useCurrentAccount: () => ({ list: shown.list }),
  useAccountStore: () => shown.uid,
  shownGroup: () => undefined,
}))
vi.mock("@/lib/backend/challenges", () => ({
  getChallengeHistory: vi.fn(async () => ({ theater: [], abyss: [] })),
}))

const rows = { theater: [{ takenAt: 1, theater: { season: 30 } }], abyss: [] }
/** A made-up snapshot row: only what the hook asks of one. */
const row = (id: number, hasRaw: boolean) => ({ id, hasRaw }) as Snapshot

describe("what stands of the last read", () => {
  it("keeps an account's rows while its new exports are read", () => {
    const read = { account: 1, ids: "4,5", rows }
    expect(standingRead(read, 1, "4,5")).toBe(read)
    expect(standingRead(read, 1, "4,5,6")).toBe(read)
  })

  it("has nothing of another account, with or without a UID in its exports", () => {
    expect(standingRead({ account: 1, ids: "4,5", rows }, 2, "7,8")).toBeUndefined()
    expect(standingRead({ account: null, ids: "4,5", rows }, 2, "7,8")).toBeUndefined()
    expect(standingRead(undefined, 1, "4,5")).toBeUndefined()
  })

  it("does not take what was kept for one account without exports for another's", () => {
    const read = { account: 1, ids: "", rows }
    expect(standingRead(read, 1, "")).toBe(read)
    expect(standingRead(read, 2, "")).toBeUndefined()
    expect(standingRead(read, null, "")).toBeUndefined()
  })

  it("lets an error stand only for the exports it was of", () => {
    const failed = { account: 1, ids: "4,5", error: "made-up failure" }
    expect(standingRead(failed, 1, "4,5")).toBe(failed)
    expect(standingRead(failed, 1, "4,5,6")).toBeUndefined()
  })
})

describe("what is asked of an account's snapshots", () => {
  it("is the exports still kept and the newest snapshot saved, the unsaved row aside", () => {
    expect(askedOf([row(-1, true), row(8, true), row(7, true), row(3, false)])).toEqual({
      ids: "8,7",
      newest: 8,
    })
    expect(askedOf([])).toEqual({ ids: "", newest: 0 })
  })

  it("changes when an old file is saved late, though the kept exports are the same", () => {
    const before = askedOf([row(8, true), row(7, true), row(3, false)])
    const after = askedOf([row(8, true), row(7, true), row(9, false), row(3, false)])
    expect(after.ids).toBe(before.ids)
    expect(after.newest).not.toBe(before.newest)
  })
})

/** Stands in for the page with the theater or the Abyss shown. */
function Page() {
  return useChallengeHistory(true)
}

describe("when the challenges' history is read", () => {
  const asked = vi.mocked(getChallengeHistory)

  /** The page shows the account 1 with the snapshots `list`. */
  async function show(list: Snapshot[], mounted: "mounted" | "anew" = "mounted") {
    if (mounted === "anew") {
      react.held = false
      react.deps = undefined
    }
    shown.list = list
    Page()
    // The read's answer, and what follows it.
    await new Promise(resolve => setTimeout(resolve, 0))
  }

  beforeEach(() => {
    asked.mockClear()
  })

  it("is read once for the same snapshots, and again when one is saved without an export", async () => {
    const held = [row(8, true), row(7, true)]
    await show(held, "anew")
    expect(asked).toHaveBeenCalledTimes(1)
    expect(asked).toHaveBeenLastCalledWith(1, [8, 7])
    // The page opened again shows what was read.
    await show(held, "anew")
    expect(asked).toHaveBeenCalledTimes(1)

    // An old file is saved late: its export goes at once, what it told to what is kept.
    const late = [...held, row(9, false)]
    await show(late)
    expect(asked).toHaveBeenCalledTimes(2)
    expect(asked).toHaveBeenLastCalledWith(1, [8, 7])
    await show(late, "anew")
    expect(asked).toHaveBeenCalledTimes(2)
  })

  it("asks for what was kept of an account none of whose exports are left", async () => {
    const floors = Array.from({ length: 4 }, () => [3, 3, 3])
    asked.mockResolvedValueOnce({
      theater: [{ takenAt: 1, theater: { season: 30 } }],
      // One with a floor missing says nothing.
      abyss: [
        { start: 1_000, floors },
        { start: 2_000, floors: floors.slice(1) },
      ],
    })
    await show([row(12, false)], "anew")
    expect(asked).toHaveBeenCalledTimes(1)
    expect(asked).toHaveBeenLastCalledWith(1, [])
    const { sights, chambers } = Page()
    expect(sights?.map(sight => sight.theater.season)).toEqual([30])
    expect(chambers).toEqual([{ start: 1_000_000, floors }])
  })
})
