// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { fontOptions, spanOptions } from "./BagStatPage"

const t = text.bagstat
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2026, 11, day, hour, minute, second).getTime()

// The weekday a day of the fixtures falls on, as the page writes it: the list
// runs Monday to Sunday, so Wednesday is its third.
const weekday = (index: number) => t.weekday(text.planner.weekdays[index] ?? "")
const WEDNESDAY = weekday(2)
const TUESDAY = weekday(1)

// Newest first, as the account's snapshots are listed.
const rows = spanOptions([
  { id: 3, takenAt: at(9, 13, 0, 7) },
  { id: 2, takenAt: at(9, 11, 45, 46) },
  { id: 1, takenAt: at(8, 10, 16, 12) },
])

describe("the span selects' rows", () => {
  it("write a day's date and weekday once, as the heading its rows sit under", () => {
    expect(rows.map(row => row.group)).toEqual([
      `2026-12-09 ${WEDNESDAY}`,
      `2026-12-09 ${WEDNESDAY}`,
      `2026-12-08 ${TUESDAY}`,
    ])
  })

  it("leave a row its time alone, to the second", () => {
    expect(rows.map(row => row.label)).toEqual(["13:00:07", "11:45:46", "10:16:12"])
  })

  it("keep the whole date and time for the frame, which has no heading", () => {
    expect(rows.map(row => row.frame)).toEqual([
      `2026-12-09 ${WEDNESDAY} 13:00:07`,
      `2026-12-09 ${WEDNESDAY} 11:45:46`,
      `2026-12-08 ${TUESDAY} 10:16:12`,
    ])
  })

  it("still mark which of its day a row is", () => {
    expect(rows.map(row => row.badge)).toEqual([t.lastOfDay, t.firstOfDay, t.onlyOfDay])
  })
})

describe("the font picker's rows", () => {
  it("put the device's own fonts first, then the installed families under one heading", () => {
    const rows = fontOptions(["Arial", "Consolas"], "system")
    expect(rows.map(row => row.label)).toEqual([t.report.fontSystem, "Arial", "Consolas"])
    expect(rows.map(row => row.group)).toEqual([
      undefined,
      t.report.fontInstalled(2),
      t.report.fontInstalled(2),
    ])
  })

  it("keep showing a picked family the list no longer holds", () => {
    const rows = fontOptions(["Arial"], "SimSun")
    expect(rows.map(row => row.label)).toEqual([t.report.fontSystem, "SimSun", "Arial"])
    expect(rows.map(row => row.value)).toEqual(["system", "SimSun", "Arial"])
  })

  it("list only the device's own fonts until the installed list arrives", () => {
    expect(fontOptions(null, "system").map(row => row.label)).toEqual([t.report.fontSystem])
  })
})
