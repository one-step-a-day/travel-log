// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it, vi } from "vitest"
import brandArt from "@/brand-art.css?raw"

// Read when the module loads; there is no address here.
vi.mock("@/lib/route", () => ({ useRoute: vi.fn() }))

import { groupAt, keepsMark } from "./SettingsNav"

/** Cards one under another from 96 px down the page, 16 apart, with 24 under the last. */
function page(heights: Record<string, number>, view: number) {
  let top = 96
  const cards = Object.entries(heights).map(([key, height]) => {
    const card = { key, top }
    top += height + 16
    return card
  })
  const room = top - 16 + 24 - view
  return { cards, room, at: (scrollTop: number) => groupAt(cards, scrollTop, room, view) }
}

const HEIGHTS = {
  general: 377,
  ui: 377,
  guides: 256,
  launcher: 353,
  sync: 255,
  ingame: 163,
  wishes: 320,
  data: 378,
  updates: 255,
}
/** Where the page has no launcher, administrator rights or updates. */
const SIX = { general: 377, ui: 377, guides: 256, sync: 255, wishes: 320, data: 378 }

describe("the group the settings page is at", () => {
  it("is the first at the top of the page", () => {
    expect(page(HEIGHTS, 767).at(0)).toBe("general")
  })

  it("moves on as the next card nears the top of the view", () => {
    const { cards, at } = page(HEIGHTS, 767)
    const ui = cards[1]?.top ?? 0
    expect(at(ui - 97)).toBe("general")
    expect(at(ui - 96)).toBe("ui")
    // Where a jump puts the card, 24 px under the top, it is still that card's.
    expect(at(ui - 24)).toBe("ui")
  })

  it("reaches the last groups by the bottom, though their cards stay low in the view", () => {
    const { cards, room, at } = page(HEIGHTS, 767)
    expect((cards.at(-1)?.top ?? 0) - room).toBeGreaterThan(400)
    expect(at(room)).toBe("updates")
  })

  it("gives every group a stretch of the scroll, in order, whatever the window's height", () => {
    for (const heights of [HEIGHTS, SIX]) {
      for (const view of [567, 767, 1047, 1407, 2079]) {
        const { room, at } = page(heights, view)
        const seen: (string | undefined)[] = []
        for (let scrollTop = 0; scrollTop <= room; scrollTop += 8) {
          if (seen.at(-1) !== at(scrollTop)) seen.push(at(scrollTop))
        }
        expect(seen).toEqual(Object.keys(heights))
      }
    }
  })

  it("is the first at the top of a window so tall that the page scrolls less than it shows", () => {
    const tall = page(HEIGHTS, 2079)
    expect(tall.room).toBeLessThan(2079 - 96)
    expect(tall.at(0)).toBe("general")
    expect(tall.at(tall.room)).toBe("updates")
  })

  it("is the first when the page has nothing to scroll", () => {
    const short = page({ general: 377, ui: 377 }, 1047)
    expect(short.room).toBeLessThan(0)
    expect(short.at(0)).toBe("general")
  })

  it("is none without cards", () => {
    expect(groupAt([], 0, 100, 500)).toBeUndefined()
  })
})

describe("the mark of a group jumped to, once the user scrolls", () => {
  const order = Object.keys(HEIGHTS)

  it("stays while the page comes back from where it was to the group", () => {
    // Jumped to from the top; the card cannot reach the top, so the page reads the last group.
    expect(keepsMark(order, "ingame", "updates", "updates")).toBe(true)
    expect(keepsMark(order, "ingame", "updates", "data")).toBe(true)
    expect(keepsMark(order, "ingame", "updates", "wishes")).toBe(true)
  })

  it("follows the page from the group on, and past where the user took hold", () => {
    expect(keepsMark(order, "ingame", "updates", "ingame")).toBe(false)
    expect(keepsMark(order, "ingame", "updates", "sync")).toBe(false)
    expect(keepsMark(order, "ingame", "launcher", "sync")).toBe(true)
    expect(keepsMark(order, "ingame", "launcher", "guides")).toBe(false)
  })

  it("follows at once where the page reads the group itself", () => {
    expect(keepsMark(order, "sync", "sync", "sync")).toBe(false)
    expect(keepsMark(order, "sync", "sync", "ingame")).toBe(false)
    expect(keepsMark(order, "sync", "sync", "launcher")).toBe(false)
  })
})

describe("the settings rail's theme", () => {
  it("does not take the main side rail's palette", () => {
    expect(brandArt).toMatch(/nav\[aria-label\]\[data-side-rail\]/)
    expect(brandArt).not.toMatch(/nav\[aria-label\](?!\[data-side-rail\])/)
  })
})
