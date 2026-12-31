// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The recommended parties and what one asks of its members. They are read so that newer data does
 * not break this version: what it does not know is left out, and the rest used.
 */

import bundledTeams from "@/generated/gear/teams.json"
import versions from "@/generated/gearVersions.json"
import { wielderKey } from "./builds"
import { builds as data } from "./gameBuilds"
import { currentPresets, type Presets } from "./gear"

/** One who can stand in a slot. */
export type PartyPick = {
  character: string
  /** The fewest constellations of the character it takes to stand there, from 1; none for any. */
  constellation?: number
  /** The default build it is geared by there; none for however the player gears it. */
  build?: string
  /**
   * Its least Energy Recharge there, 0 for none, and where constellations change that, at least
   * one, the fewest first. With either, the build's own are not looked at.
   */
  erFloor?: number
  erFloorAt?: { constellation: number; erFloor?: number }[]
}
/** A place of a party: its picks in order of preference, the first the one it is meant for. */
export type PartySlot = { id: string; picks: PartyPick[] }
export type PartyPreset = {
  id: string
  /** By language; one without a name in a language is named by who leads it. */
  name: Record<string, string>
  /** Two to four, the main damage dealer's first. */
  slots: PartySlot[]
}
/** The recommended parties as they came, in order of preference. */
export type PartySource = {
  /** The hash of their content. */
  version: string
  updatedAt: string
  teams: readonly unknown[]
}

/** Those this version came with. */
export const BUNDLED_PARTY_PRESETS: PartySource = {
  ...versions.teams,
  teams: bundledTeams,
}
let source = BUNDLED_PARTY_PRESETS
let read: { source: PartySource; presets: string; teams: PartyPreset[] } | undefined

/**
 * The recommended parties to go by: those from the server, unless the ones that came with this
 * version are newer, as after an update while offline.
 */
export function partySourceFrom(index: PartySource): PartySource {
  const { version, updatedAt, teams } = index
  if (version === BUNDLED_PARTY_PRESETS.version || teams.length === 0) return BUNDLED_PARTY_PRESETS
  const isNewer = Date.parse(updatedAt) > Date.parse(BUNDLED_PARTY_PRESETS.updatedAt)
  return isNewer ? index : BUNDLED_PARTY_PRESETS
}

/** Goes by other recommended parties. */
export function setPartySource(next: PartySource) {
  source = next
}

/**
 * The recommended parties that can be used, with the picks whose builds the default builds gone by
 * have. Where none of the server's can be, those this version came with.
 */
export function partyPresets(): readonly PartyPreset[] {
  const presets = currentPresets()
  if (read?.source !== source || read.presets !== presets.version) {
    const own = presetsOf(source.teams, presets)
    const teams = own.length > 0 ? own : presetsOf(BUNDLED_PARTY_PRESETS.teams, presets)
    read = { source, presets: presets.version, teams }
  }
  return read.teams
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isWhole = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
const HIGHEST_CONSTELLATION = 6

/** One pick, or none when it cannot be used as it was meant. */
function pickOf(item: unknown, presets: Presets): PartyPick[] {
  if (!isRecord(item)) return []
  const { character, constellation, build, erFloor, erFloorAt } = item
  if (typeof character !== "string" || !Object.hasOwn(data.characterStats, character)) return []
  // One that cannot be read is not taken for none: the pick would go to those it is not meant for.
  if (constellation !== undefined) {
    if (!isWhole(constellation) || constellation < 1 || constellation > HIGHEST_CONSTELLATION) {
      return []
    }
  }
  if (build !== undefined) {
    const builds = Object.hasOwn(presets.byCharacter, character)
      ? presets.byCharacter[character]
      : []
    if (typeof build !== "string" || !builds?.some(({ id }) => id === build)) return []
  }
  if (erFloor !== undefined && !isWhole(erFloor)) return []
  if (erFloorAt !== undefined && !Array.isArray(erFloorAt)) return []
  const steps: NonNullable<PartyPick["erFloorAt"]> = []
  for (const step of erFloorAt ?? []) {
    if (!isRecord(step) || !isWhole(step.constellation)) return []
    if (step.erFloor !== undefined && !isWhole(step.erFloor)) return []
    const { constellation } = step
    // pickFloor takes the last one reached: out of order, it would take the wrong one.
    const last = steps.at(-1)?.constellation ?? -1
    if (constellation > HIGHEST_CONSTELLATION || constellation <= last) return []
    steps.push({ constellation, ...(step.erFloor !== undefined && { erFloor: step.erFloor }) })
  }
  return [
    {
      character,
      ...(constellation !== undefined && { constellation }),
      ...(build !== undefined && { build }),
      ...(erFloor !== undefined && { erFloor }),
      // An empty list says nothing, as in the default builds.
      ...(steps.length > 0 && { erFloorAt: steps }),
    },
  ]
}

/** One party, or none: one that lost a slot is not the party that was meant. */
function presetOf(item: unknown, presets: Presets): PartyPreset[] {
  if (!isRecord(item) || typeof item.id !== "string" || item.id === "") return []
  if (!Array.isArray(item.slots) || item.slots.length < 2 || item.slots.length > 4) return []
  const slots: PartySlot[] = []
  for (const slot of item.slots) {
    if (!isRecord(slot) || typeof slot.id !== "string" || !Array.isArray(slot.picks)) return []
    if (slots.some(({ id }) => id === slot.id)) return []
    const picks = slot.picks
      .flatMap(pick => pickOf(pick, presets))
      .filter(
        ({ character }, at, all) =>
          all.findIndex(each => wielderKey(each.character) === wielderKey(character)) === at,
      )
    if (picks.length === 0) return []
    slots.push({ id: slot.id, picks })
  }
  const name = Object.fromEntries(
    Object.entries(isRecord(item.name) ? item.name : {}).filter(
      (named): named is [string, string] => typeof named[1] === "string" && named[1] !== "",
    ),
  )
  return [{ id: item.id, name, slots }]
}

function presetsOf(teams: readonly unknown[], presets: Presets): PartyPreset[] {
  const ids = new Set<string>()
  return teams
    .flatMap(item => presetOf(item, presets))
    .filter(({ id }) => {
      if (ids.has(id)) return false
      ids.add(id)
      return true
    })
}

/** What a slot can be for. */
export const SLOT_ROLES = [
  "main",
  "sub",
  "buff",
  "apply",
  "sustain",
  "flex",
  "battery",
  "driver",
] as const
export type SlotRole = (typeof SLOT_ROLES)[number]

/** What a slot is for: the first word of its id, while it is one this version knows. */
export function slotRole({ id }: Pick<PartySlot, "id">): SlotRole | undefined {
  const [word] = id.split("-")
  return SLOT_ROLES.find(role => role === word)
}

/** The recommended party with an id, while it is there. */
export const partyPresetOf = (id: string) => partyPresets().find(each => each.id === id)

/**
 * The least Energy Recharge a pick asks for at a constellation, 0 for none; undefined where it
 * leaves that to the build.
 */
export function pickFloor(pick: PartyPick, constellation: number): number | undefined {
  if (pick.erFloor === undefined && !pick.erFloorAt?.length) return undefined
  const reached = pick.erFloorAt?.findLast(each => each.constellation <= constellation)
  return (reached ?? pick).erFloor ?? 0
}
