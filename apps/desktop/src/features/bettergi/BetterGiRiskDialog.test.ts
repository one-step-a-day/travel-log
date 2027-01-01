// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, expect, it } from "vitest"
import {
  acknowledgeBetterGiRisk,
  betterGiRiskTold,
  useBetterGiRiskStore,
} from "./BetterGiRiskDialog"

afterEach(() => {
  useBetterGiRiskStore.setState({ told: false })
})

it("acknowledging the risk is visible to every BetterGI entry point at once", () => {
  expect(betterGiRiskTold()).toBe(false)
  acknowledgeBetterGiRisk()
  expect(betterGiRiskTold()).toBe(true)
  expect(useBetterGiRiskStore.getState().told).toBe(true)
})
