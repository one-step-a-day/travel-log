// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, describe, expect, it } from "vitest"
import { lookup } from "./names"
import { bannerOf as noticeBanner } from "./notices"
import { domainDay } from "./planner"
import {
  bannerPulls,
  featuredHistory,
  itemOf,
  lastFeatured,
  latestVersion,
  pullsByPool,
  rankOf,
  summarize,
  type WishRecord,
} from "./wishes"
import { BUNDLED_WISHES, setWishTable, wishTable, wishTableFrom } from "./wishTable"

const DAY = 86_400_000
/** Ids and keys this version has no names for. */
const FIVE = 99_000_001
const FOUR = 99_000_002
const from = (BUNDLED_WISHES.banners.at(-1)?.from ?? 0) + 21 * DAY
const coming = {
  type: 301,
  version: "99.1",
  phase: 1,
  from,
  to: from + 20 * DAY,
  name: "Fake",
  up5: [FIVE],
  up4: [FOUR],
}
const { banners, items, standard, ugcItems } = BUNDLED_WISHES
const wishes = {
  banners: [...banners, coming],
  items: { ...items, [FIVE]: "c:FakeHero", [FOUR]: "c:OtherFake" },
  standard,
  ugcItems: { ...ugcItems, 299999: { name: "Fake", rank: 3 } },
}
/** From the server, `days` after this version's own data. */
const index = (content: Record<string, unknown>, days = 1) => ({
  version: "new",
  updatedAt: new Date(Date.parse(BUNDLED_WISHES.updatedAt) + days * DAY).toISOString(),
  wishes: content,
})

afterEach(() => setWishTable(BUNDLED_WISHES))

describe("the server's wish data", () => {
  it("is gone by when it is newer than what came with this version", () => {
    const table = wishTableFrom(index(wishes))
    expect(table.version).toBe("new")
    expect(table.banners).toEqual(wishes.banners)
    expect(table.versions).toEqual([...BUNDLED_WISHES.versions, "99.1"])
    expect(table.ugcItems[299999]).toEqual({ name: "Fake", rank: 3 })
    expect(wishTableFrom(index(wishes, -1))).toBe(BUNDLED_WISHES)
    expect(wishTableFrom(index(wishes, 0))).toBe(BUNDLED_WISHES)
    expect(wishTableFrom({ ...index(wishes), updatedAt: "?" })).toBe(BUNDLED_WISHES)
    const same = { ...index(wishes), version: BUNDLED_WISHES.version }
    expect(wishTableFrom(same)).toBe(BUNDLED_WISHES)
  })

  it("is read past the fields, banner types and kinds of items this version does not know", () => {
    const table = wishTableFrom(
      index({
        ...wishes,
        banners: [...banners, { ...coming, future: { a: 1 } }, { type: 600, future: true }],
        items: { ...wishes.items, 99000003: "x:Future" },
        future: [],
      }),
    )
    expect(table).toEqual(wishTableFrom(index(wishes)))
  })

  it("is refused when a part of it is not right", () => {
    const banner = (change: object) => ({ banners: [...banners, { ...coming, ...change }] })
    for (const bad of [
      { banners: undefined },
      { items: [] },
      { standard: ["10000003"] },
      { ugcItems: null },
      { banners: [...banners, null] },
      { banners: [coming, ...banners] },
      { banners: banners.slice(banners.length / 2) },
      { items: { [FIVE]: "c:FakeHero" } },
      { items: { ...items, x: "c:FakeHero" } },
      { items: { ...items, [FIVE]: 5 } },
      { standard: [] },
      { standard: standard.slice(0, standard.length / 2 - 1) },
      { ugcItems: Object.fromEntries(Object.entries(ugcItems).slice(300)) },
      { ugcItems: { ...ugcItems, 299999: { name: "Fake" } } },
      banner({ type: "301" }),
      banner({ name: undefined }),
      banner({ version: 99.1 }),
      banner({ phase: 0 }),
      banner({ to: from }),
      banner({ to: from + 1000 * DAY }),
      // Seconds, not milliseconds.
      banner({ from: from / 1000, to: coming.to / 1000 }),
      banner({ from: String(from) }),
      banner({ up5: FIVE }),
      banner({ up4: [FOUR, -1] }),
    ]) {
      expect(() => wishTableFrom(index({ ...wishes, ...bad })), JSON.stringify(bad)).toThrow(
        /^wish data: /,
      )
    }
  })

  it("may have a few of the standard five-stars taken out", () => {
    const fewer = standard.slice(0, Math.ceil(standard.length / 2))
    expect(wishTableFrom(index({ ...wishes, standard: fewer })).standard).toEqual(fewer)
  })

  it("is what everything goes by from then on", () => {
    const before = domainDay(from + DAY, 8)
    setWishTable(wishTableFrom(index(wishes)))
    expect(wishTable().banners.at(-1)).toEqual(coming)
    expect(latestVersion()).toEqual({ version: "99.1", second: false })
    expect(bannerPulls([])[0]?.banner).toEqual(coming)
    expect(featuredHistory().find(item => item.itemId === FIVE)?.times).toEqual([
      { version: BUNDLED_WISHES.versions.length, half: 0, chronicled: false },
    ])
    expect(lastFeatured(FOUR)).toEqual({ version: "99.1", half: 0 })
    const notice = { name: "\u300cFake\u300d", title: "", start: from, end: coming.to }
    expect(noticeBanner({ ...notice, id: 1, wish: true, image: null, sections: [] })).toEqual(
      coming,
    )
    expect(before.allOpen).toBeUndefined()
    expect(domainDay(from + DAY, 8).allOpen).toBeGreaterThan(from)
  })
})

