// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Account } from "./account"
import { builds as data } from "./gameBuilds"
import type { Gains } from "./stats"

const add = (parts: readonly Record<string, number>[]) => {
  const sums: Record<string, number> = {}
  for (const part of parts) {
    for (const [key, value] of Object.entries(part)) sums[key] = (sums[key] ?? 0) + value
  }
  return sums
}

/** What quests leave the Traveler with for good, whatever the element. */
const QUEST_GAINS: readonly { quest: number; base?: Gains["base"]; stats?: Gains["stats"] }[] = [
  // "Ever So Close", Chapter III: Act I: the knowledge capsule. This one and the next are written
  // by hand, after the BWIKI Traveler page: no table links these stats to their quests.
  { quest: 3006, base: { atk: 3 } },
  // "Special Training", Skirk's story quest: its three sessions.
  { quest: 15035, base: { atk: 7, hp: 50 }, stats: { eleMas: 15 } },
  // "Welkin Moon's Homecoming", the last of Song of the Welkin Moon: Act VIII: a bonus for each
  // element resonated with. The account does not say which those are, so all seven count. The
  // game's attribute page has them, though the stats the server sends at login do not.
  { quest: 6017, stats: add(Object.values(data.travelerBonuses)) },
]

export const GAIN_QUESTS = QUEST_GAINS.map(gain => gain.quest)

/** The stats the account's finished quests gave its Traveler; none when the quests were not read. */
export function travelerGains({ collections }: Pick<Account, "collections">): Gains {
  const done = QUEST_GAINS.filter(({ quest }) => collections?.quests?.has(quest))
  return {
    base: add(done.map(({ base = {} }) => base)),
    stats: add(done.map(({ stats = {} }) => stats)),
  }
}
