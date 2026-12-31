// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The brand-art layer sits on top of the app's Tailwind utilities. Keeping its
// panel paint inside the components layer is what lets a component's own
// border, radius, gradient and selection utilities still win; unlayered rules
// would outrank every utility and silently flatten upstream 0.9's cards.

import { describe, expect, it } from "vitest"
import brandArt from "@/brand-art.css?raw"

describe("the brand-art stylesheet", () => {
  it("keeps its panel paint in the components layer so utilities still win", () => {
    const layerStart = brandArt.indexOf("@layer components {")
    expect(layerStart).toBeGreaterThanOrEqual(0)
    const layerEnd = brandArt.indexOf("\n}\n", layerStart)
    expect(layerEnd).toBeGreaterThan(layerStart)
    for (const selector of [
      ":root:not(.dark) [data-page] .glass {",
      ":root.dark [data-page] .glass {",
      ":root:not(.dark) [data-page] section.glass {",
      ":root.dark [data-page] section.glass {",
    ]) {
      const at = brandArt.indexOf(selector)
      expect(at, selector).toBeGreaterThan(layerStart)
      expect(at, selector).toBeLessThan(layerEnd)
    }
  })

  it("keeps the paper panels free of backdrop blur", () => {
    expect(brandArt).toMatch(
      /:root:not\(\.dark\) \[data-page\] \.glass,\s*:root\.dark \[data-page\] \.glass \{\s*backdrop-filter: none;\s*\}/,
    )
  })
})
