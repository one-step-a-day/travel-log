// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { type Account, parseAccount } from "@/domain/account"
import { ARCANA } from "@/domain/arcana"
import type { RecipesShown } from "@/domain/cooking"
import { BLUEPRINT_TOTAL } from "@/domain/furnishingCodex"
import { SPINCRYSTALS } from "@/domain/spincrystals"
import data from "@/generated/zh/collection.json"
import { collectionProgress } from "./collections"

const SHOWN: RecipesShown = { ended: true, otherServer: true }
const craftable = Object.entries(data.furnishings)
  .filter(([, furnishing]) => "recipe" in furnishing)
  .map(([id]) => Number(id))

describe("collectionProgress", () => {
  it("has no progress for the parts the snapshot lacks", () => {
    const { parts, primogemsLeft, sealsFull } = collectionProgress(
      parseAccount({ format: "GOOD" }),
      SHOWN,
    )
    expect(parts.achievements).toBeUndefined()
    expect(parts.furnishings).toBeUndefined()
    expect(parts.anecdotes).toBeUndefined()
    expect(parts.quests).toBeUndefined()
    expect(parts.arcana).toBeUndefined()
    expect(parts.cooking).toBeUndefined()
    expect(primogemsLeft).toBeUndefined()
    expect(sealsFull).toBe(false)
  })

  it("counts each part as its page does", () => {
    const [recipe] = data.recipes
    const [quest] = data.quests
    const [crystal] = data.spincrystals
    const account = parseAccount({
      format: "GOOD",
      gi_collections: {
        blueprints: craftable.slice(0, 3),
        recipes: { [recipe?.id ?? 0]: 1 },
        quests: { finished: quest?.quests ?? [], active: [] },
        spincrystals: [crystal?.id ?? 0],
      },
    })
    const { parts } = collectionProgress(account, SHOWN)
    expect(parts.furnishings).toEqual({ done: 3, total: BLUEPRINT_TOTAL })
    expect(parts.cooking?.done).toBe(1)
    expect(parts.cooking?.total).toBeGreaterThan(1)
    expect(parts.quests?.done).toBe(1)
    expect(parts.quests?.total).toBeGreaterThan(1)
    expect(parts.spincrystals).toEqual({ done: 1, total: SPINCRYSTALS.length })
  })

  it("counts the kinds of Lunar Arcana held, not the copies", () => {
    const [one, two] = ARCANA
    const account: Account = {
      ...parseAccount({ format: "GOOD" }),
      endgame: {
        theater: {
          season: 1,
          acts: 0,
          stars: 0,
          maxStars: 0,
          starredActs: [],
          arcana: new Map([
            [one?.id ?? 0, 3],
            [two?.id ?? 0, 0],
          ]),
        },
      },
    }
    expect(collectionProgress(account, SHOWN).parts.arcana).toEqual({
      done: 1,
      total: ARCANA.length,
    })
  })

  it("says what the achievements still give and when the seals' reward waits", () => {
    const [first] = data.achievements
    const base = parseAccount({ format: "GOOD" })
    const achievements = { done: new Map([[first?.id ?? 0, undefined]]), progress: null }
    const waiting = (progress: number): Account => ({
      ...base,
      achievements,
      anecdotes: {
        entries: new Map(),
        unlockedAreas: new Set(),
        reward: { index: 2, progress, target: 10 },
      },
    })
    const full = collectionProgress(waiting(10), SHOWN)
    expect(full.parts.achievements?.done).toBe(1)
    expect(full.primogemsLeft).toBeGreaterThan(0)
    expect(full.sealsFull).toBe(true)
    expect(full.parts.anecdotes?.done).toBe(0)
    expect(collectionProgress(waiting(9), SHOWN).sealsFull).toBe(false)
  })
})
