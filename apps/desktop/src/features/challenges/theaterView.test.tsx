// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { Theater } from "@/domain/account"
import { CHINA } from "@/domain/gameTime"
import { lookup } from "@/domain/names"
import { theaterCast, theaterEnd, theaterLevelName } from "@/domain/overviewData"
import { type ListedTheater, listedTheater } from "@/domain/theaterBook"
import { text } from "@/i18n"
import { formatDate } from "@/lib/format"
import { TheaterOverview } from "./TheaterOverview"
import { TheaterSeasonCard } from "./TheaterSeasonCard"
import { TheaterView } from "./TheaterView"

const c = text.challenges
const p = text.challengePage
const t = p.theater
const DAY = 86_400_000

function ended(season: number) {
  const end = theaterEnd(season, CHINA)
  if (end === undefined) throw new Error(`the table lacks theater season ${season}`)
  return end
}
/** A moment `days` into `season`. */
const during = (season: number, days: number) => ended(season - 1) + days * DAY

const state = (season: number, fields: Partial<Theater> = {}): Theater => ({
  season,
  level: 4,
  acts: 10,
  stars: 10,
  maxStars: 10,
  starredActs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  ...fields,
})
/** Three seasons, every value made up: all Stellas, some, and one not played yet. */
const SIGHTS = [
  { takenAt: during(29, 5), theater: state(29) },
  {
    takenAt: during(30, 8),
    theater: state(30, { level: 5, acts: 6, stars: 4, maxStars: 12, starredActs: [1, 2, 4, 6] }),
  },
  // Capture tells neither Stellas nor starred acts of a run of fewer than four acts.
  {
    takenAt: during(31, 2),
    theater: state(31, { acts: 0, stars: undefined, starredActs: undefined }),
  },
]
/** A run whose Stellas Capture could not tell: three acts passed. */
const UNTOLD = { acts: 3, stars: undefined, starredActs: undefined }
const listed = (sights = SIGHTS) => listedTheater(sights, during(31, 3), CHINA)

/** Season 30 as the game's Past Performances tells it: a Lunar Mode run with its cast. */
function reviewed(fields: Partial<Theater> = {}) {
  const own = theaterCast(30)
  const [trial, ...openers] = own?.openers ?? []
  const [guest, friend] = own?.guests ?? []
  if (!trial || !guest || !friend) throw new Error("the table lacks theater season 30's cast")
  const run = state(30, {
    level: 5,
    stars: 11,
    maxStars: 12,
    cast: { own: [...openers, guest], trial: [trial], supporting: [friend] },
    challenges: [
      { won: false, team: [guest, friend] },
      { won: true, team: openers.slice(0, 4) },
    ],
    ...fields,
  })
  return { run, trial, guest, friend, openers }
}

function first(seasons: readonly ListedTheater[]) {
  const [season] = seasons
  if (!season) throw new Error("no season is listed")
  return season
}

