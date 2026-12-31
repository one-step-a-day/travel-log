// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { type ListedPeriod, listedPeriods } from "@/domain/abyssBook"
import { recordedPeriods } from "@/domain/abyssStats"
import type { AbyssPeriod, Account } from "@/domain/account"
import { CHINA } from "@/domain/gameTime"
import { text } from "@/i18n"
import { formatAmount } from "@/lib/format"
import { AbyssOverview } from "./AbyssOverview"
import { AbyssPeriodCard } from "./AbyssPeriodCard"
import { AbyssView } from "./AbyssView"
import { PeriodRow } from "./PeriodSplit"

// The hash it reads as it loads is the browser's.
vi.mock("@/lib/route", () => ({ navigate: () => {} }))

const t = text.challengePage
const DAY = 86_400_000
/** Seasons 124 and 125 opened on 16 October and 16 November 2026, 126 on 16 December. */
const NOVEMBER = Date.UTC(2026, 10, 15, 20)
const DECEMBER = Date.UTC(2026, 11, 15, 20)

const period = (season: number, fields: Partial<AbyssPeriod> = {}): AbyssPeriod => ({
  season,
  floor: 12,
  chamber: 3,
  stars: 36,
  picked: [
    { key: "Furina", times: 12 },
    { key: "Bennett", times: 7 },
  ],
  figures: {},
  ...fields,
})
const FIGURES: AbyssPeriod["figures"] = {
  defeats: { value: 61, by: "Bennett" },
  strike: { value: 1_234_567, by: "Furina" },
  skills: { value: 40, by: "Furina" },
  bursts: { value: 18, by: "Bennett" },
}
const NOBODY: Pick<Account, "characters" | "weapons"> = { characters: [], weapons: [] }
const EMPTY: Account = {
  ...NOBODY,
  artifacts: [],
  materials: new Map(),
  characterInfo: new Map(),
}

/** The record book alone, of a snapshot that says no period of its own. */
const booked = (...book: AbyssPeriod[]) => listedPeriods({ endgame: { abyss: book } }, 0, CHINA)
/**
 * The periods of a snapshot taken in the November period, every value made up; `floors` are that
 * period's stars by chamber.
 */
const listed = (book: AbyssPeriod[], stars = 30, floors?: number[][]) =>
  listedPeriods(
    {
      endgame: { abyss: book },
      tasks: { abyss: { start: NOVEMBER, end: DECEMBER - 1000, stars, maxStars: 36 } },
      abyssChambers: floors && { start: NOVEMBER, floors },
    },
    NOVEMBER + DAY,
    CHINA,
  )

function first(periods: readonly ListedPeriod[]) {
  const [row] = periods
  if (!row) throw new Error("no period is listed")
  return row
}

/** The details of `row` among `periods`, the newest first as the page lists them. */
const card = (row: ListedPeriod, periods: readonly ListedPeriod[] = [row], roster = NOBODY) =>
  renderToStaticMarkup(
    <AbyssPeriodCard period={row} book={recordedPeriods(periods)} roster={roster} zone={CHINA} />,
  )

