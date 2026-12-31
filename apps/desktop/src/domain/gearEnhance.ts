// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Levelling artifacts in the game from the pieces worth levelling: what can be ticked for a
 * character, what that takes at most against what there is to level with, and what to lock before
 * the game is told to put materials in.
 */

import type { Account } from "./account"
import { expLeft, expSpent, upgradesLeft } from "./artifactValue"
import { type CharacterSeeds, isSeed, type Seed, seedList } from "./gearSeeds"
import { type Artifact, SLOTS } from "./good"
import { lockable } from "./ingame"

type Piece = Artifact & { guid: string }

/** A piece that can be ticked. */
export type EnhanceRow = {
  artifact: Piece
  /** None for the piece suggested itself. */
  seed?: Seed
  /** Ticked until the player says otherwise: the first one listed for its slot. */
  first: boolean
}

/** What can be levelled for a character, slot by slot: the piece suggested, then those listed. */
export function enhanceRows(found: CharacterSeeds, least: number): EnhanceRow[] {
  return SLOTS.flatMap(slotKey => {
    const current = found.five.find(each => each.slotKey === slotKey)
    const slot = found.slots.find(each => each.slot === slotKey)
    const listed = slot ? seedList(slot, least).seeds : []
    const suggested: EnhanceRow[] =
      current && lockable(current) && upgradesLeft(current) > 0
        ? [{ artifact: current, first: false }]
        : []
    const seeds = listed.flatMap((seed, at): EnhanceRow[] => {
      const { artifact } = seed
      return lockable(artifact) ? [{ artifact, seed, first: at === 0 }] : []
    })
    return [...suggested, ...seeds]
  })
}

/** The rows ticked: as the player set each, the first of each slot otherwise. */
export const tickedOf = (rows: readonly EnhanceRow[], ticks: Readonly<Record<string, boolean>>) =>
  rows.filter(({ artifact, first }) => ticks[artifact.guid] ?? first)

/**
 * Whether the page says, substat by substat, if a piece goes on. Not for an elixir's: the two
 * rolls it is sure of are not in its chance, which is therefore too low.
 */
export const isAsked = ({ elixirCrafted }: Artifact) => !elixirCrafted

/** The EXP a piece gives another by its rarity, before what went into it. */
const FODDER: Record<number, number> = { 1: 420, 2: 840, 3: 1260, 4: 2520, 5: 3780 }
/** The part of the EXP that went into a piece that the next one gets. */
const HANDED_ON = 0.8
/** The EXP of each bottle. */
const BOTTLES = { SanctifyingUnction: 2500, SanctifyingEssence: 10000 }
const MORA = "Mora"

/** The EXP a piece gives when another is levelled with it. */
export const fodderExp = (artifact: Pick<Artifact, "rarity" | "level">) =>
  (FODDER[artifact.rarity] ?? 0) + Math.floor(expSpent(artifact) * HANDED_ON)

/** The EXP the pieces take to their highest level, which is the most levelling them can use. */
export const expNeeded = (pieces: readonly Pick<Artifact, "rarity" | "level">[]) =>
  pieces.reduce((total, piece) => total + expLeft(piece), 0)

/**
 * What there is to level with: the pieces below 5 stars that are neither locked nor worn, and the
 * bottles. 5-star pieces are left out: whether the game puts them in is the player's setting.
 */
export function stockOf({ artifacts, materials }: Pick<Account, "artifacts" | "materials">) {
  const pieces = artifacts.filter(({ rarity, lock, location }) => rarity < 5 && !lock && !location)
  const bottles = Object.entries(BOTTLES).reduce(
    (total, [key, exp]) => total + (materials.get(key) ?? 0) * exp,
    0,
  )
  return {
    pieces: pieces.length,
    exp: pieces.reduce((total, piece) => total + fodderExp(piece), bottles),
    /** Levelling takes one Mora for each EXP; none where the file does not tell. */
    mora: materials.get(MORA),
  }
}

/** Whether a piece is worth levelling for any of these characters. */
export function isAnyonesSeed(artifact: Artifact, all: Iterable<CharacterSeeds>, least: number) {
  for (const { slots } of all) {
    for (const { slot, seeds } of slots) {
      if (slot !== artifact.slotKey) continue
      if (seeds.some(seed => seed.artifact === artifact && isSeed(seed, least))) return true
    }
  }
  return false
}

/**
 * The 5-star pieces levelling should not use up, each once: those tidying keeps, those worth
 * levelling for anyone by the least chance levelling goes by, which may be under the one tidying
 * goes by, and those to level. Locking them is only advised: the game puts in what is not locked,
 * but of 5 stars only with its list at a choice that has them, which the backend checks each time.
 */
export function toKeep(
  kept: readonly Artifact[],
  all: readonly CharacterSeeds[],
  least: number,
  ticked: readonly Artifact[],
) {
  const seeds = all.flatMap(({ slots }) =>
    slots.flatMap(slot => slot.seeds.filter(seed => isSeed(seed, least))),
  )
  const pieces = [...kept, ...seeds.map(({ artifact }) => artifact), ...ticked]
  return [...new Set(pieces)].filter(lockable)
}

/**
 * The pieces below 5 stars a build picks that no one wears. Only the player can lock them, and
 * one not locked the game may level others with.
 */
export const lowPicked = (
  artifacts: readonly Artifact[],
  isPicked: (artifact: Artifact) => boolean,
) =>
  artifacts.filter(
    artifact => artifact.rarity < 5 && artifact.location === "" && isPicked(artifact),
  )

/** The pieces below 5 stars worn and not locked. */
export const lowWorn = (artifacts: readonly Artifact[]) =>
  artifacts.filter(({ rarity, lock, location }) => rarity < 5 && !lock && location !== "")

/** The game's ids of these pieces; those of files without ids have none. */
export const guidsOf = (artifacts: readonly Artifact[]) =>
  artifacts.flatMap(({ guid }) => (guid !== undefined && /^\d+$/.test(guid) ? [guid] : []))

/**
 * What becomes of a piece levelling stopped at `level`, by the account's pieces as tidying has
 * them: still to wait for while the account has it below that level, gone where it has it no
 * more; else of use still, kept by tidying or worth levelling for anyone, or to let go.
 */
export function settleOf(
  { guid, level }: { guid: string; level: number },
  rows: readonly { artifact: Artifact; keep: boolean }[],
  all: readonly CharacterSeeds[],
  least: number,
) {
  const row = rows.find(({ artifact }) => artifact.guid === guid)
  if (!row) return "gone"
  if (row.artifact.level < level) return "wait"
  return row.keep || isAnyonesSeed(row.artifact, all, least) ? "useful" : "dropped"
}