describe("the Imaginarium Theater's seasons at once", () => {
  afterEach(() => vi.useRealTimers())

  const overview = () => {
    vi.useFakeTimers({ now: during(31, 3) })
    return renderToStaticMarkup(
      <TheaterOverview seasons={listed()} onPick={() => {}} zone={CHINA} />,
    )
  }

  it("counts the seasons, the ones with every Stella, and the hardest played", () => {
    const html = overview()
    expect(html).toContain(`>${p.periodCount(3)}<`)
    expect(html).toContain(`>${p.periodCount(1)}<`)
    expect(html).toContain(`>${theaterLevelName(5)}</dd>`)
    // The Stellas of the two seasons played.
    expect(html).toContain(">14</dd>")
  })

  it("writes a dash, not zero, for Stellas the snapshot does not tell", () => {
    vi.useFakeTimers({ now: during(31, 3) })
    const seasons = listed([
      { takenAt: during(29, 5), theater: state(29) },
      { takenAt: during(30, 8), theater: state(30, UNTOLD) },
    ])
    const html = renderToStaticMarkup(
      <TheaterOverview seasons={seasons} onPick={() => {}} zone={CHINA} />,
    )
    // The run is not called unplayed: its row has the acts passed in place of their Stellas.
    expect(html).not.toContain(t.notPlayed)
    expect(html).toContain(`>${c.theaterAct(3)}<`)
    expect(html).not.toContain(">0<")
    // One bar for the two seasons, and the totals are of the season that tells its Stellas.
    expect(html.split("height:").length - 1).toBe(1)
    expect(html).toContain(">10</dd>")
    expect(html).toContain('style="width:100%')
  })

  it("has no total and no zero where no season tells its Stellas, an old export's too", () => {
    vi.useFakeTimers({ now: during(31, 3) })
    const old = { ...UNTOLD, acts: 7, maxStars: undefined }
    const html = renderToStaticMarkup(
      <TheaterOverview
        seasons={listed([{ takenAt: during(30, 8), theater: state(30, old) }])}
        onPick={() => {}}
        zone={CHINA}
      />,
    )
    expect(html).toContain(`>${text.number.missing}</dd>`)
    expect(html).not.toContain(">0<")
    expect(html).not.toContain("/ ")
    // And the season's own card says the Stellas were not read, with no empty half.
    const card = renderToStaticMarkup(
      <TheaterSeasonCard
        season={first(listed([{ takenAt: DAY, theater: state(9_999, old) }]))}
        zone={CHINA}
      />,
    )
    expect(card).toContain(`>${text.snapshot.notRead}<`)
    expect(card).toContain(`>${text.number.missing}<`)
    expect(card).not.toContain("/ ")
    expect(card).not.toContain("border-l")
  })

  it("draws a bar and a row for each season, and says why there are no more", () => {
    const html = overview()
    // Neither a bar nor a row takes Tab: the column has a row for the same.
    expect(html.split('tabindex="-1"').length - 1).toBe(6)
    expect(html).toContain(`>${t.seasons}<`)
    expect(html.split(`>${t.notPlayed}<`).length - 1).toBe(1)
    expect(html.split(`aria-label="${c.actStates.starred(1)}"`).length - 1).toBe(2)
    // The Lunar Mode season's row has its two Arcana Challenges, neither won.
    expect(html.split(`aria-label="${c.arcanaStates.missed}"`).length - 1).toBe(2)
    expect(html).toContain(t.note)
    expect(html).not.toContain(t.noteReviewed)
  })

  it("says the seasons are the game's own once its Past Performances told any", () => {
    vi.useFakeTimers({ now: during(31, 3) })
    const seasons = listedTheater(SIGHTS, during(31, 3), CHINA, [reviewed().run])
    const html = renderToStaticMarkup(
      <TheaterOverview seasons={seasons} onPick={() => {}} zone={CHINA} />,
    )
    expect(html).toContain(t.noteReviewed)
    expect(html).not.toContain(t.note)
    // The screen's run of season 30 stands before the snapshot's six acts: one challenge won.
    expect(html.split(`aria-label="${c.arcanaStates.starred}"`).length - 1).toBe(1)
  })
})

