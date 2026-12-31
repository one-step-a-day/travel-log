// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Who of an account stands where in a recommended party, and who stands in for a character it
 * lacks.
 */

import { wielderKey } from "./builds"
import type { PartyPick, PartyPreset, PartySlot } from "./gearPartyPresets"
import type { Character } from "./good"

/** The characters an account has: the constellations of each by key, and their wielder keys. */
export type Owned = { constellations: ReadonlyMap<string, number>; wielders: ReadonlySet<string> }

export const ownedOf = (
  characters: readonly Pick<Character, "key" | "constellation">[],
): Owned => ({
  constellations: new Map(characters.map(({ key, constellation }) => [key, constellation])),
  wielders: new Set(characters.map(({ key }) => wielderKey(key))),
})

/**
 * Whether an account has someone for a pick. Any Traveler it has stands for the one picked; but
 * constellations are an element's own, so a pick that takes some is met only by that very Traveler.
 */
export const canStand = (
  { character, constellation }: PartyPick,
  { constellations, wielders }: Owned,
) =>
  constellation === undefined
    ? wielders.has(wielderKey(character))
    : (constellations.get(character) ?? 0) >= constellation

/** Who stands in a slot: none where the account has no one for it. */
export type Seat = {
  slot: PartySlot
  pick?: PartyPick
  /** The pick's place among the slot's, 0 for the first. */
  rank?: number
}

/**
 * Who of the characters an account has stands where in a party: someone in the first slot, which a
 * party is not itself without, then as few slots empty as can be, then the picks as early in their
 * lists, those of the earlier slots first. `fixed` has the character
 * the player chose for a slot, by its id; `wanted` is one that is to stand in it where it can.
 * A pick the account's character has too few constellations for is as one it lacks.
 */
export function seatsOf(
  preset: PartyPreset,
  owned: Owned,
  fixed: Readonly<Record<string, string>> = {},
  wanted?: string,
): Seat[] {
  const { slots } = preset
  const chosen = new Map<string, string>()
  const taken = new Set<string>()
  for (const { id, picks } of slots) {
    const key = Object.hasOwn(fixed, id) ? fixed[id] : undefined
    if (key === undefined || taken.has(wielderKey(key))) continue
    if (!picks.some(pick => pick.character === key && canStand(pick, owned))) continue
    chosen.set(id, key)
    taken.add(wielderKey(key))
  }
  const empty = slots.map(({ picks }) => picks.length)
  let best: number[] | undefined
  let bestWith: number[] | undefined
  const ranks: number[] = []
  const used = new Set<string>()
  const weigh = () => {
    const filled = ranks.filter((rank, at) => rank < (empty[at] ?? 0))
    const score = [
      (ranks[0] ?? 0) < (empty[0] ?? 0) ? 0 : 1,
      ranks.length - filled.length,
      filled.reduce((sum, rank) => sum + rank, 0),
    ]
    const isBetter = (than: number[] | undefined) => {
      if (!than) return true
      const mine = [...score, ...ranks]
      const at = mine.findIndex((value, place) => value !== than[place])
      return at >= 0 && (mine[at] ?? 0) < (than[at] ?? 0)
    }
    if (isBetter(best)) best = [...score, ...ranks]
    if (wanted !== undefined && used.has(wielderKey(wanted)) && isBetter(bestWith)) {
      bestWith = [...score, ...ranks]
    }
  }
  const place = (at: number) => {
    const slot = slots[at]
    if (!slot) return weigh()
    const only = chosen.get(slot.id)
    slot.picks.forEach((pick, rank) => {
      const { character } = pick
      const who = wielderKey(character)
      const isFree = only === undefined ? !taken.has(who) : character === only
      if (!isFree || !canStand(pick, owned) || used.has(who)) return
      used.add(who)
      ranks.push(rank)
      place(at + 1)
      ranks.pop()
      used.delete(who)
    })
    if (only !== undefined) return
    ranks.push(slot.picks.length)
    place(at + 1)
    ranks.pop()
  }
  place(0)
  const found = (bestWith ?? best ?? []).slice(3)
  return slots.map((slot, at) => {
    const rank = found[at]
    const pick = rank === undefined ? undefined : slot.picks[rank]
    return pick ? { slot, pick, rank } : { slot }
  })
}

/**
 * A slot's picks as the player chooses among them, in their order: one the account has no one for
 * is shown and cannot be chosen; one it has with too few constellations is left out.
 */
export const choicesOf = (slot: PartySlot, owned: Owned): { pick: PartyPick; has: boolean }[] =>
  slot.picks.flatMap(pick => {
    const has = canStand(pick, owned)
    return has || !owned.wielders.has(wielderKey(pick.character)) ? [{ pick, has }] : []
  })

/**
 * Of an account's characters, by key, those that can be asked for: the ones that can stand
 * somewhere in a party the account has someone to lead.
 */
export function wantedChoices(
  presets: readonly PartyPreset[],
  owned: Owned,
  keys: readonly string[],
): string[] {
  const can = (pick: PartyPick) => canStand(pick, owned)
  const standing = new Set(
    presets
      .filter(({ slots }) => slots[0]?.picks.some(can))
      .flatMap(({ slots }) => slots.flatMap(({ picks }) => picks.filter(can)))
      .map(pick => wielderKey(pick.character)),
  )
  return keys.filter(key => standing.has(wielderKey(key)))
}

/** A recommended party as an account can fill it. */
export type ListedPreset = { preset: PartyPreset; seats: Seat[]; missing: number }

/**
 * The recommended parties an account has someone to lead, those it fills best first: the fewest
 * slots empty, then the picks earliest in their lists, then as the data has them. With `wanted`,
 * only those that character stands in.
 */
export function listedPresets(
  presets: readonly PartyPreset[],
  owned: Owned,
  wanted?: string,
): ListedPreset[] {
  const weight = ({ seats }: ListedPreset) => seats.reduce((sum, { rank = 0 }) => sum + rank, 0)
  const who = wanted === undefined ? undefined : wielderKey(wanted)
  return presets
    .map(preset => {
      const seats = seatsOf(preset, owned, {}, wanted)
      return { preset, seats, missing: seats.filter(({ pick }) => !pick).length }
    })
    .filter(
      ({ seats }) =>
        seats[0]?.pick &&
        seats.some(({ pick }) => pick && (who === undefined || wielderKey(pick.character) === who)),
    )
    .sort((a, b) => a.missing - b.missing || weight(a) - weight(b))
}
