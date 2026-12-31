// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { AbyssPeriod } from "@/domain/account"
import { CHINA, serverDate } from "@/domain/gameTime"
import { abyssStart } from "@/domain/overviewData"
import { heldPeriod, listedPeriods, pastAbyss } from "./abyssBook"

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Seasons 124 and 125 opened on 16 October and 16 November 2026, 126 on 16 December. */
const opened = (month: number, hour = 4) => Date.UTC(2026, month - 1, 16, hour - 8)

const period = (season: number, stars = 36): AbyssPeriod => ({
  season,
  floor: 12,
  chamber: 3,
  stars,
  picked: [{ key: "FakeOne", times: 9 }],
  figures: {},
})
const running = (stars: number) => ({
  abyss: { start: opened(11), end: opened(12) - 1000, stars, maxStars: 36 },
})
const account = (book?: AbyssPeriod[], stars?: number) => ({
  endgame: book && { abyss: book },
  tasks: stars === undefined ? undefined : running(stars),
})
const NOVEMBER = opened(11) + 5 * DAY

describe("the record book's entry for the snapshot's own period", () => {
  it("is the one that opened when the tasks say the period did", () => {
    const book = [period(124), period(125)]
    expect(heldPeriod(account(book, 30), 0, CHINA)).toBe(book[1])
    expect(heldPeriod(account([period(123), period(124)], 30), 0, CHINA)).toBeUndefined()
    expect(heldPeriod(account(undefined, 30), 0, CHINA)).toBeUndefined()
  })

  it("goes by when the snapshot was taken where the tasks have no period", () => {
    const book = [period(124), period(125)]
    expect(heldPeriod(account(book), NOVEMBER, CHINA)).toBe(book[1])
    expect(heldPeriod(account(book), opened(11) - HOUR, CHINA)).toBe(book[0])
  })
})

describe("the periods before the running one", () => {
  it("lists them the oldest first", () => {
    const book = [period(124), period(125)]
    expect(pastAbyss(book, book[1])).toEqual([book[0]])
    expect(pastAbyss([...book].reverse(), undefined)).toEqual(book)
    expect(pastAbyss(undefined, undefined)).toEqual([])
  })

  it("keeps the newest when the book holds more than asked for", () => {
    const many = Array.from({ length: 12 }, (_, i) => period(20 - i))
    const past = pastAbyss(many, many[0])
    expect(past.map(({ season }) => season)).toEqual([12, 13, 14, 15, 16, 17, 18, 19])
    expect(pastAbyss(many, undefined, 2).map(({ season }) => season)).toEqual([19, 20])
  })
})

