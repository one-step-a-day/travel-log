// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { GalleryItem } from "@/lib/backend/gallery"
import { categoryCounts, filterGallery, formatFileSize, subOptions } from "./gallery"

function item(id: number, patch: Partial<GalleryItem> = {}): GalleryItem {
  return {
    id,
    name: `icon ${id}`,
    category: 0,
    sub: "",
    kind: "",
    region: "",
    rarity: "",
    gameId: "",
    iconName: "",
    width: 256,
    height: 256,
    bytes: 1024,
    path: `a/${id}.png`,
    source: 0,
    bg: false,
    ...patch,
  }
}

const items = [
  item(0, { name: "Qiqi", category: 0, sub: "portrait", iconName: "UI_AvatarIcon_Qiqi" }),
  item(1, { name: "Skirk", category: 0, sub: "portrait", gameId: "100000999" }),
  item(2, { name: "Sands", category: 1, sub: "flower", kind: "sands" }),
  item(3, { name: "Frostflower", category: 1, sub: "winter", iconName: "UI_RelicIcon_15001_4" }),
]

describe("the icon gallery's filters", () => {
  it("keeps the picked category and its subcategory", () => {
    expect(filterGallery(items, { category: 0, sub: null, query: "" }).map(i => i.id)).toEqual([
      0, 1,
    ])
    expect(filterGallery(items, { category: 1, sub: "flower", query: "" }).map(i => i.id)).toEqual([
      2,
    ])
  })

  it("searches names, icon names, game ids and subcategories, ignoring case", () => {
    expect(
      filterGallery(items, { category: null, sub: null, query: "kirk" }).map(i => i.id),
    ).toEqual([1])
    expect(
      filterGallery(items, { category: null, sub: null, query: "ui_relicicon" }).map(i => i.id),
    ).toEqual([3])
    expect(
      filterGallery(items, { category: null, sub: null, query: "100000999" }).map(i => i.id),
    ).toEqual([1])
    expect(
      filterGallery(items, { category: 1, sub: null, query: "winter" }).map(i => i.id),
    ).toEqual([3])
    expect(
      filterGallery(items, { category: null, sub: null, query: "  frost  " }).map(i => i.id),
    ).toEqual([3])
    expect(filterGallery(items, { category: null, sub: null, query: "missing" })).toEqual([])
  })

  it("counts each category and lists a category's subcategories in index order", () => {
    expect(categoryCounts(items, 3)).toEqual([2, 2, 0])
    expect(subOptions(items, 1)).toEqual([
      { name: "flower", count: 1 },
      { name: "winter", count: 1 },
    ])
    expect(subOptions(items, 0)).toEqual([{ name: "portrait", count: 2 }])
    expect(subOptions(items, 2)).toEqual([])
  })

  it("writes file sizes in readable units", () => {
    expect(formatFileSize(512)).toBe("512 B")
    expect(formatFileSize(8 * 1024)).toBe("8.0 KB")
    expect(formatFileSize(220 * 1024)).toBe("220 KB")
    expect(formatFileSize(3 * 1024 * 1024)).toBe("3.0 MB")
  })
})