describe("a period's details", () => {
  afterEach(() => vi.useRealTimers())

  it("has the dates, who was picked how often and every figure", () => {
    const html = card(first(booked(period(124, { figures: FIGURES }))))
    expect(html).toContain(text.challenges.period("2026-10-16", "11-16"))
    expect(html).toContain(t.times(12))
    for (const name of Object.values(t.figures)) expect(html).toContain(name)
    expect(html).toContain(formatAmount(1_234_567))
    // No damage taken: the game sent none.
    expect(html.split(text.number.missing).length - 1).toBe(1)
  })

  it("has no block of figures where the export has none of them", () => {
    const html = card(first(booked(period(124))))
    expect(html).toContain(`>${t.picked}<`)
    for (const name of Object.values(t.figures)) expect(html).not.toContain(name)
  })

  it("says so where the book has a period with neither", () => {
    const html = card(first(booked(period(124, { picked: [] }))))
    expect(html).toContain(t.noDetail)
    expect(html).not.toContain(`>${t.picked}<`)
    expect(card(first(booked(period(124))))).not.toContain(t.noDetail)
  })

  it("shows the running period's stars chamber by chamber, where the snapshot has them", () => {
    vi.useFakeTimers({ now: NOVEMBER + DAY })
    const floors = [
      [3, 3, 3],
      [3, 3, 3],
      [3, 3, 2],
      [3, 1, 0],
    ]
    const rows = listed([period(124)], 30, floors)
    const running = card(first(rows), rows)
    expect(running).toContain(`>${t.chambers}<`)
    expect(running).toContain(`>${t.floor(9)}<`)
    expect(running).toContain(`>${t.floor(12)}<`)
    for (const [chamber, stars] of [
      ["9-1", 3],
      ["11-3", 2],
      ["12-2", 1],
      ["12-3", 0],
    ] as const) {
      expect(running).toContain(`aria-label="${t.chamberStars(chamber, stars, 3)}"`)
    }
    // A floor's stars of its nine.
    expect(running).toContain(">4 / 9<")
    // The running period still lacks what the record book tells.
    expect(running).toContain(t.runningNote)
    // Not for a period no snapshot told them of.
    expect(card(rows[1] ?? first(rows), rows)).not.toContain(`>${t.chambers}<`)
    const without = listed([period(124)], 30)
    expect(card(first(without), without)).not.toContain(`>${t.chambers}<`)
  })

  it("says when the running period can be read, and how once it is over", () => {
    vi.useFakeTimers({ now: NOVEMBER + 2 * DAY })
    const rows = listed([period(124)])
    const running = card(first(rows), rows)
    expect(running).toContain(t.runningNote)
    expect(running).toContain(`>${t.current}<`)
    expect(running).not.toContain(`>${t.picked}<`)
    // Six fewer than the period before it.
    expect(running).toContain(t.sincePrevious)
    expect(running).toContain(">-6<")
    vi.setSystemTime(DECEMBER)
    const over = card(first(rows), rows)
    expect(over).toContain(t.endedNote)
    expect(over).not.toContain(`>${t.current}<`)
  })

  it("writes both years of a period that runs into the next", () => {
    const html = card(first(booked(period(126))))
    expect(html).toContain(text.challenges.period("2026-12-16", "2027-01-16"))
  })

  it("keeps a period the table does not know", () => {
    const html = card(first(booked(period(9_999))))
    expect(html).toContain(t.unknownDates)
    expect(html).toContain(t.times(12))
  })

  it("tells the stars from the period before only where they differ", () => {
    const rows = booked(period(122, { stars: 33 }), period(123), period(124))
    expect(card(first(rows), rows)).not.toContain(t.sincePrevious)
    const risen = card(rows[1] ?? first(rows), rows)
    expect(risen).toContain(t.sincePrevious)
    expect(risen).toContain(">+3<")
    // The oldest has none before it.
    expect(card(rows[2] ?? first(rows), rows)).not.toContain(t.sincePrevious)
  })
})

