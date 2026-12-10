// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The bag statistics page draws one chip per section and takes its wording
// from `bagstat.sections[section]`. A section added to the list without its
// wording shows `undefined` on the page and nothing in the source would say so:
// TypeScript checks the shape of a literal but a missing key on a `Record`-ish
// lookup only shows at runtime. This pins the two together. The page's other
// grouping draws its chips from `materials.tabs[tab]`, which is pinned likewise.

import { describe, expect, it } from "vitest"
import { BAGSTAT_SECTIONS } from "@/domain/bagstat"
import { MATERIAL_TABS } from "@/domain/names"
import { en } from "./en"
import { zh } from "./zh"

describe("the bag statistics page's wording", () => {
  for (const [lang, text] of [
    ["zh", zh],
    ["en", en],
  ] as const) {
    it(`names every section the page prints, in ${lang}`, () => {
      const sections = text.bagstat.sections as Record<string, string>
      const missing = BAGSTAT_SECTIONS.filter(section => {
        const word = sections[section]
        return word === undefined || word.trim() === ""
      })
      expect(missing).toEqual([])
      // Unsorted has a chip of its own, drawn apart from the rest.
      expect(sections.unsorted?.trim()).not.toBe("")
    })

    it(`carries no wording for a section the page never prints, in ${lang}`, () => {
      const known = new Set<string>([...BAGSTAT_SECTIONS, "unsorted"])
      const extra = Object.keys(text.bagstat.sections).filter(section => !known.has(section))
      expect(extra).toEqual([])
    })

    it(`names every tab the page can group by instead, in ${lang}`, () => {
      const tabs = text.materials.tabs as Record<string, string>
      const missing = MATERIAL_TABS.filter(tab => {
        const word = tabs[tab]
        return word === undefined || word.trim() === ""
      })
      expect(missing).toEqual([])
    })
  }
})
