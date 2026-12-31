// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { ListedPeriod } from "@/domain/abyssBook"
import type { AbyssPeriod } from "@/domain/account"
import {
  figureRank,
  figureRecords,
  periodBefore,
  pickTotals,
  recordedPeriods,
  starSummary,
} from "./abyssStats"

type Fields = Partial<Pick<AbyssPeriod, "picked" | "figures">> & { stars?: number }

/** A listed period with a record of made-up values. */
function listed(id: number, { stars = 36, picked = [], figures = {} }: Fields = {}): ListedPeriod {
  const record = { season: id, floor: 12, chamber: 3, stars, picked, figures }
  return { id, stars, record, current: false }
}
const book = (...periods: ListedPeriod[]) => recordedPeriods(periods)

describe("the recorded periods", () => {
  it("leaves out the running one the book lacks, and lists the oldest first", () => {
    const running: ListedPeriod = { id: 1_000, stars: 30, current: true }
    expect(recordedPeriods([running, listed(9), listed(7), listed(8)]).map(p => p.id)).toEqual([
      7, 8, 9,
    ])
  })
})

describe("the stars across periods", () => {
  it("counts the periods, those with every star and the average", () => {
    expect(
      starSummary(book(listed(1, { stars: 30 }), listed(2), listed(3, { stars: 33 }))),
    ).toEqual({ recorded: 3, full: 1, streak: 1, average: 33 })
    expect(starSummary([])).toEqual({ recorded: 0, full: 0, streak: 0, average: 0 })
  })

  it("counts the period the snapshot was taken in as any other", () => {
    const running = (stars: number): ListedPeriod => ({ ...listed(3, { stars }), current: true })
    expect(starSummary(book(listed(1, { stars: 30 }), listed(2), running(12)))).toEqual({
      recorded: 3,
      full: 1,
      streak: 1,
      average: 26,
    })
    expect(starSummary(book(listed(1, { stars: 30 }), listed(2), running(36)))).toEqual({
      recorded: 3,
      full: 2,
      streak: 2,
      average: 34,
    })
  })

  it("finds the longest run of full stars, which a period not played breaks", () => {
    const periods = [1, 2, 3, 5, 6, 7, 8].map(id => listed(id, { stars: id === 2 ? 35 : 36 }))
    // 3 alone, then 5 to 8: 4 was not played.
    expect(starSummary(book(...periods)).streak).toBe(4)
    expect(starSummary(book(listed(1), listed(2), listed(4))).streak).toBe(2)
  })
})

describe("the characters fielded most", () => {
  const a = { key: "FakeA", times: 10 }
  const b = { key: "FakeB", times: 8 }

  it("adds up each character's times and the periods that list them", () => {
    const totals = pickTotals(
      book(
        listed(1, { picked: [a, b] }),
        listed(2, { picked: [{ key: "FakeB", times: 12 }] }),
        listed(3, { picked: [{ key: "FakeC", times: 20 }, a] }),
      ),
    )
    expect(totals).toEqual([
      { key: "FakeA", times: 20, periods: 2 },
      { key: "FakeB", times: 20, periods: 2 },
      { key: "FakeC", times: 20, periods: 1 },
    ])
  })

  it("counts a period once for a character it lists twice", () => {
    expect(pickTotals(book(listed(1, { picked: [a, a] })))).toEqual([
      { key: "FakeA", times: 20, periods: 1 },
    ])
  })
})

describe("the figures across periods", () => {
  const periods = book(
    listed(1, { figures: { strike: { value: 500, by: "FakeA" }, skills: { value: 40 } } }),
    listed(2, { figures: { strike: { value: 900, by: "FakeB" } } }),
    listed(3, { figures: { strike: { value: 900, by: "FakeC" }, skills: { value: 40 } } }),
    listed(4),
  )

  it("keeps the highest of each, the earliest of a tie", () => {
    const records = figureRecords(periods)
    expect(records.strike).toMatchObject({ value: 900, by: "FakeB" })
    expect(records.strike?.period.id).toBe(2)
    expect(records.skills?.period.id).toBe(1)
    expect(records.defeats).toBeUndefined()
  })

  it("ranks a period among those that have the figure, ties sharing a place", () => {
    expect(figureRank(periods, "strike", 2)).toEqual({ rank: 1, of: 3 })
    expect(figureRank(periods, "strike", 3)).toEqual({ rank: 1, of: 3 })
    expect(figureRank(periods, "strike", 1)).toEqual({ rank: 3, of: 3 })
    expect(figureRank(periods, "strike", 4)).toBeUndefined()
    expect(figureRank(periods, "bursts", 1)).toBeUndefined()
  })

  it("finds the recorded period before one, also for one the book lacks", () => {
    expect(periodBefore(periods, 3)?.id).toBe(2)
    expect(periodBefore(periods, 1)).toBeUndefined()
    expect(periodBefore(periods, 1_000)?.id).toBe(4)
  })
})
