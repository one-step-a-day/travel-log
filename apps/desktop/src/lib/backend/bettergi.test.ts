// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { expect, it } from "vitest"
import { parseBetterGiSetup } from "./bettergi"

it("parses BetterGI bundled-copy setup progress", () => {
  expect(parseBetterGiSetup({ phase: "downloading", downloaded: 10, total: 20 })).toEqual({
    phase: "downloading",
    downloaded: 10,
    total: 20,
  })
  expect(parseBetterGiSetup({ phase: "extracting", downloaded: 20, total: null })).toEqual({
    phase: "extracting",
    downloaded: 20,
    total: null,
  })
  expect(parseBetterGiSetup({ phase: "other", downloaded: 1, total: 2 })).toBeNull()
  expect(parseBetterGiSetup({ phase: "verifying", downloaded: "1", total: 2 })).toBeNull()
  expect(parseBetterGiSetup({ phase: "verifying", downloaded: 1, total: "2" })).toBeNull()
})
