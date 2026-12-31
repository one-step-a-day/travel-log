// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Account } from "@/domain/account"
import { text } from "@/i18n"
import { useRoute } from "@/lib/route"
import { useCurrentAccount } from "@/stores/accountStore"
import { ChallengesPage } from "./ChallengesPage"
import { useChallengeHistory } from "./challengeHistory"

// The hash it reads as it loads is the browser's.
vi.mock("@/lib/route", () => ({ navigate: () => {}, useRoute: vi.fn() }))
vi.mock("@/stores/accountStore", async importOriginal => ({
  ...(await importOriginal<object>()),
  useCurrentAccount: vi.fn(),
}))
vi.mock("./challengeHistory", () => ({ useChallengeHistory: vi.fn() }))

const t = text.challengePage
const DAY = 86_400_000
/** A made-up account with one Stygian Onslaught record and nothing else. */
const account: Account = {
  characters: [],
  weapons: [],
  artifacts: [],
  materials: new Map(),
  characterInfo: new Map(),
  endgame: {
    stygian: [{ season: 9_001, difficulty: 3, at: DAY, coop: false, fights: [] }],
  },
}
const snapshot = {
  id: 1,
  takenAt: 2 * DAY,
  source: "import",
  hasRaw: true,
  summary: {},
}

function page(param?: string) {
  vi.mocked(useRoute).mockReturnValue({ page: "challenges", param })
  return renderToStaticMarkup(<ChallengesPage />)
}
/** The name of the tab the page has selected. */
const selected = (html: string) =>
  html.match(/<[^>]*role="tab"[^>]*aria-selected="true"[^>]*>.*?<\/button>/)?.[0] ?? ""

