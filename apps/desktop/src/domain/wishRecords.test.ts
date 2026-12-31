// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, beforeEach, describe, expect, it } from "vitest"
import english from "@/generated/en/names.json"
import { bannerPulls, pullsByPool, summarize } from "./wishes"
import { readyRecords, type StoredWish } from "./wishRecords"
import { BUNDLED_WISHES, setWishTable } from "./wishTable"

/** Items only the server's wish data knows, on a banner of its own. */
const FIVE = 99_000_001
const FOUR = 99_000_002
const from = (BUNDLED_WISHES.banners.at(-1)?.from ?? 0) + 21 * 86_400_000
const banner = {
  type: 301,
  version: "99.1",
  phase: 1,
  from,
  to: from + 20 * 86_400_000,
  name: "Fake",
  up5: [FIVE],
  up4: [FOUR],
}
const lost = 10_000_003

const newer = {
  ...BUNDLED_WISHES,
  version: "new",
  banners: [...BUNDLED_WISHES.banners, banner],
  items: { ...BUNDLED_WISHES.items, [FIVE]: "c:HeroOfFakes", [FOUR]: "w:FakesBow" },
}

beforeEach(() => setWishTable(newer))
afterEach(() => setWishTable(BUNDLED_WISHES))

/** A record a minute after the one before it. */
const wish = (n: number, itemId: number, name = ""): StoredWish => ({
  id: String(n),
  gachaType: 301,
  itemId,
  time: from + n * 60_000,
  name,
})
const five = (n: number) => wish(n, 0, "Hero of Fakes")
const four = (n: number) => wish(n, 0, "Fake's Bow")
const rest = (at: number, count: number) =>
  Array.from({ length: count }, (_, i) => wish(at + i, 11301))
/** What the records come to: the pity, the tags and the counter, and the banner's result. */
function result(stored: readonly StoredWish[]) {
  const records = readyRecords(stored)
  const { pity, pity4, guaranteed, radianceOdds, total, fives } = summarize(
    "character",
    pullsByPool(records).character,
  )
  const own = bannerPulls(records).find(b => b.banner === banner)
  return {
    ...{ pity, pity4, guaranteed, radianceOdds, total },
    fives: fives.map(pull => [pull.itemId, pull.pity, pull.tag]),
    banner: own && { pulls: own.pulls, carried: own.carried, gotUp: own.gotUp },
  }
}

describe("records stored without an item id", () => {
  it("get it from the English name, as every key is made from one", () => {
    const stored = Object.entries(BUNDLED_WISHES.items).map(([id, item], n) => {
      const table: Record<string, { name: string }> =
        english[item.startsWith("c:") ? "characters" : "weapons"]
      return { id: Number(id), record: wish(n, 0, table[item.slice(2)]?.name) }
    })
    const ids = readyRecords(stored.map(({ record }) => record)).map(r => r.itemId)
    expect(ids).toEqual(stored.map(({ id }) => id))
  })

  it("count as the new items they are: the pity starts over, and the banner gave its five-star", () => {
    // 20 without a five-star, the new one, and 5 more with a new four-star.
    const stored = [...rest(0, 20), five(20), ...rest(21, 3), four(24), ...rest(25, 1)]
    expect(readyRecords(stored)[20]).toMatchObject({ itemId: FIVE, rank: 5 })
    expect(readyRecords(stored)[24]).toMatchObject({ itemId: FOUR, rank: 4 })
    expect(result(stored)).toMatchObject({
      pity: 5,
      pity4: 1,
      guaranteed: false,
      fives: [[FIVE, 21, "won"]],
      banner: { pulls: 26, carried: 5, gotUp: true },
    })
    // After a lost 50/50 it takes the guarantee.
    const after = result([wish(0, lost), ...rest(1, 9), five(10)])
    expect(after.guaranteed).toBe(false)
    expect(after.fives[0]).toEqual([FIVE, 10, "guaranteed"])
  })

  it("come to the same once an update of the app has filled the ids in", () => {
    const stored = [wish(0, lost), ...rest(1, 9), five(10), four(11), five(12), ...rest(13, 4)]
    const filled = stored.map(r =>
      r.itemId === 0 ? { ...r, itemId: r.name === "Fake's Bow" ? FOUR : FIVE, name: "" } : r,
    )
    expect(result(filled)).toEqual(result(stored))
  })

  it("stay unknown when the wish data has no such item either", () => {
    const stored = [...rest(0, 3), wish(3, 0, "Somebody Else"), wish(4, 0)]
    expect(readyRecords(stored).slice(3)).toMatchObject([
      { itemId: 0, rank: 0, name: "Somebody Else" },
      { itemId: 0, rank: 0 },
    ])
  })

  it("get it later as well, once the wish data knows the item", () => {
    const now = readyRecords([five(0)])
    setWishTable(BUNDLED_WISHES)
    const before = readyRecords([five(0)])
    expect(before[0]).toMatchObject({ itemId: 0, rank: 0 })
    setWishTable(newer)
    expect(readyRecords(before)).toEqual(now)
  })
})
