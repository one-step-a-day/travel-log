// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { StygianFight, StygianRecord } from "@/domain/account"
import { fightTime, STYGIAN_PERILOUS } from "@/domain/challenges"
import { CHINA } from "@/domain/gameTime"
import type { StygianSeason } from "@/domain/overviewData"
import { type ListedSeason, listedSeasons } from "@/domain/stygianBook"
import { text } from "@/i18n"
import { formatAmount } from "@/lib/format"
import { StygianOverview } from "./StygianOverview"
import { StygianSeasonCard } from "./StygianSeasonCard"
import { StygianView } from "./StygianView"

const c = text.challenges
const p = text.challengePage
const t = p.stygian
/** Three made-up seasons of 2026: June, July and August, each from the 3rd to the 28th. */
const SEASONS: StygianSeason[] = [1, 2, 3].map(season => ({
  season,
  name: `Fake battle ${season}`,
  begin: Date.UTC(2026, 4 + season, 3),
  end: Date.UTC(2026, 4 + season, 28),
  next: Date.UTC(2026, 5 + season, 3),
  enemies: ["A", "B", "C"].map(letter => ({ name: `Fake enemy ${letter}`, icon: "UI_Fake" })),
}))
const IN_AUGUST = Date.UTC(2026, 7, 10)

const fight = (time: number | null, more: Partial<StygianFight> = {}): StygianFight => ({
  time: time ?? 0,
  done: time !== null,
  team: ["FakeOne", "FakeTwo"],
  ...more,
})
const record = (
  season: number,
  difficulty: number,
  fights: StygianFight[],
  coop = false,
): StygianRecord => ({
  season,
  difficulty,
  at: Date.UTC(2026, 4 + season, 9),
  coop,
  fights,
})
const BOOK = [
  record(1, 4, [fight(100), fight(100), fight(null)]),
  record(2, 5, [fight(60), fight(70), fight(80)]),
  record(3, 6, [
    fight(40, {
      strike: { value: 2_345_678, by: "FakeOne" },
      damage: { value: 30_000_000, by: "FakeTwo" },
      builds: new Map([["FakeOne", { level: 90, constellation: 2 }]]),
    }),
    fight(50),
    fight(41),
  ]),
  record(3, 5, [fight(90), fight(90), fight(90)], true),
]
const listed = (book = BOOK, takenAt = IN_AUGUST) => listedSeasons(book, SEASONS, takenAt)

function first(seasons: readonly ListedSeason[]) {
  const [season] = seasons
  if (!season) throw new Error("no season is listed")
  return season
}

describe("the Stygian Onslaught's seasons at once", () => {
  const html = renderToStaticMarkup(
    <StygianOverview seasons={listed()} onPick={() => {}} zone={CHINA} />,
  )

  it("counts the seasons, the ones with every fight won, and the fastest at the hardest", () => {
    expect(html).toContain(c.period("2026-06", "2026-08"))
    expect(html).toContain(`>${p.periodCount(3)}<`)
    expect(html).toContain(`>${p.periodCount(2)}<`)
    expect(html).toContain(`>${c.stygianDifficulty(6)}<`)
    expect(html).toContain(`>${fightTime(131)}<`)
  })

  it("draws a bar for each season, with its total time or its fights won below", () => {
    expect(html.split('tabindex="-1"').length - 1).toBe(3)
    expect(html).toContain(">2:11<")
    expect(html).toContain(">3:30<")
    expect(html).toContain(">2/3<")
  })

  it("ranks who fought most and lists the highest of each fight figure with its season", () => {
    // Every fight of the four records has the same two.
    expect(html.split(`>${t.fights(12)}<`).length - 1).toBe(2)
    expect(html).toContain(t.inSeasons(3))
    expect(html).toContain(`>${t.figures.strike}<`)
    expect(html).toContain(`>${formatAmount(2_345_678)}<`)
    expect(html).toContain(`>${formatAmount(30_000_000)}<`)
    expect(html).toContain(">Fake battle 3<")
  })

  it("shows every medal with the seasons that hold it, the ones not held too", () => {
    for (const medal of [1, 2, 3, 4, 5, 6, 7]) {
      expect(html.split(`UI_LeyLineChallenge_Medal_${medal}"`).length - 1).toBe(1)
    }
    const medals = html.slice(html.indexOf(`aria-label="${t.medals}"`))
    expect(medals).toContain(`>${c.stygianDifficulty(1)}<`)
    expect(medals).toContain(`>${t.perilous}<`)
    // The second season's, and the newest's for its solo run within the Perilous Objective.
    expect(medals.split(`>${p.periodCount(1)}<`).length - 1).toBe(2)
    expect(medals.split(`>${text.number.missing}<`).length - 1).toBe(5)
  })

  it("leaves the records out where no fight has a figure", () => {
    const bare = renderToStaticMarkup(
      <StygianOverview seasons={listed(BOOK.slice(0, 2))} onPick={() => {}} zone={CHINA} />,
    )
    expect(bare).not.toContain(`>${p.records}<`)
    expect(bare).toContain(`>${t.ranking}<`)
  })
})

