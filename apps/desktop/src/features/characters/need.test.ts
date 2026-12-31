// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { Account } from "@/domain/account"
import type { Character } from "@/domain/good"
import { characterNeed } from "@/domain/planner"
import { needOf } from "./need"

const KEY = "KamisatoAyaka"
const RAISED: Character = {
  key: KEY,
  level: 90,
  ascension: 6,
  constellation: 0,
  talent: { auto: 10, skill: 10, burst: 10 },
}

function account(character: Character, materials = new Map([["FakeItem", 1]])): Account {
  return {
    characters: [character],
    weapons: [],
    artifacts: [],
    materials,
    characterInfo: new Map(),
  }
}

describe("needOf", () => {
  it("lists only what is below level 90 and talents 10", () => {
    const character = {
      ...RAISED,
      level: 80,
      ascension: 5,
      talent: { auto: 1, skill: 9, burst: 10 },
    }
    const rows = needOf(account(character), KEY)?.rows
    expect(rows?.map(({ of, from, to }) => [of, from, to])).toEqual([
      ["level", 80, 90],
      ["auto", 1, 10],
      ["skill", 9, 10],
    ])
    expect(rows?.every(row => row.short > 0)).toBe(true)
  })

  it("has nothing left at 90 with talents 10, nor past it", () => {
    expect(needOf(account(RAISED), KEY)).toMatchObject({ rows: [], lines: [] })
    expect(needOf(account({ ...RAISED, level: 100 }), KEY)?.rows).toEqual([])
  })

  it("holds each row against the bag alone, and the materials all together", () => {
    const talent = { auto: 9, skill: 9, burst: 10 }
    const from = { stage: { level: 90, phase: 6 }, talents: talent }
    const one = characterNeed(KEY, from, { ...from, talents: { ...talent, auto: 10 } })
    const need = needOf(account({ ...RAISED, talent }, new Map(one)), KEY)
    expect(need?.rows.map(row => row.short)).toEqual([0, 0])
    expect(need?.lines.some(line => line.have < line.need)).toBe(true)
  })

  it("says nothing is short without the bag, and nothing at all for an unknown character", () => {
    const talent = { auto: 1, skill: 10, burst: 10 }
    const need = needOf(account({ ...RAISED, talent }, new Map()), KEY)
    expect(need?.bagRead).toBe(false)
    expect(need?.rows.map(row => row.short)).toEqual([0])
    expect(needOf(account({ ...RAISED, key: "FakeCharacter" }), "FakeCharacter")).toBeUndefined()
  })
})
