// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { wielderKey } from "@/domain/builds"
import { buildsOf, type GearData, PARTY_SIZE, type Party } from "@/domain/gear"
import type { ShownParty } from "@/domain/gearParties"
import type { PartyPreset } from "@/domain/gearPartyPresets"
import type { Seat } from "@/domain/gearPartySeats"
import { characterData } from "@/domain/names"
import { lang, text } from "@/i18n"
import { useGearStore } from "@/stores/gearStore"
import { useGearViewStore } from "@/stores/gearViewStore"
import { pickedBy } from "./picking"

const t = text.gear.party

/** A member's loss is told from this much, in percent, on. */
export const TOLD = 0.5

/** What the parties' tab shows in place of a party: the recommended ones. */
export const RECOMMENDED = "recommended"

/** A party before it has its first member. */
export const DRAFT: ShownParty = {
  id: "new",
  name: "",
  members: [],
  main: "",
  builds: {},
  current: false,
}

/** A party's name: the player's, else its place in the game, else who leads it. */
export function partyName({ name, slot, main, members }: ShownParty) {
  if (name) return name
  if (slot !== undefined) return t.slotName(slot)
  return members.length > 0 ? t.nameOf(characterData(main).name) : t.create
}

/** A recommended party's name in the language shown, else who it is meant to be led by. */
export function presetName({ name, slots }: PartyPreset) {
  const own = Object.hasOwn(name, lang) ? name[lang] : undefined
  const lead = slots[0]?.picks[0]?.character
  return own ?? (lead === undefined ? "" : t.nameOf(characterData(lead).name))
}

/** Fewer have no one to share pieces with. */
export const LEAST_MEMBERS = 2

/**
 * Whether a party is the one saved of a recommended party as it is seated: made from it, with
 * the same members, each still in the slot it stands in.
 */
export function isMadeOf(
  { from, members }: Pick<ShownParty, "from" | "members">,
  preset: PartyPreset,
  seats: readonly Seat[],
) {
  if (from?.team !== preset.id) return false
  const seated = seats.flatMap(({ slot, pick }) =>
    pick ? [{ slot: slot.id, who: wielderKey(pick.character) }] : [],
  )
  const slotOf = (key: string) => (Object.hasOwn(from.slots, key) ? from.slots[key] : undefined)
  return (
    members.length === seated.length &&
    seated.every(({ slot, who }) =>
      members.some(key => wielderKey(key) === who && slotOf(key) === slot),
    )
  )
}

/**
 * Saves a recommended party as the player's own, with those seated in it, by the keys the account
 * has them by (`keys`; its Traveler may be of another element than the one picked): each geared by
 * the build its pick names, while the player's builds for it have that one, and remembered by its
 * slot.
 */
export function savePreset(
  gear: GearData,
  preset: PartyPreset,
  seats: readonly Seat[],
  keys: readonly string[],
) {
  const seated = seats.flatMap(({ slot, pick }) => {
    if (!pick) return []
    const key = keys.find(each => wielderKey(each) === wielderKey(pick.character))
    return [{ slot, build: pick.build, key: key ?? pick.character }]
  })
  if (seated.length < LEAST_MEMBERS) return
  const lead = seated.find(({ slot }) => slot === seats[0]?.slot)?.key
  const party: Party = {
    id: crypto.randomUUID(),
    name: Object.hasOwn(preset.name, lang) ? (preset.name[lang] ?? "") : "",
    members: seated.map(({ key }) => key),
    ...(lead !== undefined && { main: lead }),
    builds: Object.fromEntries(
      seated.flatMap(({ key, build }) =>
        build !== undefined && buildsOf(gear, key).some(({ id }) => id === build)
          ? [[key, build]]
          : [],
      ),
    ),
    from: {
      team: preset.id,
      slots: Object.fromEntries(seated.map(({ slot, key }) => [key, slot.id])),
    },
  }
  useGearStore.getState().change(data => ({ ...data, parties: [...data.parties, party] }))
  // Nothing is saved for a snapshot without a UID.
  if (useGearStore.getState().data.parties.includes(party)) {
    useGearViewStore.getState().setParty(party.id)
  }
}

/**
 * Changes a party; one that is not the player's yet, of the game's or new, is saved as one. One of
 * the game's keeps the name it is shown by. Saved members the snapshot shown does not have stay,
 * as long as there is room: parties are the account's, not the snapshot's. One made from a
 * recommended party stays so for the members still in their slots.
 */
export function changeParty(shown: ShownParty, change: Partial<Omit<Party, "id">>) {
  const shownName = shown.slot === undefined ? shown.name : partyName(shown)
  const { name, members, builds, from } = { ...shown, name: shownName, ...change }
  if (members.length === 0) return
  const { data, change: save } = useGearStore.getState()
  const before = data.parties.find(({ id }) => id === shown.id)
  const isSaved = before !== undefined
  // Only one the player chose is kept: the party's best changes with its members.
  const chosen = change.main ?? (before?.main === undefined ? undefined : shown.main)
  const listed = new Set(shown.members.map(wielderKey))
  const unseen = (before?.members ?? []).filter(key => !listed.has(wielderKey(key)))
  const all = [...members, ...unseen].slice(0, PARTY_SIZE)
  const main = !change.main && unseen.includes(before?.main ?? "") ? before?.main : chosen
  const theirs = Object.entries(before?.builds ?? {}).filter(([key]) => unseen.includes(key))
  const theirSlots = Object.entries(before?.from?.slots ?? {}).filter(([key]) =>
    unseen.includes(key),
  )
  const slots = Object.fromEntries(
    [...theirSlots, ...Object.entries(from?.slots ?? {})].filter(([key]) => all.includes(key)),
  )
  const party: Party = {
    id: isSaved ? shown.id : crypto.randomUUID(),
    name,
    members: all,
    ...(main !== undefined && all.includes(main) && { main }),
    builds: Object.fromEntries(
      [...theirs, ...Object.entries(builds)].filter(([key]) => all.includes(key)),
    ),
    ...(from && Object.keys(slots).length > 0 && { from: { team: from.team, slots } }),
  }
  save(({ parties, ...rest }) => ({
    ...rest,
    parties: isSaved
      ? parties.map(each => (each.id === party.id ? party : each))
      : [...parties, party],
  }))
  // Nothing is saved for a snapshot without a UID.
  const { parties } = useGearStore.getState().data
  if (parties.includes(party)) useGearViewStore.getState().setParty(party.id)
}

/** Gears a member by a build's id, CURRENT or ANY in this party only. */
export function pickInParty(gear: GearData, party: ShownParty, key: string, by: string) {
  const { [key]: _, ...rest } = party.builds
  // What it is geared by elsewhere needs no choice kept.
  changeParty(party, { builds: by === pickedBy(gear, key) ? rest : { ...rest, [key]: by } })
}

/** Deletes a saved party. */
export function deleteParty({ id }: ShownParty) {
  useGearStore
    .getState()
    .change(data => ({ ...data, parties: data.parties.filter(each => each.id !== id) }))
  useGearViewStore.getState().setParty(null)
}
