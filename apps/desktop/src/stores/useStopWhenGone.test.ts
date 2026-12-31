// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { expect, it, vi } from "vitest"
import { showing } from "./useStopWhenGone"

it("stops only once the last page showing it has gone", () => {
  const stop = vi.fn()
  const other = vi.fn()
  const leaves = showing(stop)
  const stays = showing(stop)
  const elsewhere = showing(other)
  leaves()
  expect(stop).not.toHaveBeenCalled()
  elsewhere()
  expect(other).toHaveBeenCalledOnce()
  stays()
  expect(stop).toHaveBeenCalledOnce()
  // Shown again later, it stops again.
  showing(stop)()
  expect(stop).toHaveBeenCalledTimes(2)
})
