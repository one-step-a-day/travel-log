// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { itemOf } from "@/domain/wishes"
import { BUNDLED_WISHES, setWishTable } from "@/domain/wishTable"
import { HistoryView } from "./HistoryView"
import { exportedItems, itemView } from "./items"

vi.hoisted(() => {
  vi.stubGlobal("location", { hash: "" })
  vi.stubGlobal("addEventListener", () => {})
})

/** An item this version has no name for, on a banner of a version it did not come with. */
const FIVE = 99_000_001
const last = BUNDLED_WISHES.banners.at(-1)
const newer = last && {
  ...BUNDLED_WISHES,
  version: "new",
  banners: [...BUNDLED_WISHES.banners, { ...last, version: "99.1", up5: [FIVE] }],
  items: { ...BUNDLED_WISHES.items, [FIVE]: "c:FakeHero" },
  versions: [...BUNDLED_WISHES.versions, "99.1"],
}

afterEach(() => setWishTable(BUNDLED_WISHES))

describe("newer wish data", () => {
  it("adds its version and its items to the banner history", () => {
    const page = () => renderToStaticMarkup(<HistoryView account={undefined} />)
    expect(page()).not.toContain("99.1")
    if (newer) setWishTable(newer)
    expect(page()).toContain("99.1")
    expect(page()).toContain(itemView(FIVE).name)
  })

  it("shows an item without a name by its record's, or as not in the data yet", () => {
    if (newer) setWishTable(newer)
    expect(itemView(FIVE).name).toContain("FakeHero")
    expect(itemView(FIVE).name).not.toBe("FakeHero")
    expect(itemView(FIVE, "Fake Hero")).toMatchObject({ name: "Fake Hero", kind: "characters" })
    const known = BUNDLED_WISHES.banners[0]?.up5[0] ?? 0
    expect(itemView(known, "Fake Hero")).toEqual(itemView(known))
  })

  it("does not put items without a name in an export", () => {
    const before = exportedItems()
    expect(Object.keys(before).length).toBeGreaterThan(0)
    if (newer) setWishTable(newer)
    expect(itemOf(FIVE)?.key).toBe("FakeHero")
    expect(exportedItems()).toEqual(before)
  })
})
