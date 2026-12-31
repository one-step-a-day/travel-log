// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useMemo } from "react"
import { BY_WEIGHTS, buildsOf } from "@/domain/gear"
import { withoutDropped } from "@/domain/gearMarks"
import { type CharacterSeeds, isSeed } from "@/domain/gearSeeds"
import type { SoloGear } from "@/domain/gearSolo"
import { changeBy, gearable, groupOf, lowers, swaps } from "@/domain/gearTeam"
import { SLOTS, type SlotKey } from "@/domain/good"
import { characterStats } from "@/domain/stats"
import { changeText, SOME } from "@/features/gear/changes"
import { useGearSeedStore } from "@/stores/gearSeedStore"
import { useGearSoloStore } from "@/stores/gearSoloStore"
import { useGearViewStore } from "@/stores/gearViewStore"
import { usePublicIndex } from "@/stores/publicDataStore"
import { useSeeds } from "@/stores/useSeeds"
import { type GearProps, NO_TRIES, useSolo } from "@/stores/useSolo"
import { useStopWhenGone } from "@/stores/useStopWhenGone"

/** What the optimizer comes to; `working` until it does. */
export type Answer<T> = T | "working" | "failed"
/**
 * The pieces worth levelling, and the highest chance among them, 0 to 1; `isWhole` where five are
 * suggested, without which none can be compared.
 */
export type SeedSum = { count: number; chance: number; isWhole: boolean }
export type Suggested = { solo: Answer<SoloGear>; seeds: Answer<SeedSum> }

/**
 * What the optimizer has for a character, by the options set on its page, worked out while
 * `isShown` and kept after; undefined for a character without a build to go by.
 */
export function useSuggested(
  props: GearProps,
  characterKey: string,
  isShown: boolean,
): Suggested | undefined {
  const { account, gear } = props
  // The default builds, as its page has them.
  usePublicIndex("gear", true)
  // The first Traveler stands for every element there, so the others have no answer.
  const able = useMemo(() => gearable(account, gear), [account, gear])
  const own = able.find(({ character }) => character.key === characterKey)
  const isKnown = own !== undefined && buildsOf(gear, characterKey).length > 0
  // One newer than the game data may have a build of the player's, but nothing to work with.
  const canWork = isKnown && characterStats(own.character, own.weapon, []) !== undefined
  const isAsked = isShown && canWork
  const solo = useSolo(props, characterKey, NO_TRIES, isAsked)
  const keys = useMemo(() => [characterKey], [characterKey])
  useSeeds(props, keys, undefined, isAsked)
  useStopWhenGone(useGearSoloStore.getState().stop, isAsked)
  useStopWhenGone(useGearSeedStore.getState().stop, isAsked)
  const found = useGearSeedStore(s => s.found.get(characterKey))
  const isReady = useGearSeedStore(s => s.ready.has(characterKey))
  const seedError = useGearSeedStore(s => s.error)
  const least = useGearViewStore(s => s.seedChance)
  const sum = useMemo(
    () => found && seedSum(withoutDropped(found, gear.marks), least),
    [found, gear.marks, least],
  )
  if (!isKnown) return undefined
  if (!canWork) return { solo: "failed", seeds: "failed" }
  const pending = (error: string | null) => (error === null ? "working" : "failed")
  return {
    solo: solo.solo ?? pending(solo.error),
    seeds: sum ?? (isReady ? { count: 0, chance: 0, isWhole: true } : pending(seedError)),
  }
}

export function seedSum({ five, slots }: CharacterSeeds, least: number): SeedSum {
  const seeds = slots.flatMap(slot => slot.seeds).filter(seed => isSeed(seed, least))
  return {
    count: seeds.length,
    chance: Math.max(0, ...seeds.map(({ chance }) => chance)),
    isWhole: five.length === SLOTS.length,
  }
}

/** The least Energy Recharge a character should have: the build's, or the player's own. */
export function leastRecharge({ erFloor, limits }: SoloGear["member"]) {
  return erFloor ?? limits?.enerRech_?.min ?? undefined
}

/**
 * The pieces worn that the optimizer would change, and how much more each change does on its own,
 * as in "+3.9%", where that can be told and the pieces do more together.
 */
export function swapsOf(
  suggested: Suggested | undefined,
): ReadonlyMap<SlotKey, string | undefined> {
  const solo = suggested?.solo
  if (solo === undefined || typeof solo === "string") return new Map()
  const { member, slots } = solo
  const { next } = member
  if (member.kept || !next || groupOf(member) === "stay") return new Map()
  const isCounted = next.kind !== BY_WEIGHTS && !lowers(member)
  return new Map(
    swaps(member).map(slot => {
      const back = slots.find(each => each.slot === slot)?.back
      const by = back && isCounted ? changeBy(back, next) : undefined
      return [slot, by !== undefined && by >= SOME ? changeText(next.kind, by) : undefined]
    }),
  )
}
