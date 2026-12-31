// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import {
  bannerOf,
  bannerPulls,
  featuredHistory,
  isStandard,
  itemIdOf,
  itemOf,
  itemPulls,
  lastFeatured,
  latestVersion,
  misfiledIds,
  pullsByPool,
  RADIANCE_FROM,
  radianceEdit,
  radianceLock,
  rankOf,
  summarize,
  summarizeAll,
  type WishRecord,
} from "./wishes"
import { LONG_RUN, LOST_OVER_TIME, radianceRate } from "./wishOdds"
import { BUNDLED_WISHES } from "./wishTable"

const { banners } = BUNDLED_WISHES
// A character banner after 5.0 with one featured five-star, and a standard five-star character.
const banner = banners.find(
  b => b.type === 301 && b.from > RADIANCE_FROM + 100 * 86_400_000 && b.up5.length === 1,
)
const standard = [10000016, 10000003, 10000041].find(isStandard)
if (!banner || standard === undefined) throw new Error("the bundled data has no such banner")
const featured = banner.up5[0] ?? 0
// The character event's second banner of the same time, and its featured five-star.
const otherBanner = banners.find(
  b => b.type === 400 && b.from === banner.from && !b.up5.includes(featured),
)
const theirs = otherBanner?.up5[0]
if (!otherBanner || theirs === undefined) throw new Error("the bundled data has no such banner")

/** A three-star from before 5.0: records going back that far start the counter at 3. */
const before5: WishRecord = {
  id: "0",
  gachaType: 301,
  itemId: 11301,
  rank: 3,
  time: RADIANCE_FROM - 1,
  name: "",
}
const since3 = (records: WishRecord[]) => [before5, ...records]

let nextId = 1
/** `filler` three-stars and then one of `rank`, on `gachaType` within the banner. */
function wishes(filler: number, rank: number, itemId: number, gachaType = 301): WishRecord[] {
  const list: WishRecord[] = []
  for (let i = 0; i <= filler; i++) {
    const last = i === filler
    list.push({
      id: String(nextId++),
      gachaType,
      itemId: last ? itemId : 11301,
      rank: last ? rank : 3,
      time: banner?.from ?? 0,
      name: "",
    })
  }
  return list
}

/** A 50/50 won; and one lost, with the guaranteed five-star after it. */
const win = () => wishes(0, 5, featured)
const lose = () => [...wishes(0, 5, standard), ...wishes(0, 5, featured)]
/** The 50/50s that take the counter from 3 to 8, none of them won at 6 or above. */
const toEight = [...win(), ...lose(), ...win(), ...lose(), ...lose()]
const tagsOf = (records: WishRecord[]) =>
  pullsByPool(since3(records)).character.flatMap(pull => (pull.tag ? [pull.tag] : []))
/** The counter's likeliest value after the records, and its chance. */
function counter(records: WishRecord[]) {
  const summary = summarize("character", pullsByPool(since3(records)).character)
  return [summary.radiance, Number(summary.radianceOdds[summary.radiance]?.toFixed(4))]
}

/**
 * What `fives` five-stars in a row can show (U featured, L standard) from
 * anywhere in the long run, by going through every way the hidden counter and
 * guarantee can go: for each showing, where the counter ends and, per five-star,
 * the chance it was won by Capturing Radiance.
 */
function everyWay(fives: number) {
  type Way = { share: number; count: number; held: boolean; seen: string; radiant: boolean[] }
  let ways: Way[] = LONG_RUN.flatMap((share, count) => {
    const way = { seen: "", radiant: [] }
    const lost = (share * (1 - radianceRate(count))) / 2
    return [
      { ...way, share, count, held: false },
      { ...way, share: lost, count: Math.min(9, count + 3), held: true },
    ]
  })
  for (let five = 0; five < fives; five++) {
    ways = ways.flatMap(({ share, count, held, seen, radiant }) => {
      const then = (part: number, to: number, shown: "U" | "L", by: boolean) => ({
        share: share * part,
        count: to,
        held: shown === "L",
        seen: seen + shown,
        radiant: [...radiant, by],
      })
      if (held) return [then(1, count, "U", false)]
      const rate = radianceRate(count)
      return [
        then(rate, 3, "U", true),
        then((1 - rate) / 2, Math.max(0, count - 2), "U", false),
        then((1 - rate) / 2, Math.min(9, count + 3), "L", false),
      ].filter(way => way.share > 0)
    })
  }
  const shown = new Map<string, Way[]>()
  for (const way of ways) shown.set(way.seen, [...(shown.get(way.seen) ?? []), way])
  return [...shown].map(([seen, all]) => {
    const sum = (list: Way[]) => list.reduce((total, way) => total + way.share, 0)
    return {
      seen,
      odds: LONG_RUN.map((_, count) => sum(all.filter(way => way.count === count)) / sum(all)),
      radiant: [...seen].map((_, five) => sum(all.filter(way => way.radiant[five])) / sum(all)),
    }
  })
}