describe("the characters picked in a period", () => {
  const rows = booked(
    period(123, { picked: [{ key: "Bennett", times: 9 }] }),
    period(124, {
      picked: [
        { key: "Furina", times: 12 },
        { key: "Bennett", times: 7 },
      ],
    }),
  )
  const roster: Pick<Account, "characters" | "weapons"> = {
    characters: [
      {
        key: "Furina",
        level: 90,
        ascension: 6,
        constellation: 2,
        talent: { auto: 1, skill: 9, burst: 9 },
      },
    ],
    weapons: [
      {
        key: "FavoniusSword",
        level: 90,
        ascension: 6,
        refinement: 5,
        location: "Furina",
        lock: true,
      },
    ],
  }

  it("says in how many periods each was among them, and who was not the period before", () => {
    const html = card(first(rows), rows)
    expect(html).toContain(t.inPeriods(1))
    expect(html).toContain(t.inPeriods(2))
    expect(html.split(`>${t.newPick}<`).length - 1).toBe(1)
    // The oldest period has none before it to be new against.
    expect(card(rows[1] ?? first(rows), rows)).not.toContain(t.newPick)
  })

  it("shows how one the account has is built, and opens their details", () => {
    const html = card(first(rows), rows, roster)
    expect(html).toContain(t.build(90, 2))
    expect(html.split("<button").length - 1).toBe(1)
    const bare = card(first(rows), rows)
    expect(bare).not.toContain(t.build(90, 2))
    expect(bare).not.toContain("<button")
  })

  it("gives the Traveler, whom the book names without an element, the level alone", () => {
    const fielded = booked(period(124, { picked: [{ key: "Traveler", times: 5 }] }))
    const traveler = { ...roster.characters[0], key: "TravelerHydro", level: 80, constellation: 6 }
    const html = card(first(fielded), fielded, {
      characters: [traveler as Account["characters"][number]],
      weapons: [],
    })
    expect(html).toContain(`>${t.level(80)}<`)
    expect(html).not.toContain(t.build(80, 6))
    expect(html).not.toContain("<button")
  })
})

