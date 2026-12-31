// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AbyssPeriod, Account, StygianRecord } from "@/domain/account"
import { fightTime } from "@/domain/challenges"
import { CHINA } from "@/domain/gameTime"
import { lookup } from "@/domain/names"
import { abyssStart, STYGIAN_SEASONS } from "@/domain/overviewData"
import data from "@/generated/zh/overview.json"
import { text } from "@/i18n"
import { AbyssCard } from "./AbyssCard"
import { ChallengePanel } from "./ChallengePanel"

// The hash it reads as it loads is the browser's.
vi.mock("@/lib/route", () => ({ navigate: () => {} }))

const t = text.challenges
/** A moment of 2026 given in China time (UTC+8). */
const cst = (month: number, day: number, hour: number) => Date.UTC(2026, month - 1, day, hour - 8)

function season(id: number) {
  const found = STYGIAN_SEASONS.find(s => s.season === id)
  if (!found) throw new Error(`the table lacks Stygian season ${id}`)
  return found
}
const running = season(5269013)
const next = season(5269014)

const fight = (...team: string[]) => ({ time: 75, done: true, team })
const record = (fights: StygianRecord["fights"], of = running.season): StygianRecord => ({
  season: of,
  difficulty: 4,
  at: cst(12, 1, 12),
  coop: false,
  fights,
})

/** The card's markup at `now`, with a snapshot just taken. Every value is made up. */
function card(now: number, stygian?: StygianRecord[], takenAt = now) {
  vi.useFakeTimers({ now })
  const account: Account = {
    characters: [],
    weapons: [],
    artifacts: [],
    materials: new Map(),
    characterInfo: new Map(),
    endgame: { stygian },
  }
  return renderToStaticMarkup(<ChallengePanel account={account} takenAt={takenAt} />)
}

const names = (of: typeof running) => of.enemies.map(enemy => enemy.name)
/** Whether the card has `label` with all the season's enemies after it, each by name. */
function hasSeason(html: string, label: string, of: typeof running) {
  const at = html.indexOf(`>${label}</span>`)
  return at > 0 && names(of).every(name => html.includes(`>${name}</span>`, at))
}
/** Where each part first is in the markup, and whether all are there in this order. */
function inOrder(html: string, parts: string[]) {
  const places = parts.map(part => html.indexOf(part))
  return places.every(at => at > 0) && places.every((at, i) => i === 0 || at > (places[i - 1] ?? 0))
}

describe("the Stygian Onslaught on the challenge card", () => {
  afterEach(() => vi.useRealTimers())

  it("shows the next season, and that it is closed, between two", () => {
    const html = card(cst(12, 17, 12), [record([fight("Furina")])])
    expect(hasSeason(html, t.nextSeason(next.name), next)).toBe(true)
    expect(html).toContain(t.closed)
    expect(html).toContain(t.period("12-23", "01-26"))
    // The season that ended is one of the past ones now: a bar, and no longer the card's record.
    expect(html).not.toContain(`>${running.name}<`)
    expect(html).not.toContain(`>${t.stygianDifficulty(4)}<`)
    expect(html).toContain(`aria-label="${running.name} · ${t.stygianDifficulty(4)}"`)
  })

  it("shows the season, and why there is no record, while it is not played", () => {
    const now = cst(12, 12, 12)
    const cases: [string, string][] = [
      [card(now, []), t.notStarted],
      [card(now, undefined), t.stygianMissing],
      [card(now, [], running.begin - 1), text.snapshot.notRead],
    ]
    for (const [html, note] of cases) {
      expect(hasSeason(html, running.name, running)).toBe(true)
      expect(html).toContain(note)
      expect(html).not.toContain(t.closed)
    }
  })

  it("shows the record, then a row a fight: the enemy as an icon, who fought, how long", () => {
    const lost = { time: 0, done: false, team: ["Nahida"] }
    const html = card(cst(12, 12, 12), [record([fight("Furina"), fight(), lost])])
    const [first, second, third] = names(running).map(name => `alt="${name}"`)
    const face = (key: string) => `alt="${lookup("characters", key).name}"`
    expect(
      inOrder(html, [
        `>${running.name}</span>`,
        t.stygianDifficulty(4),
        t.stygianNote(2, 3),
        first ?? "",
        face("Furina"),
        second ?? "",
        third ?? "",
        face("Nahida"),
        t.notCleared,
      ]),
    ).toBe(true)
    expect(html.split(`>${fightTime(75)}</b>`).length - 1).toBe(2)
    expect(html).toContain(fightTime(150))
    for (const name of names(running)) expect(html).not.toContain(`>${name}</span>`)
    expect(html).not.toContain(t.notStarted)
  })

  it("shows no name or enemies of a season the table lacks", () => {
    const last = STYGIAN_SEASONS.at(-1)
    if (!last) throw new Error("the table lacks Stygian seasons")
    const now = last.next + 86_400_000
    const all = STYGIAN_SEASONS.flatMap(s => [s.name, ...names(s)])
    const unplayed = card(now, [])
    const played = card(now, [record([fight("Furina"), fight(), fight()], last.season + 1)])
    expect(unplayed).toContain(t.notStarted)
    expect(played).toContain(t.stygianDifficulty(4))
    for (const name of all) {
      expect(unplayed).not.toContain(name)
      expect(played).not.toContain(name)
    }
  })
})