describe("a Stygian Onslaught season's details", () => {
  afterEach(() => vi.useRealTimers())

  const card = (season: ListedSeason) =>
    renderToStaticMarkup(<StygianSeasonCard season={season} zone={CHINA} />)

  it("has both records, the better first, each with its fights by enemy", () => {
    vi.useFakeTimers({ now: IN_AUGUST })
    const html = card(first(listed()))
    expect(html).toContain(">Fake battle 3<")
    expect(html).toContain(`>${p.current}<`)
    expect(html).toContain(c.period("2026-08-03", "08-28"))
    expect(html.indexOf(`>${t.solo}<`)).toBeLessThan(html.indexOf(`>${t.coop}<`))
    // Only the co-op run says whose team it shows.
    expect(html.split(t.coopNote).length - 1).toBe(1)
    expect(html.split(">Fake enemy A<").length - 1).toBe(2)
    expect(html).toContain(`>${fightTime(131)}<`)
    expect(html).toContain(`>${fightTime(40)}<`)
    // Whichever the game lists first.
    const swapped = card(first(listed(BOOK.toReversed())))
    expect(swapped.indexOf(`>${t.solo}<`)).toBeLessThan(swapped.indexOf(`>${t.coop}<`))
  })

  it("heads each record with its medal and its difficulty by name", () => {
    const html = card(first(listed()))
    // The solo run within the Perilous Objective, and the co-op one.
    expect(html.split('UI_LeyLineChallenge_Medal_7"').length - 1).toBe(1)
    expect(html.split('UI_LeyLineChallenge_Medal_5"').length - 1).toBe(1)
    expect(html).toContain(`>${c.stygianDifficulty(6)}<`)
    expect(html).toContain(`>${c.stygianDifficulty(5)}<`)
    expect(html.split(`>${t.perilous}<`).length - 1).toBe(1)
    // A second over, and the same run in co-op.
    const slow = [fight(60), fight(60), fight(STYGIAN_PERILOUS - 119)]
    const over = card(first(listed([record(3, 6, slow), record(3, 6, slow.slice(0, 2), true)])))
    expect(over).toContain('UI_LeyLineChallenge_Medal_6"')
    expect(over).not.toContain("UI_LeyLineChallenge_Medal_7")
    expect(over).not.toContain(`>${t.perilous}<`)
    // No medal with a fight lost.
    expect(card(listed()[2] ?? first(listed()))).not.toContain("UI_LeyLineChallenge_Medal_")
  })

  it("shows a character's level and constellation as the record has them, and the figures", () => {
    const html = card(first(listed()))
    expect(html.split(`>${p.level(90)}<`).length - 1).toBe(1)
    expect(html.split(`>${t.constellation(2)}<`).length - 1).toBe(1)
    expect(html).toContain(`>${formatAmount(2_345_678)}<`)
    // The two figures of the one fight that has them.
    expect(html.split(`>${t.figures.damage}<`).length - 1).toBe(1)
  })

  it("says which fight was not won, and is not the running season once over", () => {
    vi.useFakeTimers({ now: IN_AUGUST })
    const html = card(listed()[2] ?? first(listed()))
    expect(html).toContain(`>${c.notCleared}<`)
    expect(html).toContain(c.stygianNote(2, 3))
    // The season the snapshot was taken in, looked at after its end.
    vi.setSystemTime(Date.UTC(2026, 8, 1))
    expect(card(first(listed()))).not.toContain(`>${p.current}<`)
  })

  it("keeps a season the table lacks, its fights by number", () => {
    const html = card(first(listed([record(9, 3, [fight(60)])])))
    expect(html).toContain(`>${p.unknownSeason}<`)
    expect(html).toContain(`>${t.fight(1)}<`)
  })
})

describe("the Stygian Onslaught's column of seasons", () => {
  it("lists all periods and then a row a season, the newest first", () => {
    const html = renderToStaticMarkup(<StygianView seasons={listed()} zone={CHINA} />)
    const column = html.slice(0, html.indexOf(`aria-label="${p.overview}"`))
    expect(column.split("<button").length - 1).toBe(4)
    // The medal and the time are few characters: each row has its line in words too.
    expect(column.split('<span class="sr-only">').length - 1).toBe(3)
    // A row's medal and total time; the fights won, without a medal, where one was lost.
    expect(column.split("UI_LeyLineChallenge_Medal_").length - 1).toBe(2)
    expect(column).toContain('UI_LeyLineChallenge_Medal_7"')
    expect(column).toContain(`>${fightTime(131)}<`)
    expect(column).toContain(`>${fightTime(210)}<`)
    expect(column).toContain(">2/3<")
    expect(column.indexOf(">Fake battle 3<")).toBeLessThan(column.indexOf(">Fake battle 1<"))
    expect(column.split('aria-current="true"').length - 1).toBe(1)
  })

  it("says what fills the page where there is no record", () => {
    const html = renderToStaticMarkup(<StygianView seasons={[]} zone={CHINA} />)
    expect(html).toContain(t.emptyTitle)
    expect(html).not.toContain(`>${p.overview}<`)
  })
})
