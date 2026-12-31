// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "@/domain/account"
import { achievementView } from "@/domain/achievements"
import { anecdoteView } from "@/domain/anecdotes"
import { ARCANA, arcanaView } from "@/domain/arcana"
import { cookingView, type RecipesShown } from "@/domain/cooking"
import { fishingView } from "@/domain/fishing"
import { BLUEPRINT_TOTAL, codexView } from "@/domain/furnishingCodex"
import { QUEST_KINDS, questView } from "@/domain/quests"
import { SPINCRYSTALS, spincrystalView } from "@/domain/spincrystals"

/** How far the account is in a part of the collection. */
export type Progress = { done: number; total: number }

/** The parts of the collection that have a page, in the collection's order. */
export const PART_KEYS = [
  "achievements",
  "furnishings",
  "anecdotes",
  "quests",
  "arcana",
  "spincrystals",
  "cooking",
  "fishing",
] as const
export type PartKey = (typeof PART_KEYS)[number]

export type CollectionProgress = {
  /** Each part's progress as its page counts it; missing where the snapshot has none of it. */
  parts: Record<PartKey, Progress | undefined>
  /** The Primogems the achievements not done yet still give. */
  primogemsLeft?: number
  /** The anecdote seals' reward waits to be claimed. */
  sealsFull: boolean
}

/** The collection's progress, part by part; `recipesShown` is what the cooking page counts. */
export function collectionProgress(
  account: Account,
  recipesShown: RecipesShown,
): CollectionProgress {
  const achievements = account.achievements ? achievementView(account.achievements) : undefined
  const anecdotes = anecdoteView(account)
  const learned = codexView(account)?.learned
  const quests = questView(account)
  const kinds = QUEST_KINDS.flatMap(kind => quests?.kinds[kind] ?? [])
  const arcana = arcanaView(account)
  const crystals = spincrystalView(account)
  const cooking = cookingView(account, recipesShown)
  const fishing = fishingView(account)
  return {
    parts: {
      achievements: achievements && { done: achievements.done, total: achievements.total },
      furnishings: learned === undefined ? undefined : { done: learned, total: BLUEPRINT_TOTAL },
      anecdotes: anecdotes && { done: anecdotes.recorded, total: anecdotes.total },
      quests: quests && {
        done: kinds.reduce((sum, kind) => sum + kind.done, 0),
        total: kinds.reduce((sum, kind) => sum + kind.total, 0),
      },
      arcana: arcana && { done: arcana.kinds, total: ARCANA.length },
      spincrystals: { done: crystals.placed + crystals.bag, total: SPINCRYSTALS.length },
      cooking: cooking && { done: cooking.learned, total: cooking.rows.length },
      fishing: fishing && { done: fishing.done, total: fishing.rows.length },
    },
    primogemsLeft: achievements && achievements.primogems.total - achievements.primogems.earned,
    sealsFull: anecdotes?.seals.reward?.full === true,
  }
}
