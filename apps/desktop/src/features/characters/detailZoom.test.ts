// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { detailZoom, zoomed } from "./detailZoom"

describe("the zoom of a character's details", () => {
  it("leaves the default window and smaller ones as they are", () => {
    for (const [width, height] of [
      [900, 600],
      [1280, 800],
      [1536, 864],
      [2560, 800],
    ] as const) {
      expect(detailZoom(width, height)).toEqual({ page: 1, growth: 1 })
    }
  })

  it("goes by whichever of the width and the height has less room", () => {
    expect(detailZoom(1920, 1040)).toEqual({ page: 1.2, growth: 1.05 })
    expect(detailZoom(2110, 1175)).toEqual({ page: 1.35, growth: 1.25 })
    expect(detailZoom(3440, 1040).page).toBe(1.3)
  })

  it("stops growing", () => {
    expect(detailZoom(3840, 2160)).toEqual({ page: 1.7, growth: 1.7 })
  })

  it("keeps the window's height the same for a block inside a zoomed one", () => {
    expect(zoomed(1.2, 1.5)).toEqual({
      zoom: 1.2 / 1.5,
      "--zoom": 1.2,
      "--pane": "calc((100vh - 129px) / 1.2)",
    })
  })
})
