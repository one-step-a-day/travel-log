// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { spanOptions } from "./BagStatPage"

const t = text.bagstat
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2026, 11, day, hour, minute, second).getTime()

// Newest first, as the account's snapshots are listed.
const rows = spanOptions([
  { id: 3, takenAt: at(9, 13, 0, 7) },
  { id: 2, takenAt: at(9, 11, 45, 46) },
  { id: 1, takenAt: at(8, 10, 16, 12) },
])

describe("the span selects' rows", () => {
  it("write a day's date once, as the heading its rows sit under", () => {
    expect(rows.map(row => row.group)).toEqual(["2026-12-09", "2026-12-09", "2026-12-08"])
  })

  it("leave a row its time alone, to the second", () => {
    expect(rows.map(row => row.label)).toEqual(["13:00:07", "11:45:46", "10:16:12"])
  })

  it("keep the whole date and time for the frame, which has no heading", () => {
    expect(rows.map(row => row.frame)).toEqual([
      "2026-12-09 13:00:07",
      "2026-12-09 11:45:46",
      "2026-12-08 10:16:12",
    ])
  })

  it("still mark which of its day a row is", () => {
    expect(rows.map(row => row.badge)).toEqual([t.lastOfDay, t.firstOfDay, t.onlyOfDay])
  })
})
