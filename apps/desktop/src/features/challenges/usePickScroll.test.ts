// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, describe, expect, it, vi } from "vitest"
import { usePickScroll } from "./usePickScroll"

/**
 * Just enough of React to run the hook with no DOM: a ref kept across renders, and a layout
 * effect that runs again when its dependencies change or the page is shown again.
 */
const react = vi.hoisted(() => ({
  ref: undefined as { current: unknown } | undefined,
  deps: undefined as unknown[] | undefined,
}))

vi.mock("react", async original => ({
  ...(await original<typeof import("react")>()),
  useRef(initial: unknown) {
    react.ref ??= { current: initial }
    return react.ref
  },
  useLayoutEffect(effect: () => void, deps: unknown[]) {
    if (react.deps && deps.every((d, i) => Object.is(d, react.deps?.[i]))) return
    react.deps = deps
    effect()
  },
}))

/** The page's section and, 100 under its top, the grid: laid out unless `offsetParent` is null. */
const page = { scrollTop: 0 }
const grid = { offsetParent: {} as object | null, offsetTop: 100, closest: () => page }
const ref = { current: grid as unknown as HTMLElement }

/** The picked period's row in the column. */
const row = { scrollIntoView: vi.fn() }
const rowRef = { current: row as unknown as HTMLElement }

/** Stands in for the split: runs the hook with `picked` shown. */
const Split = (picked: number | null) => usePickScroll(ref, rowRef, picked)

/** Another page is shown and then this one again, as Activity does it. */
function hideAndShow(picked: number | null) {
  react.deps = undefined
  Split(picked)
}

beforeEach(() => {
  react.ref = undefined
  react.deps = undefined
  page.scrollTop = 0
  grid.offsetParent = {}
  row.scrollIntoView.mockClear()
})

describe("usePickScroll", () => {
  it("brings the page back to the grid's top for another pick, and no further", () => {
    Split(null)
    page.scrollTop = 800
    Split(3)
    expect(page.scrollTop).toBe(76)
    expect(row.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "nearest" })
    page.scrollTop = 40
    Split(null)
    expect(page.scrollTop).toBe(40)
  })

  it("leaves the page and the column alone when it is shown again", () => {
    Split(null)
    Split(3)
    page.scrollTop = 800
    hideAndShow(3)
    expect(page.scrollTop).toBe(800)
    expect(row.scrollIntoView).toHaveBeenCalledOnce()
  })

  it("moves nothing for a pick in a grid behind another tab", () => {
    Split(null)
    page.scrollTop = 800
    grid.offsetParent = null
    Split(3)
    expect(page.scrollTop).toBe(800)
    expect(row.scrollIntoView).not.toHaveBeenCalled()
    // Shown later, the pick is no longer new.
    grid.offsetParent = {}
    hideAndShow(3)
    expect(page.scrollTop).toBe(800)
  })
})
