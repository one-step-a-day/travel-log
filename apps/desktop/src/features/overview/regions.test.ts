// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Exploration } from "@/domain/account"
import { CITIES, cityAreas, cityExploration } from "@/domain/overviewData"
import data from "@/generated/zh/overview.json"
import { text } from "@/i18n"
import { detailOrder, formatExploration, regions } from "./regions"

const exploration = (parts: Partial<Exploration>): Exploration => ({
  statues: new Map(),
  reputation: new Map(),
  offerings: new Map(),
  ...parts,
})

describe("formatExploration", () => {
  it("shows one decimal, rounded down", () => {
    expect(formatExploration(0.972)).toBe("97.2%")
    expect(formatExploration(0.5)).toBe("50.0%")
    expect(formatExploration(0)).toBe("0.0%")
  })

  it("reads 100% only when fully explored", () => {
    expect(formatExploration(1)).toBe("100%")
    expect(formatExploration(0.9999)).toBe("99.9%")
  })

  it("shows a dash when the share is unknown", () => {
    expect(formatExploration(null)).toBe(text.regions.unknownPercent)
  })
})

describe("regions", () => {
  const first = CITIES[0]
  const id = first?.id ?? 0
  const areas: Record<string, { city: number; total: number; name: string }> = data.areas
  const [area, { total }] = Object.entries(areas).find(([, a]) => a.city === id) ?? [
    "0",
    { total: 0 },
  ]

  it("leaves out cities without a statue, reputation or points", () => {
    expect(regions(exploration({}))).toEqual([])
    expect(
      regions(exploration({ statues: new Map([[id, 0]]), explore: new Map([[Number(area), 0]]) })),
    ).toEqual([])
  })

  it("shows a city with exploration points only, its share from those points", () => {
    const explore = new Map([[Number(area), 1]])
    const list = regions(exploration({ explore }))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id,
      fraction: cityExploration(id, explore),
      statue: 0,
      reputation: 0,
      offerings: [],
    })
    expect(list[0]?.fraction).toBeGreaterThan(0)
  })

  it("shows a city with a statue only, its share unknown and no areas without points", () => {
    const list = regions(exploration({ statues: new Map([[id, 7]]) }))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id, name: first?.name, fraction: null, statue: 7, areas: [] })
    // Nor where the file has points for another city alone.
    const other = Object.entries(areas).find(([, a]) => a.city !== id && a.total > 0)?.[0] ?? "0"
    const elsewhere = regions(
      exploration({ statues: new Map([[id, 7]]), explore: new Map([[Number(other), 1]]) }),
    )
    expect(elsewhere.find(region => region.id === id)).toMatchObject({ fraction: null, areas: [] })
  })

  it("keeps the reputation level and the offerings above level 0, in the city's order", () => {
    const city = CITIES.find(c => c.offerings.length > 1)
    const [one, two] = city?.offerings ?? []
    const list = regions(
      exploration({
        reputation: new Map([[city?.id ?? 0, 3]]),
        offerings: new Map([
          [two?.id ?? 0, 4],
          [one?.id ?? 0, 12],
          [-1, 9],
        ]),
      }),
    )
    expect(list[0]).toMatchObject({ statue: 0, reputation: 3 })
    expect(list[0]?.offerings).toEqual([
      { ...one, level: 12 },
      { ...two, level: 4 },
    ])
    const none = regions(exploration({ reputation: new Map([[city?.id ?? 0, 3]]) }))
    expect(none[0]?.offerings).toEqual([])
  })

  it("lists the city's areas in order, each share capped at its total", () => {
    const explore = new Map([[Number(area), total * 2]])
    const list = regions(exploration({ explore }))[0]?.areas ?? []
    expect(list).toEqual(cityAreas(id, explore))
    expect(list.map(a => a.id)).toEqual(list.map(a => a.id).toSorted((a, b) => a - b))
    expect(list.length).toBe(Object.values(areas).filter(a => a.city === id).length)
    const done = list.find(a => a.id === Number(area))
    expect(done?.fraction).toBe(1)
    expect(done?.name).toBe(areas[area]?.name)
    expect(list.filter(a => a.id !== Number(area)).every(a => a.fraction === 0)).toBe(true)
  })

  it("gives every city of the table its emblem and color, and the table's art", () => {
    const list = regions(exploration({ statues: new Map(CITIES.map(c => [c.id, 1])) }))
    expect(list.map(region => region.id)).toEqual(CITIES.map(c => c.id))
    for (const region of list) {
      expect(region.emblem).toMatch(/^UI_ChapterIcon_/)
      expect(region.hue).not.toBe("")
      expect(region.art).toBe(CITIES.find(c => c.id === region.id)?.card)
    }
  })
})

describe("detailOrder", () => {
  it("puts the details after the last card of the open card's row", () => {
    // Eight cards, four a row: orders 0 to 14, the rows end at 6 and 14.
    expect([0, 3, 4, 7].map(at => detailOrder(at, 4, 8))).toEqual([7, 7, 15, 15])
    expect([0, 7].map(at => detailOrder(at, 8, 8))).toEqual([15, 15])
  })

  it("stops at the last card where the last row is short", () => {
    expect(detailOrder(5, 4, 6)).toBe(11)
    expect(detailOrder(1, 8, 3)).toBe(5)
    expect(detailOrder(0, 4, 6)).toBe(7)
  })
})