describe("items newer than this version's names", () => {
  let id = 0
  const wish = (itemId: number): WishRecord => ({
    id: String(++id),
    gachaType: 301,
    itemId,
    rank: rankOf(itemId),
    time: from + id,
    name: "",
  })
  const lost = standard.find(itemId => itemOf(itemId)?.kind === "characters") ?? 0
  const known = banners.findLast(b => b.type === 301)?.up5[0] ?? 0
  /** 50/50s won and lost, guarantees and four-stars, with `five` as the featured one. */
  const history = (five: number, four: number) =>
    [11301, four, 11301, five, lost, 11301, five, lost, five, five, four, lost, 11301].map(wish)

  it("show as not in the data yet", () => {
    setWishTable(wishTableFrom(index(wishes)))
    const item = itemOf(FIVE)
    expect(item).toEqual({ kind: "characters", key: "FakeHero" })
    expect(item && lookup(item.kind, item.key).name).toContain("FakeHero")
  })

  it("have the rank they are featured at, so the pity and the counter stand", () => {
    expect(rankOf(FIVE)).toBe(0)
    setWishTable(wishTableFrom(index(wishes)))
    expect([rankOf(FIVE), rankOf(FOUR), rankOf(99_000_003)]).toEqual([5, 4, 0])
    // The same history with items this version knows, on a banner that features them.
    const like = (five: number, four: number) => {
      const table = wishTable()
      const last = { ...coming, up5: [five], up4: [four] }
      setWishTable({ ...table, banners: [...banners, last] })
      const { fives, fours, radianceOpen, ...rest } = summarize(
        "character",
        pullsByPool(history(five, four)).character,
      )
      setWishTable(table)
      const seen = (pulls: typeof fives) =>
        pulls.map(({ pity, run, tag, maybe }) => ({ pity, run, tag, maybe }))
      const { first: _first, last: _last, ...counts } = rest
      return { ...counts, fives: seen(fives), fours: seen(fours), open: seen(radianceOpen) }
    }
    const theirs = like(known, 10_000_021)
    expect(theirs.fives.map(pull => pull.tag)).toContain("guaranteed")
    expect(theirs.guaranteed).toBe(true)
    expect(like(FIVE, FOUR)).toEqual(theirs)
  })

  it("count without being in the item table at all", () => {
    setWishTable(wishTableFrom(index({ ...wishes, items })))
    expect(itemOf(FIVE)).toBeUndefined()
    expect(rankOf(FIVE)).toBe(5)
    expect(featuredHistory().some(item => item.itemId === FIVE)).toBe(false)
  })
})
