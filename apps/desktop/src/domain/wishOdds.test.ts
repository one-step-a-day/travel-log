// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import {
  type Arrivals,
  chanceWithin,
  characterArrivals,
  featuredRate,
  LONG_RUN,
  LOST_OVER_TIME,
  meanWishes,
  RADIANCE_START,
  radianceRate,
  refundPerWish,
  STRATEGIES,
  strategySteps,
  weaponArrivals,
} from "./wishOdds"

const fresh = { pity: 0, guaranteed: false, radiance: RADIANCE_START }
const sure = characterArrivals({ pity: 0, guaranteed: true, radiance: RADIANCE_START }, 1)
const five = sure.mean[0] ?? 0

/** A fingerprint of every number of the arrivals, bit for bit. */
function fingerprint(arrivals: Arrivals) {
  let hash = 0x811c9dc5
  const view = new DataView(new ArrayBuffer(8))
  const feed = (value: number) => {
    view.setFloat64(0, value)
    for (let i = 0; i < 8; i++) hash = Math.imul(hash ^ view.getUint8(i), 0x01000193) >>> 0
  }
  for (const list of [...arrivals.pmf, ...arrivals.cdf, Float64Array.from(arrivals.mean)]) {
    feed(list.length)
    list.forEach(feed)
  }
  return hash.toString(16)
}

