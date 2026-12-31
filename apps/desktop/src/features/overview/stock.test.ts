// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import type { Snapshot, Summary } from "@/lib/backend"
import { stock } from "./stock"

const snapshot = (id: number, summary: Partial<Summary>): Snapshot => ({
  id,
  takenAt: id,
  importedAt: id,
  source: "Teyvat.me",
  uid: null,
  summary: {
    characters: 10,
    weapons: 20,
    artifacts: 30,
    materials: 40,
    mora: 1000,
    primogems: 100,
    artifacts4: 5,
    artifacts3: 6,
    essence: 0,
    ...summary,
  },
  hasRaw: true,
  review: false,
  session: null,
  live: false,
})

const { stock: tiles, number } = text

describe("stock", () => {
  it("writes what the snapshot has, Mora in short", () => {
    const older = [snapshot(1, {})]
    const now = snapshot(2, { mora: 127_000, primogems: 40 })
    expect(stock(now, older, "mora")).toEqual({
      value: number.unit("12.7", number.units.tenThousand),
      number: 127_000,
    })
    expect(stock(now, older, "primogems")).toEqual({ value: "40", number: 40 })
  })

  it("shows a dash and nothing else for a currency no snapshot knew", () => {
    expect(stock(snapshot(2, { mora: null }), [snapshot(1, { mora: null })], "mora")).toEqual({
      value: number.missing,
    })
  })

  it("shows the last known value of a currency the file lacks, saying where it is from", () => {
    const takenAt = new Date(2026, 10, 15, 21, 4).getTime()
    const older = [{ ...snapshot(1, { mora: 127_000 }), takenAt }]
    expect(stock(snapshot(2, { mora: null }), older, "mora")).toEqual({
      value: number.unit("12.7", number.units.tenThousand),
      number: 127_000,
      borrowed: true,
      note: tiles.borrowed("11-15 21:04"),
    })
  })
})
