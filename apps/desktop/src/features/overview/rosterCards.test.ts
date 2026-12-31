// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import brandArt from "@/brand-art.css?raw"

/** The declarations of the first block whose selector text starts with `selector`. */
function rules(selector: string) {
  const at = brandArt.indexOf(selector)
  expect(at, selector).toBeGreaterThanOrEqual(0)
  return brandArt.slice(at, brandArt.indexOf("}", at))
}

function hex(css: string, property: string) {
  const found = new RegExp(`${property}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1]
  expect(found, `${property} in a hex colour`).toBeDefined()
  return (found as string).toLowerCase()
}

function channel(color: string, at: number) {
  const value = Number.parseInt(color.slice(at, at + 2), 16) / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function luminance(color: string) {
  return 0.2126 * channel(color, 1) + 0.7152 * channel(color, 3) + 0.0722 * channel(color, 5)
}

function contrast(a: string, b: string) {
  const [la, lb] = [luminance(a), luminance(b)]
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

describe.each([
  [
    "light, the slate card",
    ':root:not(.dark) [data-page="overview"] [data-roster] > .glass {',
    ':root:not(.dark) [data-page="overview"] [data-roster] > .glass h2::before {',
  ],
  [
    "dark, the cream card",
    ':root.dark [data-page="overview"] [data-roster] > .glass {',
    ':root.dark [data-page="overview"] [data-roster] > .glass h2::before {',
  ],
])("%s", (_, cardSelector, starSelector) => {
  const card = rules(cardSelector)
  const background = hex(card, "background-color")

  it("keeps every text colour at AA contrast against the card", () => {
    for (const property of [
      "--foreground",
      "--muted",
      "--accent-text",
      "--gold-fg",
      "--purple-fg",
      "--accent-hover",
    ]) {
      const ratio = contrast(hex(card, property), background)
      expect(ratio, `${property} on ${background}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it("keeps the four band swatches visible against the card", () => {
    for (let band = 1; band <= 4; band++) {
      const property = `--roster-band-${band}`
      const ratio = contrast(hex(card, property), background)
      expect(ratio, `${property} on ${background}`).toBeGreaterThanOrEqual(3)
    }
  })

  it("keeps the heading star visible against the card", () => {
    const star = hex(rules(starSelector), "background")
    expect(contrast(star, background)).toBeGreaterThanOrEqual(3)
  })
})