describe("wish odds", () => {
  it("keeps every number as it is, bit for bit, however the sums are laid out", () => {
    const open = [0.1, 0, 0, 0.3, 0, 0, 0.25, 0.05, 0.2, 0.1]
    const all = [
      characterArrivals({ pity: 0, guaranteed: false, radiance: 3 }, 7),
      characterArrivals({ pity: 62, guaranteed: true, radiance: open }, 3),
      characterArrivals({ pity: 89, guaranteed: false, radiance: 9 }, 2),
      weaponArrivals({ pity: 0, guaranteed: false, fate: 0 }, 5),
      weaponArrivals({ pity: 40, guaranteed: true, fate: 1 }, 3),
      weaponArrivals({ pity: 70, guaranteed: true, fate: 0 }, 2),
    ]
    expect(all.map(fingerprint)).toEqual([
      "9a453c0a",
      "8fb339bf",
      "77913113",
      "a9dbb489",
      "d75a1786",
      "9d03ed53",
    ])
  })

  it("wins a 50/50 by Capturing Radiance by the counter's chance, always at 9", () => {
    const counts = Array.from({ length: 10 }, (_, count) => count)
    expect(counts.map(radianceRate)).toEqual([0, 0, 0, 0, 0, 0, 0.01, 0.05, 0.25, 1])
    expect(counts.map(count => featuredRate(count).toFixed(3))).toEqual([
      ...Array.from({ length: 6 }, () => "0.500"),
      "0.505",
      "0.525",
      "0.625",
      "1.000",
    ])
    // A lost 50/50 takes one more five-star.
    for (const count of counts) {
      const open = characterArrivals({ pity: 0, guaranteed: false, radiance: count }, 1)
      expect(open.mean[0]).toBeCloseTo(five * (2 - featuredRate(count)), 6)
    }
  })

  it("matches the counter model's published numbers (BV1vN2EzyEgR)", () => {
    expect(five.toFixed(4)).toBe("62.2973")
    const from = characterArrivals(fresh, 7)
    expect([from.mean[0], from.mean[6]].map(mean => mean?.toFixed(2))).toEqual(["93.45", "636.04"])
    // Over time: the 50/50s won, and the featured ones among all five-stars.
    expect((1 - LOST_OVER_TIME).toFixed(4)).toBe("0.5527")
    expect((1 / (1 + LOST_OVER_TIME)).toFixed(4)).toBe("0.6909")
    // Where the counter stands at a 50/50, in percent.
    expect(LONG_RUN.map(share => (share * 100).toFixed(1)).join()).toBe(
      "16.3,10.7,5.6,21.4,11.1,5.4,11.7,5.6,2.7,9.5",
    )
    // C6 from nothing: the wishes 95% and 99% of players get it within.
    const within = (share: number) => from.cdf[6]?.findIndex(chance => chance >= share)
    expect([within(0.95), within(0.99)]).toEqual([798, 855])
    const weapon = weaponArrivals({ pity: 0, guaranteed: false, fate: 0 }, 5)
    expect(weapon.mean.map(m => m.toFixed(2))).toEqual([
      "86.53",
      "173.06",
      "259.60",
      "346.13",
      "432.66",
    ])
  })

  it("moves the counter: 2 off for a 50/50 won, 3 on for one lost, back to 3 after Radiance", () => {
    const second = (radiance: number) =>
      characterArrivals({ pity: 0, guaranteed: false, radiance }, 2).mean.map(m => m.toFixed(2))
    expect([0, 3, 5, 6, 7, 8, 9].map(second)).toEqual([
      ["93.45", "186.89"],
      ["93.45", "186.74"],
      ["93.45", "183.00"],
      ["93.13", "171.16"],
      ["91.89", "170.54"],
      ["85.66", "167.31"],
      ["62.30", "155.74"],
    ])
  })

  it("adds up to one, and weighs a counter the records leave open by its chances", () => {
    const total = sure.pmf[0]?.reduce((sum, p) => sum + p, 0) ?? 0
    expect(total).toBeCloseTo(1, 8)
    const at = (radiance: number | number[]) =>
      characterArrivals({ pity: 10, guaranteed: false, radiance }, 2).mean[1] ?? 0
    const odds = [0, 0, 0, 0.4, 0, 0, 0.6, 0, 0, 0]
    expect(at(odds)).toBeCloseTo(0.4 * at(3) + 0.6 * at(6), 6)
  })

  it("is certain at hard pity with the counter at 9", () => {
    const last = characterArrivals({ pity: 89, guaranteed: false, radiance: 9 }, 1)
    expect(last.pmf[0]?.[1]).toBeCloseTo(1, 12)
    const weapon = weaponArrivals({ pity: 79, guaranteed: false, fate: 1 }, 1)
    expect(weapon.pmf[0]?.[1]).toBeCloseTo(1, 12)
  })

  it("adds the two banners' wishes", () => {
    const c = characterArrivals(fresh, 2)
    const w = weaponArrivals({ pity: 0, guaranteed: false, fate: 0 }, 1)
    expect(chanceWithin(c, 0, w, 0, 0)).toBe(1)
    expect(chanceWithin(c, 1, w, 0, 0)).toBe(0)
    expect(chanceWithin(c, 2, w, 1, 100_000)).toBeCloseTo(1, 6)
    const half = chanceWithin(c, 1, w, 1, 200)
    expect(half).toBeGreaterThan(0)
    expect(half).toBeLessThan(chanceWithin(c, 1, w, 0, 200))
    expect(meanWishes(c, 1, w, 1)).toBeCloseTo((c.mean[0] ?? 0) + (w.mean[0] ?? 0), 8)
  })

  it("orders a strategy's steps", () => {
    expect(strategySteps(0).slice(0, 3)).toEqual([
      { characters: 1, weapons: 0 },
      { characters: 1, weapons: 1 },
      { characters: 2, weapons: 1 },
    ])
    expect(strategySteps("weapon")[0]).toEqual({ characters: 0, weapons: 1 })
    for (const strategy of STRATEGIES) {
      expect(strategySteps(strategy).at(-1)).toEqual({ characters: 7, weapons: 5 })
    }
    expect(strategySteps(0)).toHaveLength(12)
  })

  it("gives back about half a Starglitter a wish on a character banner", () => {
    expect(refundPerWish(18 / 26).starglitter).toBeCloseTo(0.503, 3)
  })
})