describe("the figures against every period's", () => {
  const strikes = [900_000, 300_000, 1_800_000].map((value, i) =>
    period(122 + i, { figures: { strike: { value, by: "Furina" } } }),
  )
  const heights = (html: string) =>
    [...html.matchAll(/style="height:([\d.]+)%"/g)].map(match => Number(match[1]))

  it("draws them the oldest first, by the highest, with the shown one marked", () => {
    const rows = booked(...strikes)
    const html = card(first(rows), rows)
    expect(heights(html).map(Math.round)).toEqual([50, 17, 100])
    expect(html.split("bg-(--accent-hover)").length - 1).toBe(1)
    expect(html.lastIndexOf("bg-(--accent-hover)")).toBeGreaterThan(html.lastIndexOf("height:16"))
  })

  it("says where the period's stands: the best, or its place", () => {
    const rows = booked(...strikes)
    expect(card(first(rows), rows)).toContain(`>${t.best}<`)
    const middle = card(rows[2] ?? first(rows), rows)
    expect(middle).toContain(`>${t.rank(2, 3)}<`)
    expect(middle).not.toContain(`>${t.best}<`)
    // Alone it is neither.
    const alone = card(first(booked(strikes[0] ?? period(122))))
    expect(alone).not.toContain(`>${t.best}<`)
    expect(alone).not.toContain(t.rank(1, 1))
  })

  it("keeps the place of a period without the figure, and marks no other as the shown one", () => {
    const rows = booked(...strikes, period(125, { figures: { skills: { value: 40 } } }))
    const html = card(first(rows), rows)
    expect(heights(html)).toHaveLength(3)
    expect(html).not.toContain("bg-(--accent-hover)")
    const slots = [...html.matchAll(/max-w-8[^>]*>(<span style="height)?/g)]
    expect(slots.map(match => match[1] !== undefined)).toEqual([true, true, true, false])
  })

  it("draws none for a figure only one period has", () => {
    const rows = booked(period(123), ...strikes.slice(2))
    expect(heights(card(first(rows), rows))).toEqual([])
  })
})

describe("the column of the periods", () => {
  afterEach(() => vi.useRealTimers())

  const book = Array.from({ length: 8 }, (_, i) => period(117 + i, { stars: i < 3 ? 33 : 36 }))
  /** The column alone: what is before the details of all periods beside it. */
  const column = (now: number) => {
    vi.useFakeTimers({ now })
    const html = renderToStaticMarkup(
      <AbyssView periods={listed(book)} account={EMPTY} zone={CHINA} />,
    )
    return html.slice(0, html.indexOf(`aria-label="${t.overview}"`))
  }

  it("opens with all periods, then the running one and the rest from the newest", () => {
    const html = column(NOVEMBER + 2 * DAY)
    expect(html.split("<button").length - 1).toBe(10)
    const months = [...html.matchAll(/>(\d{4}-\d{2})</g)].map(match => match[1])
    expect(months).toHaveLength(8)
    expect(months).toEqual(months.toSorted().reverse())
    expect(html.indexOf(`>${t.overview}<`)).toBeLessThan(html.indexOf(`>${t.current}<`))
    expect(html.indexOf(`>${t.current}<`)).toBeLessThan(html.indexOf(`>${months[0]}<`))
  })

  it("marks all periods while none is picked, and a picked period's row", () => {
    const html = column(NOVEMBER + 2 * DAY)
    expect(html.split('aria-current="true"').length - 1).toBe(1)
    expect(html.indexOf('aria-current="true"')).toBeLessThan(html.indexOf(`>${t.overview}<`))
    const row = (picked: boolean) =>
      renderToStaticMarkup(
        <PeriodRow
          picked={picked}
          onPick={() => {}}
          running={false}
          name="2026-10"
          tip=""
          className=""
        >
          {null}
        </PeriodRow>,
      )
    expect(row(true)).toContain('aria-current="true"')
    expect(row(false)).not.toContain("aria-current")
  })

  it("gives the running one its month once it is over", () => {
    const html = column(DECEMBER)
    expect(html).not.toContain(`>${t.current}<`)
    expect(html).toContain(">2026-11<")
  })

  it("says what fills the page where there is no period", () => {
    const html = renderToStaticMarkup(<AbyssView periods={[]} account={EMPTY} zone={CHINA} />)
    expect(html).toContain(t.emptyTitle)
    expect(html).not.toContain(`>${t.overview}<`)
  })
})

describe("all periods at once", () => {
  afterEach(() => vi.useRealTimers())

  /** Twelve periods of made-up line-ups: one character in all, twelve others in one each. */
  const book = Array.from({ length: 12 }, (_, i) =>
    period(113 + i, {
      stars: i < 4 ? 30 : 36,
      picked: [
        { key: "Furina", times: 10 },
        { key: `Fake${i}`, times: 3 + i },
      ],
      figures: { strike: { value: 100_000 * (i + 1), by: "Furina" } },
    }),
  )
  const overview = (now: number) => {
    vi.useFakeTimers({ now })
    const periods = listed(book)
    return renderToStaticMarkup(
      <AbyssOverview
        periods={periods}
        book={recordedPeriods(periods)}
        onPick={() => {}}
        zone={CHINA}
      />,
    )
  }

  it("counts the recorded ones, not the running one, and draws a bar for each listed", () => {
    const html = overview(NOVEMBER + 2 * DAY)
    expect(html).toContain(text.challenges.period("2025-11", "2026-10"))
    expect(html).toContain(`>${t.periodCount(12)}<`)
    // Eight had every star, one after another.
    expect(html.split(`>${t.periodCount(8)}<`).length - 1).toBe(2)
    expect(html.split('tabindex="-1"').length - 1).toBe(13)
  })

  it("ranks the most picked first and lists the highest figure with its period", () => {
    const html = overview(NOVEMBER + 2 * DAY)
    expect(html).toContain(t.times(120))
    expect(html.indexOf(t.times(120))).toBeLessThan(html.indexOf(t.times(14)))
    expect(html).toContain(formatAmount(1_200_000))
    expect(html).toContain(`>${t.figures.strike}<`)
    expect(html).not.toContain(`>${t.figures.defeats}<`)
  })

  it("gives the line-ups ten rows and says how many characters are left out", () => {
    const html = overview(NOVEMBER + 2 * DAY)
    expect(html).toContain(t.moreCharacters(3))
    // A cell for each of the ten rows in each of the twelve periods.
    expect(html.split("h-5 min-w-0 flex-1").length - 1).toBe(120)
  })
})