describe("the periods the Challenges page lists", () => {
  it("has none without a record book, even while a period runs", () => {
    expect(listedPeriods(account(undefined, 30), NOVEMBER, CHINA)).toEqual([])
    expect(listedPeriods(account([], 30), NOVEMBER, CHINA)).toEqual([])
  })

  it("lists the newest first, with the running one the book lacks on top", () => {
    const rows = listedPeriods(account([period(123, 33), period(124)], 30), NOVEMBER, CHINA)
    expect(rows.map(row => [row.start, row.end, row.stars, row.current])).toEqual([
      [opened(11), opened(12) - 1000, 30, true],
      [opened(10), opened(11), 36, false],
      [opened(9), opened(10), 33, false],
    ])
    expect(rows[0]?.record).toBeUndefined()
    // The row has its season for an id, as it will once the book has the period.
    expect(rows[0]?.id).toBe(125)
    expect(rows.every(row => row.blessing !== undefined)).toBe(true)
  })

  it("counts the seasons on past the table, and lists the running one once", () => {
    // The table grows with each game version, so its last season is picked from it.
    let last = 1
    while (abyssStart(last + 1, CHINA) !== undefined) last++
    const { year, month } = serverDate(abyssStart(last, CHINA) ?? 0, CHINA)
    // Two periods on: the 16th of the second month after, 04:00 in China.
    const start = Date.UTC(year, month + 1, 16, 4 - 8)
    const tasks = { abyss: { start, end: start + 28 * DAY, stars: 30, maxStars: 36 } }
    const book = [period(last), period(last + 1), period(last + 2, 27)]
    const rows = (of: AbyssPeriod[]) =>
      listedPeriods({ endgame: { abyss: of }, tasks }, start + DAY, CHINA).map(
        ({ id, stars, current, record }) => [id, stars, current, record !== undefined],
      )
    expect(rows(book)).toEqual([
      [last + 2, 30, true, true],
      [last + 1, 36, false, true],
      [last, 36, false, true],
    ])
    // Until the book has it, the period before it is not taken for it.
    expect(rows(book.slice(0, 2))).toEqual([
      [last + 2, 30, true, false],
      [last + 1, 36, false, true],
      [last, 36, false, true],
    ])
    const [running] = listedPeriods({ endgame: { abyss: book }, tasks }, start + DAY, CHINA)
    expect(running).toMatchObject({ start, end: tasks.abyss.end })
  })

  it("lists the running one once where the book has it, with the higher stars", () => {
    const rows = listedPeriods(account([period(124), period(125, 27)], 33), NOVEMBER, CHINA)
    expect(rows.map(({ id, stars, current }) => [id, stars, current])).toEqual([
      [125, 33, true],
      [124, 36, false],
    ])
    expect(rows[0]?.record?.season).toBe(125)
    // The book was opened after more stars were won in the same login.
    const later = listedPeriods(account([period(124), period(125, 36)], 12), NOVEMBER, CHINA)
    expect(later[0]?.stars).toBe(36)
  })

  it("gives the running one its stars by chamber, when they are its own and add up", () => {
    const floors = [
      [3, 3, 3],
      [3, 3, 3],
      [3, 3, 2],
      [3, 1, 0],
    ]
    const chambers = (start: number) => ({ abyssChambers: { start, floors } })
    const rows = (book: AbyssPeriod[], stars: number, start = opened(11)) =>
      listedPeriods({ ...account(book, stars), ...chambers(start) }, NOVEMBER, CHINA)
    // Whether the book has the period or not, and no other period.
    expect(rows([period(124)], 30).map(row => row.floors)).toEqual([floors, undefined])
    expect(rows([period(124), period(125, 27)], 30)[0]?.floors).toBe(floors)
    // The book knows of more stars than the chambers tell.
    expect(rows([period(124), period(125, 33)], 30)[0]?.floors).toBeUndefined()
    // Another period's chambers.
    expect(rows([period(124)], 30, opened(10))[0]?.floors).toBeUndefined()
    expect(listedPeriods(account([period(124)], 30), NOVEMBER, CHINA)[0]?.floors).toBeUndefined()
  })

  it("gives a past one the stars by chamber another snapshot told, when they add up", () => {
    const floors = (last: number) => [
      [3, 3, 3],
      [3, 3, 3],
      [3, 3, 3],
      [3, 3, last],
    ]
    const seen = [
      { start: opened(9), floors: floors(1) },
      { start: opened(10), floors: floors(3) },
      { start: opened(11), floors: floors(2) },
    ]
    const rows = (own: object = {}) =>
      listedPeriods(
        { ...account([period(123, 34), period(124, 36)], 35), ...own },
        NOVEMBER,
        CHINA,
        seen,
      ).map(row => row.floors?.flat().at(-1))
    expect(rows()).toEqual([2, 3, 1])
    // The snapshot's own come first, and where they do not add up the other's are taken.
    const own = [[3, 3, 2], ...floors(3).slice(1)]
    expect(rows({ abyssChambers: { start: opened(11), floors: own } })).toEqual([3, 3, 1])
    expect(rows({ abyssChambers: { start: opened(11), floors: floors(0) } })).toEqual([2, 3, 1])
    // More stars were won after the last snapshot of the period.
    const later = listedPeriods(account([period(123, 35)]), NOVEMBER, CHINA, seen)
    expect(later[0]?.floors).toBeUndefined()
    // A server that keeps another clock opens the period at another moment.
    const america = -5
    expect(
      listedPeriods(account([period(124)]), NOVEMBER, america, seen)[0]?.floors,
    ).toBeUndefined()
  })

  it("matches the chambers of a season the table lacks", () => {
    let last = 1
    while (abyssStart(last + 1, CHINA) !== undefined) last++
    const { year, month } = serverDate(abyssStart(last, CHINA) ?? 0, CHINA)
    // The period after the table's last: the 16th of the month after, 04:00 in China.
    const start = Date.UTC(year, month, 16, 4 - 8)
    const floors = Array.from({ length: 4 }, () => [3, 3, 3])
    const [row] = listedPeriods(account([period(last + 1)]), start + 40 * DAY, CHINA, [
      { start, floors },
    ])
    expect(row?.start).toBeUndefined()
    expect(row?.floors).toBe(floors)
  })

  it("shows the running one where the book has no other", () => {
    const rows = listedPeriods(account([period(125, 27)], 27), NOVEMBER, CHINA)
    expect(rows).toHaveLength(1)
  })

  it("lists only the book where the tasks have no period", () => {
    const rows = listedPeriods(account([period(123), period(124)]), NOVEMBER, CHINA)
    expect(rows.map(({ id, current }) => [id, current])).toEqual([
      [124, false],
      [123, false],
    ])
  })

  it("keeps a season the table lacks, without its dates", () => {
    const rows = listedPeriods(account([period(124), period(9_999)]), NOVEMBER, CHINA)
    expect(rows[0]).toMatchObject({ id: 9_999, stars: 36, current: false })
    expect(rows[0]?.start).toBeUndefined()
    expect(rows[0]?.end).toBeUndefined()
  })

  it("dates a period by the account's server", () => {
    const america = -5
    const [row] = listedPeriods(account([period(124)]), NOVEMBER, america)
    // The same clock time, 13 hours later.
    expect(row?.start).toBe(opened(10) + 13 * HOUR)
    expect(row?.end).toBe(opened(11) + 13 * HOUR)
  })
})