describe("the cards' way to the past seasons", () => {
  afterEach(() => vi.useRealTimers())

  /** How many small bars the Stygian Onslaught card draws, one an earlier season. */
  const bars = (html: string) => html.split("w-1.5 rounded-[2px]").length - 1

  it("draws the Stygian Onslaught's earlier seasons, the newest eight, and not the card's own", () => {
    const earlier = STYGIAN_SEASONS.filter(s => s.season < running.season).map(s =>
      record([fight()], s.season),
    )
    expect(earlier.length).toBeGreaterThan(8)
    const html = card(cst(12, 12, 12), [...earlier, record([fight()])])
    expect(bars(html)).toBe(8)
    expect(html.split(`>${t.pastLink}<`).length - 1).toBe(1)
    // The newest of them is drawn and the oldest is not.
    const named = (season: (typeof STYGIAN_SEASONS)[number] | undefined) =>
      `aria-label="${season?.name} · `
    const before = STYGIAN_SEASONS.filter(s => s.season < running.season)
    expect(html).toContain(named(before.at(-1)))
    expect(html).not.toContain(named(before[0]))
  })

  it("links to them with the card's own record alone, and not without any", () => {
    const own = card(cst(12, 12, 12), [record([fight()])])
    expect(bars(own)).toBe(0)
    expect(own.split(`>${t.pastLink}<`).length - 1).toBe(1)
    for (const html of [card(cst(12, 12, 12), []), card(cst(12, 12, 12), undefined)]) {
      expect(html).not.toContain(t.pastLink)
    }
  })

  it("links to the Imaginarium Theater's once the snapshot has its season", () => {
    vi.useFakeTimers({ now: cst(12, 12, 12) })
    const panel = (theater?: Account["endgame"]) =>
      renderToStaticMarkup(
        <ChallengePanel
          account={{
            characters: [],
            weapons: [],
            artifacts: [],
            materials: new Map(),
            characterInfo: new Map(),
            endgame: theater,
          }}
          takenAt={cst(12, 12, 12)}
        />,
      )
    const read = panel({ theater: { season: 32, acts: 0, maxStars: 10 } })
    expect(read.split(`>${t.pastLink}<`).length - 1).toBe(1)
    expect(panel({})).not.toContain(t.pastLink)
  })

  it("draws a Lunar Mode run's Arcana Challenges on the Imaginarium Theater's card", () => {
    vi.useFakeTimers({ now: cst(12, 12, 12) })
    const lunar = { season: 32, level: 5, acts: 10, stars: 11, maxStars: 12 }
    const html = renderToStaticMarkup(
      <ChallengePanel
        account={{
          characters: [],
          weapons: [],
          artifacts: [],
          materials: new Map(),
          characterInfo: new Map(),
          endgame: { theater: { ...lunar, starredActs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] } },
        }}
        takenAt={cst(12, 12, 12)}
      />,
    )
    expect(html.split(`aria-label="${t.arcanaStates.starred}"`).length - 1).toBe(1)
    expect(html.split(`aria-label="${t.arcanaStates.missed}"`).length - 1).toBe(1)
  })
})

describe("the Spiral Abyss card's past periods", () => {
  const period = (season: number, stars: number): AbyssPeriod => ({
    season,
    floor: 12,
    chamber: 3,
    stars,
    picked: [],
    figures: {},
  })
  function past(abyss?: AbyssPeriod[], running = false, takenAt = 0) {
    const account: Account = {
      characters: [],
      weapons: [],
      artifacts: [],
      materials: new Map(),
      characterInfo: new Map(),
      endgame: { abyss },
      tasks: running
        ? { abyss: { start: 0, end: 86_400_000, stars: 30, maxStars: 36 } }
        : undefined,
    }
    return renderToStaticMarkup(<AbyssCard account={account} takenAt={takenAt} zone={CHINA} />)
  }

  it("says how many of the periods in the record book had every star", () => {
    const html = past([period(101, 36), period(102, 33), period(103, 36)])
    expect(html).toContain(t.pastFull(2, 3))
    expect(html.split('role="img"').length - 1).toBe(3)
  })

  it("draws the newest eight", () => {
    const html = past(Array.from({ length: 11 }, (_, i) => period(101 + i, i < 4 ? 30 : 36)))
    expect(html).toContain(t.pastFull(7, 8))
    expect(html.split('role="img"').length - 1).toBe(8)
  })

  it("says so when the period is read and there is no record book, and draws no bars", () => {
    for (const html of [past(undefined, true), past([], true)]) {
      expect(html).toContain(t.past)
      expect(html.split(text.snapshot.notRead).length - 1).toBe(1)
      expect(html).not.toContain('role="img"')
    }
  })

  it("leaves out the period the snapshot was taken in where the file has no period", () => {
    // Two periods of the table that follow each other, with one after them to end the second.
    const [before, during] = Object.keys(data.abyss)
      .map(Number)
      .sort((a, b) => (abyssStart(a, CHINA) ?? 0) - (abyssStart(b, CHINA) ?? 0))
      .slice(-3)
    const opened = abyssStart(during ?? Number.NaN, CHINA)
    if (before === undefined || during === undefined || opened === undefined) {
      throw new Error("the table has fewer than three Abyss periods")
    }
    const html = past([period(before, 36), period(during, 20)], false, opened + 86_400_000)
    expect(html).toContain(t.pastFull(1, 1))
    expect(html.split('role="img"').length - 1).toBe(1)
  })

  it("has no row for them when neither the period nor the record book is read", () => {
    const html = past()
    expect(html).not.toContain(t.past)
    expect(html.split(text.snapshot.notRead).length - 1).toBe(1)
  })
})