describe("an Imaginarium Theater season's details", () => {
  afterEach(() => vi.useRealTimers())

  const card = (season: ListedTheater) =>
    renderToStaticMarkup(<TheaterSeasonCard season={season} zone={CHINA} />)

  it("has the difficulty, the acts passed, the Stellas and which snapshot said so", () => {
    vi.useFakeTimers({ now: during(31, 3) })
    const html = card(listed()[1] ?? first(listed()))
    expect(html).toContain(t.seenAt(formatDate(during(30, 8))))
    expect(html).toContain(`>${theaterLevelName(5)}<`)
    expect(html).toContain(`>${t.acts}<`)
    expect(html).toContain(`>${t.stella}<`)
    expect(html.split(`aria-label="${c.actStates.starred(4)}"`).length - 1).toBe(1)
    expect(html).toContain(`aria-label="${c.actStates.passed(5)}"`)
    expect(html).not.toContain(`>${p.current}<`)
  })

  it("lists the season's cast from the table", () => {
    const html = card(listed()[1] ?? first(listed()))
    expect(html).toContain(`>${t.guests}<`)
    expect(html).toContain(`>${t.openers}<`)
  })

  it("lists who played the run the game's Past Performances told, and its challenges", () => {
    const { run, trial, guest, friend, openers } = reviewed()
    const html = card(first(listedTheater([], during(31, 3), CHINA, [run])))
    const name = (key: string) => lookup("characters", key).name
    expect(html).toContain(`>${t.fromReview}<`)
    // The run's own cast in the game's two groups, not the season's table.
    expect(html).not.toContain(`>${t.guests}<`)
    expect(html.indexOf(`>${t.openers}<`)).toBeLessThan(html.indexOf(`>${t.alternates}<`))
    const [, opening = "", alternate = ""] = html.split(/<section aria-label="[^"]*"/).slice(1)
    expect(opening).toContain(`>${t.openers}<`)
    for (const key of [trial, ...openers]) expect(opening).toContain(`>${name(key)}<`)
    expect(opening.split(`>${t.marks.trial}<`).length - 1).toBe(1)
    // The friend's character, then the guest the account played, ringed in gold.
    expect(alternate.indexOf(`>${name(friend)}<`)).toBeLessThan(
      alternate.indexOf(`>${name(guest)}<`),
    )
    expect(alternate.split(`>${t.marks.supporting}<`).length - 1).toBe(1)
    expect(alternate.split("border-(--gold-fg)").length - 1).toBe(1)
    expect(alternate).toContain(t.guestRing)
    // Both Arcana Challenges with their teams, as told: the lost one first here.
    const [arcana = ""] = html.split(/<section aria-label="[^"]*"/).slice(1)
    expect(arcana).toContain(`>${t.arcana}<`)
    expect(arcana.indexOf(c.arcanaStates.missed)).toBeLessThan(
      arcana.indexOf(c.arcanaStates.starred),
    )
    expect(arcana.split(`aria-label="${name(guest)}"`).length - 1).toBe(1)
    expect(arcana.split('role="img"').length - 1).toBe(8)
    // The result's stars are in the same order.
    const [result = ""] = html.split(/<section aria-label="[^"]*"/)
    expect(result).toContain(c.arcanaStates.missed)
    expect(result.indexOf(c.arcanaStates.missed)).toBeLessThan(
      result.indexOf(c.arcanaStates.starred),
    )
  })

  it("has no challenges' teams without Lunar Mode, and one group of cast without the table", () => {
    const { run } = reviewed({ level: 4, stars: 10, maxStars: 10, challenges: [] })
    const plain = card(first(listedTheater([], during(31, 3), CHINA, [run])))
    expect(plain).not.toContain(`>${t.arcana}<`)
    expect(plain).toContain(`>${t.alternates}<`)
    const unknown = card(first(listedTheater([], DAY, CHINA, [{ ...run, season: 9_999 }])))
    expect(unknown).toContain(`>${t.cast}<`)
    expect(unknown).not.toContain(`>${t.openers}<`)
  })

  it("says a season was not played, and marks the running one", () => {
    vi.useFakeTimers({ now: during(31, 3) })
    const html = card(first(listed()))
    expect(html).toContain(`>${t.notPlayed}<`)
    expect(html).toContain(`>${p.current}<`)
    expect(html).not.toContain(`>${t.stella}<`)
    // The same snapshot looked at after the season's end.
    vi.setSystemTime(ended(31) + DAY)
    expect(card(first(listed()))).not.toContain(`>${p.current}<`)
  })

  it("draws Lunar Mode's Arcana Challenges after the acts, the won one first", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const lunar = state(30, { level: 5, stars: 11, maxStars: 12, starredActs: all })
    const html = card(first(listed([{ takenAt: during(30, 8), theater: lunar }])))
    const count = (label: string) => html.split(`aria-label="${label}"`).length - 1
    expect(count(c.actStates.starred(10))).toBe(1)
    expect(count(c.arcanaStates.starred)).toBe(1)
    expect(count(c.arcanaStates.missed)).toBe(1)
    expect(html.indexOf(c.actStates.starred(10))).toBeLessThan(html.indexOf(c.arcanaStates.starred))
    expect(html.indexOf(c.arcanaStates.starred)).toBeLessThan(html.indexOf(c.arcanaStates.missed))
    // A difficulty without them has none.
    const plain = card(first(listed([{ takenAt: during(30, 8), theater: state(30) }])))
    expect(plain).not.toContain(c.arcanaStates.missed)
  })

  it("titles the first season past the table as one it lacks, though its start is known", () => {
    let last = 31
    while (theaterEnd(last + 1, CHINA) !== undefined) last++
    const season = first(listed([{ takenAt: DAY, theater: state(last + 1) }]))
    expect(season.start).toBeDefined()
    expect(card(season)).toContain(`>${p.unknownSeason}<`)
  })

  it("keeps a season the table lacks, without dates or cast", () => {
    const html = card(first(listed([{ takenAt: DAY, theater: state(9_999) }])))
    expect(html).toContain(`>${p.unknownSeason}<`)
    expect(html).not.toContain(`>${t.guests}<`)
    expect(html).toContain(`>${t.stella}<`)
  })
})

describe("the Imaginarium Theater's column of seasons", () => {
  it("lists all periods and then a row a season, the newest first", () => {
    const html = renderToStaticMarkup(<TheaterView seasons={listed()} zone={CHINA} />)
    const column = html.slice(0, html.indexOf(`aria-label="${p.overview}"`))
    expect(column.split("<button").length - 1).toBe(4)
    expect(column.split('aria-current="true"').length - 1).toBe(1)
  })

  it("draws no bar in the row of a season whose Stellas the snapshot does not tell", () => {
    const column = (theater: Theater) => {
      const html = renderToStaticMarkup(
        <TheaterView seasons={listed([{ takenAt: during(30, 8), theater }])} zone={CHINA} />,
      )
      return html.slice(0, html.indexOf(`aria-label="${p.overview}"`))
    }
    expect(column(state(30))).toContain("width:100%")
    const untold = column(state(30, UNTOLD))
    expect(untold).not.toContain("width:")
    expect(untold).toContain(`>${text.number.missing}<`)
  })

  it("says what fills the page where no snapshot has a season", () => {
    const html = renderToStaticMarkup(<TheaterView seasons={[]} zone={CHINA} />)
    expect(html).toContain(t.emptyTitle)
    expect(html).toContain(t.emptyBody)
  })
})
