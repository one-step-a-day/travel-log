// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { lineup } from "./FilterGroups"

describe("lineup", () => {
  it("shows as many as fit, gaps included", () => {
    expect(lineup([50, 50, 50], 162, -1)).toBe(3)
    expect(lineup([50, 50, 50], 161, -1)).toBe(2)
    expect(lineup([50, 50, 50], 40, -1)).toBe(0)
  })

  it("makes room for the picked one when it is not among them", () => {
    expect(lineup([50, 50, 50, 80], 162, 1)).toBe(3)
    expect(lineup([50, 50, 50, 80], 162, 3)).toBe(1)
  })
})
