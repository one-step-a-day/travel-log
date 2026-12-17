// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition: the naming and picking rules of snapshot export and import.

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { bundleTag, defaultExportIds, defaultImportIndices, importable } from "./snapshotBundle"

const t = text.bagstat
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2026, 11, day, hour, minute, second).getTime()

describe("a snapshot bundle's file name", () => {
  it("carries the account's UID and the first and last time points, whatever order they come in", () => {
    const tag = bundleTag([
      { takenAt: at(16, 10, 31, 25), uid: 211954943 },
      { takenAt: at(15, 10, 38, 9), uid: 211954943 },
    ])
    expect(tag).toBe("211954943_20261215-103809_20261216-103125")
    expect(t.snapshotFile(tag)).toBe(`${t.snapshotPrefix}${tag}.json`)
  })

  it("names one time point by its time alone, and drops the UID when there is none", () => {
    expect(bundleTag([{ takenAt: at(15, 10, 38, 9), uid: 211954943 }])).toBe(
      "211954943_20261215-103809",
    )
    expect(
      bundleTag([
        { takenAt: at(15, 10, 38, 9), uid: null },
        { takenAt: at(16, 10, 31, 25), uid: null },
      ]),
    ).toBe("20261215-103809_20261216-103125")
  })
})

describe("the ticks a dialog opens with", () => {
  const readable = [{ id: 3 }, { id: 2 }, { id: 1 }]

  it("export starts with the span's two ends, once each", () => {
    expect(defaultExportIds(readable, 1, 3)).toEqual([1, 3])
    expect(defaultExportIds(readable, 2, 2)).toEqual([2])
    expect(defaultExportIds(readable, 99, undefined)).toEqual([])
    expect(defaultExportIds(readable, undefined, undefined)).toEqual([])
  })

  it("import starts with every time point this device does not hold yet", () => {
    expect(
      defaultImportIndices([
        { index: 0, existing: true },
        { index: 1, existing: false },
        { index: 2, existing: false },
      ]),
    ).toEqual([1, 2])
  })

  it("leaves out time points past the keep-days limit, which importing would delete at once", () => {
    const points = [
      { index: 0, existing: false, expiring: true },
      { index: 1, existing: false, expiring: false },
      { index: 2, existing: true, expiring: false },
    ]
    expect(defaultImportIndices(points)).toEqual([1])
    expect(points.map(importable)).toEqual([false, true, false])
  })
})