describe("the challenges page's views", () => {
  beforeEach(async () => {
    // The hook itself, but for the one test that gives the page seasons read already.
    const real = await vi.importActual<typeof import("./challengeHistory")>("./challengeHistory")
    vi.mocked(useChallengeHistory).mockImplementation(real.useChallengeHistory)
    vi.mocked(useCurrentAccount).mockReturnValue({
      snapshot,
      selected: null,
      list: [snapshot],
      older: [],
      entry: { status: "ready", account },
      account,
    } as unknown as ReturnType<typeof useCurrentAccount>)
  })

  it("has a tab for each challenge and opens on the Spiral Abyss", () => {
    const html = page()
    expect(html.split('role="tab"').length - 1).toBe(3)
    expect(selected(html)).toContain(text.challenges.abyss)
    // No record book in this account.
    expect(html).toContain(t.emptyTitle)
  })

  it("opens the challenge the address names, and the first for a name it does not know", () => {
    const stygian = page("stygian")
    expect(selected(stygian)).toContain(text.challenges.stygian)
    expect(stygian).toContain(t.onRecord(1))
    expect(stygian).toContain(`>${t.unknownSeason}<`)
    expect(selected(page("made-up"))).toContain(text.challenges.abyss)
  })

  it("keeps the other views' lines in the header unseen, so that its tabs stay in place", () => {
    const unseen = (html: string) =>
      html.split('aria-hidden="true" class="invisible h-0 overflow-hidden"')
    const [shown, theater, stygian, ...more] = unseen(page())
    expect(more).toEqual([])
    expect(shown).toContain(t.source)
    expect(theater).toContain(t.theater.reading)
    expect(stygian).toContain(t.onRecord(1))
    // Whichever view is shown, the two others are the unseen ones.
    expect(unseen(page("stygian"))[1]).toContain(t.source)
  })

  it("keeps its own view while another page is in front", () => {
    // The page stays mounted: the address then names a view of the page shown.
    vi.mocked(useRoute).mockReturnValue({ page: "wishes", param: "stygian" })
    expect(selected(renderToStaticMarkup(<ChallengesPage />))).toContain(text.challenges.abyss)
  })

  it("has the selected tab's panel without an account too", () => {
    vi.mocked(useCurrentAccount).mockReturnValue({
      selected: null,
      list: [],
      older: [],
    } as unknown as ReturnType<typeof useCurrentAccount>)
    const html = page("theater")
    expect(html).toContain('role="tabpanel"')
    expect(html).not.toContain(t.theater.reading)
  })

  it("lists the theater's seasons under a snapshot that is a summary only", () => {
    const summary = { ...snapshot, hasRaw: false }
    vi.mocked(useCurrentAccount).mockReturnValue({
      snapshot: summary,
      selected: null,
      list: [summary],
      older: [],
    } as unknown as ReturnType<typeof useCurrentAccount>)
    // Kept of an export that is gone.
    const kept = {
      sights: [{ takenAt: DAY, theater: { season: 9_001, acts: 8, stars: 7, maxStars: 8 } }],
    }
    vi.mocked(useChallengeHistory).mockReturnValue(kept)
    const html = page("theater")
    expect(html).toContain(text.snapshot.summaryOnly)
    expect(html).toContain(`>${t.theater.seasons}<`)
    expect(html).not.toContain(t.theater.reading)
    // The other two are in the export alone.
    const abyss = page()
    expect(abyss).toContain(text.snapshot.summaryOnly)
    expect(abyss).not.toContain(t.emptyTitle)
  })

  it("reads the kept snapshots for an Abyss that has periods, and says when that failed", () => {
    page()
    expect(vi.mocked(useChallengeHistory)).toHaveBeenLastCalledWith(false)
    const book = [{ season: 1, floor: 12, chamber: 3, stars: 36, picked: [], figures: {} }]
    const booked = { ...account, endgame: { ...account.endgame, abyss: book } }
    vi.mocked(useCurrentAccount).mockReturnValue({
      snapshot,
      selected: null,
      list: [snapshot],
      older: [],
      entry: { status: "ready", account: booked },
      account: booked,
    } as unknown as ReturnType<typeof useCurrentAccount>)
    vi.mocked(useChallengeHistory).mockReturnValue({ error: "made-up failure" })
    const html = page()
    expect(vi.mocked(useChallengeHistory)).toHaveBeenLastCalledWith(true)
    // The record book shows all the same.
    expect(html).toContain(t.historyFailed)
    expect(html).toContain("made-up failure")
    expect(html).toContain(t.summary(1))
    expect(page("theater")).toContain(t.historyFailed)
    expect(page("stygian")).not.toContain(t.historyFailed)
  })

  it("lists the seasons the game's Past Performances told, and says what updates them", () => {
    const past = [
      { season: 9_001, level: 4, acts: 10, stars: 9, maxStars: 10 },
      { season: 9_002, level: 4, acts: 10, stars: 10, maxStars: 10 },
    ]
    const told = { ...account, theaterPast: past }
    vi.mocked(useCurrentAccount).mockReturnValue({
      snapshot,
      selected: null,
      list: [snapshot],
      older: [],
      entry: { status: "ready", account: told },
      account: told,
    } as unknown as ReturnType<typeof useCurrentAccount>)
    // No kept snapshot has a season.
    vi.mocked(useChallengeHistory).mockReturnValue({ sights: [] })
    const html = page("theater")
    expect(html).toContain(t.onRecord(2))
    expect(html).toContain(t.theater.updatedBy)
    expect(html).not.toContain(t.theater.source)
    expect(html).toContain(`>${t.theater.seasons}<`)
  })

  it("names the snapshots as the theater's source where the game's screen told nothing", () => {
    vi.mocked(useChallengeHistory).mockReturnValue({
      sights: [{ takenAt: DAY, theater: { season: 9_001, acts: 8, stars: 7, maxStars: 8 } }],
    })
    const html = page("theater")
    expect(html).toContain(t.theater.source)
    expect(html).not.toContain(t.theater.updatedBy)
  })

  it("says the kept snapshots are being read before it lists the theater's seasons", () => {
    const html = page("theater")
    expect(selected(html)).toContain(text.challenges.theater)
    expect(html).toContain(t.theater.reading)
    expect(html).not.toContain(t.theater.emptyTitle)
  })
})
