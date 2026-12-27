// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { BackendError } from "@/lib/backend/shared"
import { parseGalleryExport, parseGalleryIndex, parseGalleryState } from "./gallery"

const row = [
  "Qiqi",
  0,
  "portrait",
  "cryo",
  "",
  "",
  "",
  "UI_AvatarIcon_Qiqi",
  256,
  256,
  56894,
  "characters/portrait/qiqi.png",
  0,
  1,
  0,
  1234,
]

describe("gallery responses", () => {
  it("reads the gallery state and rejects malformed shapes", () => {
    expect(parseGalleryState({ connected: true, library: "C:/lib", count: 3 })).toEqual({
      connected: true,
      library: "C:/lib",
      count: 3,
    })
    expect(parseGalleryState({ connected: false, library: null, count: 0 })).toEqual({
      connected: false,
      library: null,
      count: 0,
    })
    expect(parseGalleryState({ connected: true, count: 3 })).toBeNull()
    expect(parseGalleryState({ connected: true, library: 1, count: 3 })).toBeNull()
    expect(parseGalleryState(null)).toBeNull()
  })

  it("reads a batch export summary and rejects malformed shapes", () => {
    expect(parseGalleryExport({ dir: "D:/out", saved: 2, missing: 1, failed: 0 })).toEqual({
      dir: "D:/out",
      saved: 2,
      missing: 1,
      failed: 0,
    })
    expect(parseGalleryExport({ dir: "D:/out", saved: 2, missing: 1 })).toBeNull()
    expect(parseGalleryExport({ dir: 1, saved: 2, missing: 1, failed: 0 })).toBeNull()
    expect(parseGalleryExport(null)).toBeNull()
  })

  it("reads the bundled index's rows and numbers them", () => {
    const index = parseGalleryIndex({
      rev: "abc",
      thumbSize: 80,
      categories: ["characters"],
      sources: ["bwiki"],
      items: [row],
    })
    expect(index.rev).toBe("abc")
    expect(index.items).toEqual([
      {
        id: 0,
        name: "Qiqi",
        category: 0,
        sub: "portrait",
        kind: "cryo",
        region: "",
        rarity: "",
        gameId: "",
        iconName: "UI_AvatarIcon_Qiqi",
        width: 256,
        height: 256,
        bytes: 56894,
        path: "characters/portrait/qiqi.png",
        source: 0,
        bg: true,
      },
    ])
  })

  it("rejects a malformed index row", () => {
    const base = { rev: "abc", thumbSize: 80, categories: ["characters"], sources: ["bwiki"] }
    expect(() => parseGalleryIndex({ ...base, items: [[...row.slice(0, 15)]] })).toThrow(
      BackendError,
    )
    expect(() => parseGalleryIndex({ ...base, items: [[...row.slice(0, 13), 2, 0, 1]] })).toThrow(
      BackendError,
    )
    expect(() => parseGalleryIndex({ ...base, items: [["only a name"]] })).toThrow(BackendError)
    expect(() => parseGalleryIndex({ ...base, categories: [1], items: [] })).toThrow(BackendError)
    expect(() => parseGalleryIndex(null)).toThrow(BackendError)
  })
})
