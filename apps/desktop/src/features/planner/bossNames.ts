// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { materialData } from "@/domain/names"
import { summaryGroup, WEEKLY_BOSS_GROUP, WORLD_BOSS_GROUP } from "@/domain/plan"

const BOSS_GROUPS: readonly string[] = [WORLD_BOSS_GROUP, WEEKLY_BOSS_GROUP]

/**
 * The bosses that drop a world or weekly boss material, by name; none for any other. One's other
 * forms and what it summons, named after it ("Maguu Kenki: Lone Gale"), are left out.
 */
export function bossNames(key: string) {
  if (!BOSS_GROUPS.includes(summaryGroup(key))) return []
  const names = (materialData(key).drops ?? []).map(drop => drop.name)
  return names.filter(name => !names.some(other => other !== name && name.startsWith(other)))
}
