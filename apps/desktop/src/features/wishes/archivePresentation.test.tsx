// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { pullsByPool, RADIANCE_FROM, summarize, type WishRecord } from "@/domain/wishes"
import { characterArrivals } from "@/domain/wishOdds"
import { en } from "@/i18n/en"
import { zh } from "@/i18n/zh"
import {
  featuredChance,
  ongoingInterval,
  presentPool,
  presentRadiance,
  radianceChance,
  radianceCount,
  radianceLevel,
  readRadiance,
} from "./archivePresentation"
import { markText } from "./PullTag"
import { poolCard } from "./poolCards"
import { WishSequence } from "./WishSequence"

const record = (n: number, rank: number, itemId: number, gachaType = 301): WishRecord => ({
  id: String(9007199254740993n + BigInt(n)),
  time: Date.UTC(2026, 0, 1),
  gachaType,
  rank,
  itemId,
  name: "",
})
/** A three-star from before 5.0: records going back that far start the counter at 3. */
const before5 = { ...record(99, 3, 11301), time: RADIANCE_FROM - 1 }

describe("the pool cards' presentation", () => {
  it("cuts a pool into runs ending in the top rank, the current run first", () => {
    const rows = [
      record(0, 3, 11301),
      record(1, 0, 0, 400),
      record(2, 5, 10000002, 400),
      record(3, 4, 11401),
    ]
    const pulls = pullsByPool(rows).character
    const presented = presentPool(pulls)
    expect(presented.scale).toBe(3)
    expect(presented.fragments.map(f => [f.start, f.end, f.terminal?.id])).toEqual([
      [3, 4, undefined],
      [0, 3, rows[2]?.id],
    ])
    expect(presentPool(pulls.slice(0, 3)).fragments[0]).toEqual({ start: 3, end: 3 })
    expect(presentPool([]).fragments).toEqual([])
    expect(presentPool(pulls, 4).fragments.map(f => [f.start, f.end])).toEqual([
      [4, 4],
      [3, 4],
      [0, 3],
    ])
    expect(ongoingInterval(pulls, 4)).toBe(0)
    expect(ongoingInterval(pulls, 5)).toBe(1)
    const card = poolCard(summarize("character", pulls), pulls)
    const output = renderToStaticMarkup(
      <WishSequence
        pulls={card.pulls}
        data={presentPool(card.pulls)}
        top={5}
        of={90}
        label="list"
        currentLabel="[current]"
      />,
    )
    expect(output).toContain(zh.wishes.archive.sequence)
    expect(output).toContain("[current]")
    expect(output).toContain(zh.wishes.archive.archiveEdge)
  })

  it("reads the counter as the local wish model does, known or left open", () => {
    const empty = summarize("character", [])
    expect(presentRadiance(empty)).toBeUndefined()
    const sure = (count: number): number[] =>
      Array.from({ length: 10 }, (_, at) => (at === count ? 1 : 0))
    const open = [0, 0, 0, 0.4, 0, 0, 0.6, 0, 0, 0]
    const cases = [0, 5, 6, 7, 8, 9].map(count => ({ count, odds: sure(count) }))
    cases.push({ count: 6, odds: open })
    for (const { count, odds } of cases) {
      for (const guaranteed of [false, true]) {
        const summary = { ...empty, total: 1, radiance: count, radianceOdds: odds, guaranteed }
        const badge = presentRadiance(summary)
        // At the hard pity the next pull is a five-star, so its CDF is the chance of the featured one.
        const forecast = characterArrivals({ pity: 89, guaranteed: false, radiance: odds }, 1)
        expect(badge?.featured).toBeCloseTo(forecast.cdf[0]?.[1] ?? Number.NaN, 12)
        expect([badge?.counter, badge?.guaranteed]).toEqual([count, guaranteed])
      }
    }
    expect(readRadiance(7)).toEqual({
      counter: 7,
      values: [{ count: 7, share: 1 }],
      trigger: 0.05,
      exact: true,
      featured: 0.525,
      reach: [1, 1, 1, 1, 1, 1, 1, 0, 0],
    })
    const left = readRadiance(open)
    expect(left.values).toEqual([
      { count: 6, share: 0.6 },
      { count: 3, share: 0.4 },
    ])
    expect([left.counter, left.exact, left.trigger.toFixed(3)]).toEqual([6, false, "0.006"])
    expect(left.reach).toEqual([1, 1, 1, 0.6, 0.6, 0.6, 0, 0, 0])
    // Open between two values below 6, the chance is known all the same.
    expect(readRadiance([0, 0, 0, 0.02, 0.98, 0, 0, 0, 0, 0])).toMatchObject({
      counter: 4,
      exact: true,
      trigger: 0,
      featured: 0.5,
    })
  })

  it("fills the steps every value the counter may have is past, whatever their chances add up to", () => {
    // The 50/50s in order, won or lost; a lost one is followed by its guarantee.
    const reach = (won: boolean[]) => {
      const items = won.flatMap(one => (one ? [10000002] : [10000003, 10000002]))
      const rows = items.map((itemId, n) => record(n, 5, itemId))
      const pulls = pullsByPool([before5, ...rows]).character
      return readRadiance(summarize("character", pulls).radianceOdds)
    }
    const between = (share: number) => share > 0 && share < 1
    // 3, 1, 4, 7 and won there: at 5 or at 3.
    const two = reach([true, false, false, true])
    expect(two.values.map(value => value.count)).toEqual([5, 3])
    expect([two.reach.slice(0, 3), two.reach.slice(5)]).toEqual([
      [1, 1, 1],
      [0, 0, 0, 0],
    ])
    expect(two.reach.slice(3, 5).every(between)).toBe(true)
    // Lost and won four times over, then won: anywhere from 1 to 4.
    const four = reach([false, true, false, true, false, true, false, true, true])
    expect(four.values.map(value => value.count).sort()).toEqual([1, 2, 3, 4])
    expect([four.reach[0], four.reach.slice(4)]).toEqual([1, [0, 0, 0, 0, 0]])
    expect(four.reach.slice(1, 4).every(between)).toBe(true)
  })

  it("says of an open mark without an official record why it cannot be confirmed yet", () => {
    // 3, 1, 4, 7 and won there: by Capturing Radiance or not, the records leave open.
    const items = [10000002, 10000003, 10000002, 10000003, 10000002, 10000002]
    const rows = items.map((itemId, n) => record(n, 5, itemId))
    const { tagNotes, full } = zh.wishes
    const tips = [false, true].map(live => {
      const seen = rows.map((row, n) => (live && n === 5 ? { ...row, live } : row))
      const pulls = pullsByPool([before5, ...seen]).character
      const last = poolCard(summarize("character", pulls), pulls).pulls.at(-1)
      return last && [markText(last), last.maybe !== undefined]
    })
    const open = tagNotes.maybe(0.05 / 0.525)
    expect(tips).toEqual([
      [`${open} · ${full.confirmRadiance}`, true],
      [`${open} · ${tagNotes.locks.live}`, true],
    ])
  })

  it("writes the counter and its chance in a few characters, and the badge's strength", () => {
    const { certain, about } = zh.wishes.archive
    expect([0, 6, 7, 8, 9].map(count => radianceChance(readRadiance(count)))).toEqual([
      "0%",
      "1%",
      "5%",
      "25%",
      certain,
    ])
    expect([0, 6, 9].map(count => featuredChance(readRadiance(count)))).toEqual([
      "50%",
      "50.5%",
      "100%",
    ])
    const open = readRadiance([0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0.6])
    expect(radianceChance(open)).toBe(about(0.604))
    expect([radianceCount(readRadiance(7)), radianceCount(open)]).toEqual(["7/9", "9/9?"])
    expect([0, 0.006, 0.01, 0.05, 0.25, 0.604, 1].map(radianceLevel)).toEqual([0, 1, 1, 2, 3, 3, 4])
  })

  it("lists the five-stars the counter hangs on, one without an official record marked so", () => {
    const pulls = pullsByPool([record(0, 5, 10000002), record(1, 5, 10000002)]).character
    const summary = {
      ...summarize("character", pulls),
      radianceOpen: pulls.map((pull, i) => ({ ...pull, maybe: 0.4, live: i === 1 || undefined })),
    }
    expect(presentRadiance(summary)?.open.map(pull => [pull.id, pull.maybe, pull.live])).toEqual(
      pulls.map((pull, i) => [pull.id, 0.4, i === 1]),
    )
  })

  it("says an estimated chance as a whole percent, and not as none or all when it is neither", () => {
    const chances = [0.004, 0.0198, 0.4, 0.996]
    expect(chances.map(en.wishes.archive.about)).toEqual([
      "under 1%",
      "about 2%",
      "about 40%",
      "over 99%",
    ])
    expect(chances.map(chance => /\d+%/.exec(zh.wishes.archive.about(chance))?.[0])).toEqual([
      "1%",
      "2%",
      "40%",
      "99%",
    ])
  })

  it("has the same text in both languages", () => {
    expect(Object.keys(en.wishes.archive).sort()).toEqual(Object.keys(zh.wishes.archive).sort())
    expect(Object.keys(en.wishes.deleteArchive).sort()).toEqual(
      Object.keys(zh.wishes.deleteArchive).sort(),
    )
  })
})
