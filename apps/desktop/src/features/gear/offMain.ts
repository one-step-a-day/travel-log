// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { buildNeed, type GearBuild } from "@/domain/gear"
import type { MemberGear } from "@/domain/gearTeam"
import type { Artifact, SlotKey } from "@/domain/good"

/** Whether a piece's main stat is none of those a build asks for in its slot. */
export function isOffMain(build: GearBuild | undefined, { slotKey, mainStatKey }: Artifact) {
  const mains = build && buildNeed(build).mains[slotKey]
  return !!mains && mains.length > 0 && !mains.includes(mainStatKey)
}

/**
 * The slots of `five`, the pieces to be worn, that change to one suggested without a main stat of
 * the build: its sets and main stats cannot all be met. Pinned and tried ones are the player's
 * choice.
 */
export function offMainSwaps(
  { by, worn, picks = [], pins }: MemberGear,
  builds: readonly GearBuild[],
  five: readonly Artifact[],
): SlotKey[] {
  const build = builds.find(({ id }) => id === by)
  const old = new Set(worn.map(({ artifact }) => artifact))
  return picks
    .map(({ artifact }) => artifact)
    .filter(
      each =>
        five.includes(each) &&
        !old.has(each) &&
        !pins.includes(each.slotKey) &&
        isOffMain(build, each),
    )
    .map(({ slotKey }) => slotKey)
}
