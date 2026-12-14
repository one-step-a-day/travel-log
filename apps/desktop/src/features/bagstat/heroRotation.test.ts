// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { HERO_COUNT, nextHero } from "./heroRotation"

describe("the report's header rotation", () => {
  it("moves on to the next header on every generation", () => {
    expect(nextHero(null)).toBe(1)
    expect(nextHero(1)).toBe(2)
    expect(nextHero(17)).toBe(HERO_COUNT)
  })

  it("starts over after the last header", () => {
    expect(nextHero(HERO_COUNT)).toBe(1)
  })

  it("starts from the first header for a value it cannot use", () => {
    expect(nextHero(0)).toBe(1)
    expect(nextHero(HERO_COUNT + 1)).toBe(1)
    expect(nextHero(1.5)).toBe(1)
  })
})
