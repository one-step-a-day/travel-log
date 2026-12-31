// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { wielderKey } from "@/domain/builds"
import { buildsOf, type GearData } from "@/domain/gear"
import type { PartyPick } from "@/domain/gearPartyPresets"
import type { ListedPreset } from "@/domain/gearPartySeats"
import { pickedBy } from "./picking"

/**
 * The recommended parties listed, those of one lead together: a lead comes where the first of its
 * parties does, and its parties keep their order.
 */
export function byLead(listed: readonly ListedPreset[]) {
  const groups = new Map<string, ListedPreset[]>()
  for (const each of listed) {
    const lead = each.seats[0]?.pick?.character
    if (lead === undefined) continue
    const group = groups.get(lead)
    if (group) group.push(each)
    else groups.set(lead, [each])
  }
  return [...groups].map(([lead, parties]) => ({ lead, parties }))
}

/**
 * Who of an account a pick is, by the key it has them by (`keys`; its Traveler may be of another
 * element), and what that one is geared by once the party is saved: the build the pick names while
 * the character's builds have it, else what the character is geared by anyway.
 */
export function gearedIn(gear: GearData, keys: readonly string[], pick: PartyPick) {
  const key = keys.find(each => wielderKey(each) === wielderKey(pick.character)) ?? pick.character
  const builds = buildsOf(gear, key)
  const named = builds.some(({ id }) => id === pick.build) ? pick.build : undefined
  return { key, builds, by: named ?? pickedBy(gear, key) }
}
