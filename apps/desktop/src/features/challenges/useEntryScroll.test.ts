// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useEntryScroll } from "./useEntryScroll"

/**
 * Just enough of React to run the hook with no DOM: refs kept across renders, and a layout effect
 * that runs again when its dependencies change or the page is shown again.
 */
const react = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  at: 0,
  deps: undefined as unknown[] | undefined,
}))

vi.mock("react", async original => ({
  ...(await original<typeof import("react")>()),
  useRef(initial: unknown) {
    react.refs[react.at] ??= { current: initial }
    return react.refs[react.at++]
  },
  useLayoutEffect(effect: () => void, deps: unknown[]) {
    if (react.deps && deps.every((d, i) => Object.is(d, react.deps?.[i]))) return
    react.deps = deps
    effect()
  },
}))

/** The page's section, and where it is scrolled. */
const section = { scrollTop: 0 }

/** Stands in for the page: runs the hook with `view` shown for the account `owner`. */
function Page({ view, owner = 1 }: { view: string; owner?: number }) {
  react.at = 0
  return useEntryScroll(view, owner)
}

/** Another page is shown and then this one again, as Activity does it: still on `view` at first. */
function hideAndShow(view: string, owner?: number) {
  react.deps = undefined
  Page({ view, owner })
}

beforeEach(() => {
  vi.stubGlobal("document", { querySelector: () => section })
  react.refs = []
  react.deps = undefined
  section.scrollTop = 0
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("useEntryScroll", () => {
  it("leaves the page alone for a view its own tabs pick, and when it is shown again as left", () => {
    const pick = Page({ view: "abyss" })
    section.scrollTop = 500
    pick("theater")
    Page({ view: "theater" })
    expect(section.scrollTop).toBe(500)
    hideAndShow("theater")
    expect(section.scrollTop).toBe(500)
  })

  it("opens at the top on another view come to from elsewhere", () => {
    Page({ view: "abyss" })
    section.scrollTop = 500
    // The page is back as it was left, and only then follows the address.
    hideAndShow("abyss")
    expect(section.scrollTop).toBe(500)
    Page({ view: "theater" })
    expect(section.scrollTop).toBe(0)
  })

  it("forgets a pick of the view already shown", () => {
    const pick = Page({ view: "abyss" })
    pick("abyss")
    section.scrollTop = 500
    hideAndShow("abyss")
    Page({ view: "theater" })
    expect(section.scrollTop).toBe(0)
    // One that came to nothing does not excuse the next view either.
    Page({ view: "theater" })("stygian")
    section.scrollTop = 300
    Page({ view: "abyss" })
    expect(section.scrollTop).toBe(0)
  })

  it("opens at the top for another account, in front or behind another page", () => {
    Page({ view: "abyss" })
    section.scrollTop = 500
    Page({ view: "abyss", owner: 2 })
    expect(section.scrollTop).toBe(0)
    section.scrollTop = 400
    hideAndShow("abyss", 2)
    expect(section.scrollTop).toBe(400)
    Page({ view: "abyss", owner: 1 })
    expect(section.scrollTop).toBe(0)
  })
})