describe("item ranks", () => {
  it("come from the item id, and 0 for an id the data does not know", () => {
    expect(rankOf(10_000_002)).toBe(5)
    expect(rankOf(11_301)).toBe(3)
    expect(rankOf(0)).toBe(0)
    expect(rankOf(99_999_999)).toBe(0)
  })
})

describe("wish pools", () => {
  it("counts pity per pool and rank, and tags a lost 50/50 and its guarantee", () => {
    const records = [
      ...wishes(9, 4, 11401),
      ...wishes(60, 5, standard),
      ...wishes(5, 4, 11402, 200),
      ...wishes(20, 5, featured, 400),
    ]
    const pulls = pullsByPool(records)
    const fives = pulls.character.filter(p => p.rank === 5)
    expect(fives.map(p => [p.pity, p.tag])).toEqual([
      [71, "lost"],
      [21, "guaranteed"],
    ])
    expect(pulls.character.find(p => p.rank === 4)?.pity).toBe(10)
    expect(pulls.standard.find(p => p.rank === 4)?.pity).toBe(6)
    const summary = summarize("character", pulls.character)
    expect(summary.total).toBe(92)
    expect(summary.pity).toBe(0)
    expect(summary.guaranteed).toBe(false)
    expect(summary.radiance).toBe(6)
    expect(summary.average).toBe(46)
    expect(summary.averageUp).toBe(92)
  })

  it("counts from anywhere in the long run, a guarantee held or not, as every way does", () => {
    // Half of them or so begin with a featured one that was no 50/50.
    const held = LOST_OVER_TIME.toFixed(3)
    expect(held).toBe("0.447")
    for (let fives = 0; fives <= 6; fives++) {
      for (const { seen, odds, radiant } of everyWay(fives)) {
        const records = [...seen].flatMap(shown =>
          wishes(0, 5, shown === "U" ? featured : standard),
        )
        const pulls = pullsByPool(records.length ? records : wishes(2, 4, 11401)).character
        const counted = summarize("character", pulls).radianceOdds
        for (const [count, share] of odds.entries()) {
          expect(counted[count], `${seen} at ${count}`).toBeCloseTo(share, 9)
        }
        for (const [five, pull] of pulls.filter(pull => pull.rank === 5).entries()) {
          if (pull.tag === "lost" || pull.tag === "guaranteed") continue
          const chance = radiant[five] ?? 0
          const told = pull.maybe ?? (pull.tag === "radiance" ? 1 : 0)
          // The first one is left unasked, whatever its chance.
          expect(told, `${seen}, five-star ${five}`).toBeCloseTo(five === 0 ? 0 : chance, 9)
        }
      }
    }
  })

  it("leaves the counter's start open for records from after 5.0, as spread in the long run", () => {
    // No five-star yet: the counter as it stands, with a guarantee held or not.
    const none = summarize("character", pullsByPool(wishes(3, 4, 11401)).character)
    expect([none.radianceStartOpen, none.radiance]).toEqual([true, 3])
    expect(none.radianceOdds[9]?.toFixed(4)).toBe("0.1308")
    expect(none.radianceOdds.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    // A first featured one may have come of a guarantee: it is not asked about.
    const one = pullsByPool(win()).character
    expect([one[0]?.tag, one[0]?.maybe, one[0] && radianceEdit(one[0])]).toEqual([
      "won",
      undefined,
      "mark",
    ])
    const after = summarize("character", one)
    const next = after.radianceOdds.reduce((sum, share, n) => sum + share * radianceRate(n), 0)
    expect([after.radianceOpen.length, next.toFixed(4)]).toEqual([0, "0.1054"])
    // A second is a 50/50 for certain, and listed while nothing pins the counter.
    const won = pullsByPool([...win(), ...win()]).character
    expect(won.map(pull => pull.maybe?.toFixed(4))).toEqual([undefined, "0.1907"])
    const open = summarize("character", won)
    expect([open.radianceStartOpen, open.radianceOpen.map(pull => pull.id)]).toEqual([
      true,
      [won[1]?.id],
    ])
    // Three lost in a row leave it at 9 wherever it was; Radiance the game saw, at 3.
    const lost = pullsByPool([...lose(), ...lose(), ...lose()]).character
    const nine = summarize("character", lost)
    expect([nine.radiance, nine.radianceOdds[9], nine.radianceStartOpen]).toEqual([9, 1, false])
    const seen = pullsByPool(win().map(r => ({ ...r, radiance: "game" as const }))).character
    const three = summarize("character", seen)
    expect([three.radiance, three.radianceOdds[3], three.radianceStartOpen]).toEqual([3, 1, false])
    // Without records, or with one from before 5.0, it starts at 3.
    for (const records of [[], since3([])]) {
      const known = summarize("character", pullsByPool(records).character)
      expect([known.radiance, known.radianceStartOpen]).toEqual([3, false])
      expect(known.radianceOdds[3]).toBe(1)
    }
  })

  it("starts the counter at 3 with 5.0: 2 off for a 50/50 won, not below 0, 3 on for one lost", () => {
    expect(counter([])).toEqual([3, 1])
    expect(counter(win())).toEqual([1, 1])
    expect(counter([...win(), ...win(), ...win()])).toEqual([0, 1])
    expect(counter([...win(), ...lose()])).toEqual([4, 1])
    expect(counter([...lose(), ...lose()])).toEqual([9, 1])
    const old = [...lose(), ...lose()].map(r => ({ ...r, time: RADIANCE_FROM - 1 }))
    expect(counter([...old, ...win()])).toEqual([1, 1])
  })

  it("wins the 50/50 by Capturing Radiance at 9, and goes back to 3", () => {
    const records = [...lose(), ...lose(), ...wishes(10, 5, featured)]
    expect(tagsOf(records)).toEqual(["lost", "guaranteed", "lost", "guaranteed", "radiance"])
    expect(pullsByPool(since3(records)).character.at(-1)?.maybe).toBeUndefined()
    expect(counter(records)).toEqual([3, 1])
  })

  it("leaves a 50/50 won at 6 to 8 open: Radiance or not, each with its chance", () => {
    // At 6: 1% outright, against 49.5% won without.
    const six = [...lose(), ...win()]
    const last = pullsByPool(since3(six)).character.at(-1)
    expect([last?.tag, last?.maybe?.toFixed(4)]).toEqual(["won", "0.0198"])
    const summary = summarize("character", pullsByPool(since3(six)).character)
    expect(summary.radiance).toBe(4)
    expect(summary.radianceOdds.map(odds => odds.toFixed(4))).toEqual(
      [0, 0, 0, 0.0198, 0.9802, 0, 0, 0, 0, 0].map(odds => odds.toFixed(4)),
    )
    // At 8: 25% against 37.5%.
    const open = pullsByPool(since3([...toEight, ...win()])).character.at(-1)
    expect([open?.tag, open?.maybe?.toFixed(2)]).toEqual(["won", "0.40"])
    expect(counter([...toEight, ...win()])).toEqual([6, 0.6])
    // Below 6 there is nothing to leave open.
    expect(pullsByPool(since3(toEight)).character.some(pull => pull.maybe !== undefined)).toBe(
      false,
    )
    expect(counter(toEight)).toEqual([8, 1])
  })

  it("settles an open 50/50 by the records after it", () => {
    // Won at 8 without Radiance, the counter is at 6, then 9, where a 50/50 is not lost: it was Radiance.
    const records = [...toEight, ...win(), ...lose(), ...lose()]
    const settled = pullsByPool(since3(records)).character.filter(pull => pull.rank === 5)[8]
    expect([settled?.tag, settled?.maybe]).toEqual(["radiance", undefined])
    expect(counter(records)).toEqual([9, 1])
    // Radiance the game saw next comes only above 5: the one before was won without it.
    const seen = [...toEight, ...win(), ...win().map(r => ({ ...r, radiance: "game" as const }))]
    const before = pullsByPool(since3(seen)).character.at(-2)
    expect([before?.tag, before?.maybe]).toEqual(["won", undefined])
    expect(counter(seen)).toEqual([3, 1])
  })

  it("lists the open five-stars the counter still hangs on, newest first", () => {
    const read = (records: WishRecord[]) => {
      const pulls = pullsByPool(since3(records)).character
      return {
        open: pulls.filter(pull => pull.maybe !== undefined).map(pull => pull.id),
        hung: summarize("character", pulls).radianceOpen.map(pull => pull.id),
      }
    }
    // Won at 6: the counter is at 4 or 3.
    const six = [...lose(), ...win()]
    const first = read(six)
    expect(first.open).toHaveLength(1)
    expect(first.hung).toEqual(first.open)
    // Two more won take either to 0: the five-star stays open, the counter no longer hangs on it.
    const settled = [...six, ...win(), ...win()]
    expect(counter(settled)).toEqual([0, 1])
    expect(read(settled)).toEqual({ open: first.open, hung: [] })
    // Open again at 6: only on the later one.
    const again = read([...settled, ...lose(), ...lose(), ...win()])
    expect(again.open).toHaveLength(2)
    expect(again.hung).toEqual([again.open[1]])
  })

  it("goes by the game and the user on Capturing Radiance, over the counter and a guarantee", () => {
    for (const by of ["game", "marked"] as const) {
      const radiant = wishes(0, 5, featured).map(r => ({ ...r, radiance: by }))
      for (const before of [[], wishes(0, 5, standard)]) {
        const pulls = pullsByPool(since3([...before, ...radiant])).character
        expect(pulls.at(-1)?.tag).toBe("radiance")
        const summary = summarize("character", pulls)
        expect([summary.radiance, summary.guaranteed]).toEqual([3, false])
        expect(
          pullsByPool(since3([...before, ...radiant, ...wishes(0, 5, standard)])).character.at(-1)
            ?.tag,
        ).toBe("lost")
      }
    }
    // An open one the user spoke for is open no more.
    for (const [radiance, tag, count] of [
      ["marked", "radiance", 3],
      ["unmarked", "won", 6],
    ] as const) {
      const said = [...toEight, ...win().map(r => ({ ...r, radiance }))]
      const last = pullsByPool(since3(said)).character.at(-1)
      expect([last?.tag, last?.maybe]).toEqual([tag, undefined])
      expect(counter(said)).toEqual([count, 1])
    }
  })

  it("takes a record or a word the counter rules out as it is", () => {
    // A 50/50 lost at 9.
    const lost = [...lose(), ...lose(), ...lose()]
    expect(tagsOf(lost).at(-2)).toBe("lost")
    expect(counter(lost)).toEqual([9, 1])
    // One at 9 the user says was won without Capturing Radiance.
    const records = [...lose(), ...lose(), ...win()]
    const counted = pullsByPool(since3(records)).character.at(-1)
    if (!counted) throw new Error("no pull")
    expect([counted.tag, radianceEdit(counted)]).toEqual(["radiance", "unmark"])
    const unmarked = records.map((r, i) => (i === 4 ? { ...r, radiance: "unmarked" as const } : r))
    expect(pullsByPool(since3(unmarked)).character.at(-1)?.tag).toBe("won")
    expect(counter(unmarked)).toEqual([7, 1])
  })

  it("takes the game's word that a 50/50 was not Capturing Radiance, and keeps it", () => {
    // One the counter would leave open at 8.
    const open = [...toEight, ...win()]
    const said = open.map((r, i) =>
      i === open.length - 1 ? { ...r, radiance: "gameNot" as const } : r,
    )
    const last = pullsByPool(since3(said)).character.at(-1)
    expect([last?.tag, last?.maybe]).toEqual(["won", undefined])
    expect(counter(said)).toEqual([6, 1])
    if (!last) throw new Error("no pull")
    expect([radianceEdit(last), radianceLock(last)]).toEqual([undefined, "gameNot"])
    // Seen as it was made it says the same, not that it has no record yet.
    const live = wishes(0, 5, featured).map(r => ({
      ...r,
      live: true as const,
      radiance: "gameNot" as const,
    }))
    const made = pullsByPool(since3(live)).character.at(-1)
    expect(made && radianceLock(made)).toBe("gameNot")
    // A guarantee is the reason said first.
    const after = [...wishes(0, 5, standard), ...live]
    const guaranteed = pullsByPool(since3(after)).character.at(-1)
    expect(guaranteed && radianceLock(guaranteed)).toBe("guaranteed")
  })

  it("lets the user change Capturing Radiance on a character five-star since 5.0, and take it back", () => {
    const records = [
      ...wishes(0, 5, featured),
      ...wishes(0, 5, standard),
      ...wishes(0, 5, featured),
      ...wishes(0, 5, featured, 302),
    ]
    const edits = (list: WishRecord[]) => {
      const pulls = pullsByPool(since3(list))
      return [...pulls.character, ...pulls.weapon]
        .filter(p => p.rank === 5)
        .map(p => [p.tag, radianceEdit(p)])
    }
    expect(edits(records)).toEqual([
      ["won", "mark"],
      ["lost", undefined],
      ["guaranteed", undefined],
      ["won", undefined],
    ])
    const by = (radiance: "game" | "marked" | "unmarked") =>
      records.map((r, i) => (i === 0 ? { ...r, radiance } : r))
    expect(edits(by("marked"))[0]).toEqual(["radiance", "restore"])
    expect(edits(by("unmarked"))[0]).toEqual(["won", "restore"])
    expect(edits(by("game"))[0]).toEqual(["radiance", undefined])
    // One the counter leaves open asks which it was, until the user says.
    const open = [...toEight, ...win()]
    const said = (radiance: "marked" | "unmarked") =>
      open.map((r, i) => (i === open.length - 1 ? { ...r, radiance } : r))
    expect(edits(open).at(-1)).toEqual(["won", "confirm"])
    expect(edits(said("marked")).at(-1)).toEqual(["radiance", "restore"])
    expect(edits(said("unmarked")).at(-1)).toEqual(["won", "restore"])
    const old = wishes(0, 5, featured).map(r => ({ ...r, time: RADIANCE_FROM - 1 }))
    const live = wishes(0, 5, featured).map(r => ({ ...r, live: true as const }))
    expect([...edits(old), ...edits(live)]).toEqual([
      ["won", undefined],
      ["won", undefined],
    ])
  })

  it("says why a character UP five-star's Capturing Radiance cannot be changed", () => {
    const records = [
      ...wishes(0, 5, standard),
      ...wishes(0, 5, featured),
      ...wishes(0, 5, featured),
      ...wishes(0, 5, featured, 302),
    ]
    const old = wishes(0, 5, featured).map(r => ({ ...r, time: RADIANCE_FROM - 1 }))
    const live = wishes(0, 5, featured).map(r => ({ ...r, live: true as const }))
    const locks = (list: WishRecord[]) => {
      const pulls = pullsByPool(since3(list))
      return [...pulls.character, ...pulls.weapon].filter(p => p.rank === 5).map(radianceLock)
    }
    expect(locks(records)).toEqual([undefined, "guaranteed", undefined, undefined])
    expect([...locks(old), ...locks(live)]).toEqual(["early", "live"])
    const game = records.map((r, i) => (i === 1 ? { ...r, radiance: "game" as const } : r))
    expect(locks(game)[1]).toBeUndefined()
  })

  it("tags a standard five-star after a lost one as lost, not guaranteed (records missing)", () => {
    const records = [...wishes(9, 5, standard), ...wishes(9, 5, standard)]
    const pulls = pullsByPool(records).character
    expect(pulls.flatMap(p => (p.tag ? [p.tag] : []))).toEqual(["lost", "lost"])
    const summary = summarize("character", pulls)
    expect(summary.guaranteed).toBe(true)
    expect(summary.averageUp).toBeUndefined()
    const next = pullsByPool([...records, ...wishes(9, 5, featured)]).character
    expect(next.at(-1)?.tag).toBe("guaranteed")
  })

  it("counts the other banner's featured five-star as won when an export wrote it as 301", () => {
    const [first, second] = pullsByPool([
      ...wishes(0, 5, theirs),
      ...wishes(0, 5, standard),
    ]).character
    expect([first?.tag, second?.tag]).toEqual(["won", "lost"])
    expect(first && bannerOf(first)).toBe(otherBanner)
    expect(second && bannerOf(second)).toBe(banner)
  })

  it("counts a five-star not featured at its time but not standard as won", () => {
    // Some exports fill old history in at one made-up time.
    const elsewhere = banners
      .flatMap(b => b.up5)
      .find(
        id => !isStandard(id) && !banners.some(b => b.from === banner.from && b.up5.includes(id)),
      )
    if (elsewhere === undefined) throw new Error("the bundled data has no such five-star")
    const tags = pullsByPool([...wishes(0, 5, elsewhere), ...wishes(0, 5, standard)]).character.map(
      p => p.tag,
    )
    expect(tags).toEqual(["won", "lost"])
  })

  it("finds the second banner's wish an export wrote as 301 by its five-star", () => {
    const at = (time: number, itemId: number, rank: number): WishRecord => ({
      id: String(nextId++),
      gachaType: 301,
      itemId,
      rank,
      time,
      name: "",
    })
    const tenPull = banner.from + 60_000
    const records = [
      at(banner.from, 11301, 3),
      ...Array.from({ length: 9 }, () => at(tenPull, 11301, 3)),
      at(tenPull, theirs, 5),
      at(tenPull + 60_000, standard, 5),
    ]
    expect(misfiledIds(records)).toEqual(records.slice(1, 11).map(r => r.id))
    expect(misfiledIds(wishes(9, 5, featured))).toEqual([])
    expect(misfiledIds(records.map(r => ({ ...r, live: true as const })))).toEqual([])
  })

  it("lists every pool, the novice wish counting wishes made", () => {
    const all = summarizeAll(wishes(7, 4, 11401, 100))
    expect(all.map(s => s.key)).toEqual(["character", "weapon", "chronicled", "standard", "novice"])
    expect(all[4]?.pity).toBe(8)
    expect(all[0]?.total).toBe(0)
  })

  it("puts each wish on its banner and carries a banner's pity on", () => {
    const records = [...wishes(30, 3, 11301)]
    const own = bannerPulls(records).find(b => b.banner === banner)
    expect(own?.pulls).toBe(31)
    expect(own?.carried).toBe(31)
    expect(own?.gotUp).toBe(false)
  })

  it("counts a banner's four-stars by item, the featured first", () => {
    const up4 = banner.up4[0] ?? 0
    const records = [...wishes(3, 4, 11401), ...wishes(3, 4, up4), ...wishes(3, 4, 11401)]
    const own = bannerPulls(records).find(b => b.banner === banner)
    expect(own?.fours).toBe(3)
    expect(own?.fourItems.map(i => [i.itemId, i.count, i.up])).toEqual([
      [up4, 1, true],
      [11401, 2, false],
    ])
  })
})

describe("one item's pulls", () => {
  it("lists them newest first with their pity, across pools", () => {
    const id = itemIdOf("characters", "Xiangling")
    if (id === undefined) throw new Error("no item id for Xiangling")
    const records = [...wishes(3, 4, id), ...wishes(5, 4, 11401), ...wishes(2, 4, id, 200)].map(
      (record, index) => ({ ...record, id: String(index + 1), time: index }),
    )
    const pulls = itemPulls(records, id)
    expect(pulls.map(pull => pull.pool)).toEqual(["standard", "character"])
    expect(pulls.every(pull => pull.itemId === id)).toBe(true)
    expect(itemPulls(records, 0)).toEqual([])
  })

  it("has no item for characters wishes do not give, and knows the last banner", () => {
    expect(itemIdOf("characters", "TravelerAnemo")).toBeUndefined()
    const banner = banners.findLast(b => b.type !== 500 && b.up5.length > 0)
    expect(lastFeatured(banner?.up5[0] ?? 0)?.version).toBe(banner?.version)
    expect(lastFeatured(0)).toBeUndefined()
  })
})

describe("banner data", () => {
  it("knows its items and the latest version", () => {
    expect(itemOf(featured)?.kind).toBe("characters")
    expect(itemOf(standard)?.kind).toBe("characters")
    expect(latestVersion().version).toMatch(/^\d+\.\d+$/)
  })

  it("lists each featured item's banners once per half", () => {
    const history = featuredHistory()
    const item = history.find(h => h.itemId === featured)
    expect(item?.rank).toBe(5)
    const keys = item?.times.map(t => `${t.version}-${t.half}`) ?? []
    expect(new Set(keys).size).toBe(keys.length)
  })

  it("counts the chronicled wish's five-stars, not its four-stars", () => {
    const chronicled = banners.find(b => b.type === 500)
    const five = chronicled?.up5.find(id => !isStandard(id))
    const four = chronicled?.up4.find(
      id => !banners.some(b => b.type !== 500 && b.up4.includes(id)),
    )
    if (!chronicled || five === undefined)
      throw new Error("the bundled data has no chronicled wish")
    const history = featuredHistory()
    expect(history.find(h => h.itemId === five)?.times.some(t => t.chronicled)).toBe(true)
    if (four !== undefined) expect(history.some(h => h.itemId === four)).toBe(false)
  })
})
