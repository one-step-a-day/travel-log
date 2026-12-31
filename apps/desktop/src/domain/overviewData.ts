// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * Game data the overview needs beyond names, from the table `cargo xtask
 * gen-data` fetches: profile pictures and frames, name cards, season times and
 * line-ups, Abyss blessings, exploration totals, Realm Currency rates and the
 * hand-written city and offering names. Times are unix seconds there, on
 * China's clock, and milliseconds here, moved to the server's clock where a
 * `zone` is given.
 */

import { overview as data } from "@/domain/gameData"
import { CHINA, onServer, serverDate, type Zone } from "@/domain/gameTime"
import { text } from "@/i18n"
import { type Element, isElement } from "./elements"

export type AbyssBlessing = { name: string; text: string }

type Table = {
  profilePictures: Record<string, string>
  profileFrames: Record<string, string>
  nameCards: Record<string, string>
  friendshipCards: Record<string, number>
  theater: Record<string, number>
  theaterCasts: Record<string, { elements: string[]; guests: string[]; openers: string[] }>
  stygian: Record<string, { begin: number; end: number; name: string; enemies: StygianEnemy[] }>
  abyss: Record<string, number>
  abyssBlessings: Record<string, AbyssBlessing>
  areas: Record<string, { total: number; city: number; name: string }>
  cities: Record<string, { name: string; offerings: number[]; card: string }>
  offerings: Record<string, string>
  theaterLevels: Record<string, string>
  realmRates: { comfort: number; perHour: number }[]
}

const table: Table = data

const toMs = (seconds: number | undefined) => (seconds === undefined ? undefined : seconds * 1000)

export function profilePictureIcon(id: number) {
  return table.profilePictures[String(id)]
}

/** The ring around the profile picture; none for the default frame, which no icon host has. */
export function profileFrameIcon(id: number) {
  return table.profileFrames[String(id)]
}

/** A name card's wide art. */
export function nameCardPicture(id: number) {
  return table.nameCards[String(id)]
}

/**
 * The wide art of the name card a character gives at Friendship Lv. 10. The Traveler and the
 * Manekins give none.
 */
export function friendshipCardPicture(key: string) {
  const id = table.friendshipCards[key]
  return id === undefined ? undefined : nameCardPicture(id)
}

export function theaterEnd(season: number, zone: Zone) {
  const end = toMs(table.theater[String(season)])
  return end === undefined ? undefined : onServer(end, zone)
}

/**
 * The Imaginarium Theater season running at `at`, while the table has it and the one before it:
 * seasons follow one another, so it began when that one ended.
 */
export function theaterSeasonAt(at: number, zone: Zone) {
  for (const id of Object.keys(table.theater)) {
    const season = Number(id)
    const start = theaterEnd(season - 1, zone)
    const end = theaterEnd(season, zone)
    if (start !== undefined && end !== undefined && start <= at && at < end) {
      return { season, start, end }
    }
  }
  return undefined
}

/** Character keys: the guests are the four special guest stars, the openers the opening cast. */
export type TheaterCast = { elements: Element[]; guests: string[]; openers: string[] }

export function theaterCast(season: number): TheaterCast | undefined {
  const cast = table.theaterCasts[String(season)]
  return cast && { ...cast, elements: cast.elements.filter(isElement) }
}

/** The blessing of the Abyss period that opened at `start`, the export's `tasks.abyss.start`. */
export function abyssBlessing(start: number, zone: Zone): AbyssBlessing | undefined {
  const season = abyssSeasonOf(start, zone)
  return season === undefined ? undefined : table.abyssBlessings[String(season)]
}

export type StygianEnemy = { name: string; icon: string }

/** Runs from `begin` to `end`; the season after it opens at `next`. */
export type StygianSeason = {
  season: number
  name: string
  begin: number
  end: number
  next: number
  /** One a fight. */
  enemies: StygianEnemy[]
}

/** From a Stygian Onslaught season's end to the next one's opening: 8 days and 6 hours. */
const STYGIAN_BREAK = (8 * 24 + 6) * 3_600_000

/**
 * Stygian Onslaught seasons, in order, on China's clock. The table ends a
 * season the second before the next one opens, so the real end is counted back
 * from there.
 */
export const STYGIAN_SEASONS: StygianSeason[] = Object.entries(table.stygian).map(
  ([season, { begin, end, name, enemies }]) => {
    const next = (end + 1) * 1000
    return {
      season: Number(season),
      name,
      begin: begin * 1000,
      end: next - STYGIAN_BREAK - 1000,
      next,
      enemies,
    }
  },
)

const seasonsOn = new Map<Zone, StygianSeason[]>([[CHINA, STYGIAN_SEASONS]])

/** The Stygian Onslaught seasons on the server `zone`'s clock. */
export function stygianSeasons(zone: Zone) {
  let seasons = seasonsOn.get(zone)
  if (!seasons) {
    seasons = STYGIAN_SEASONS.map(s => ({
      ...s,
      begin: onServer(s.begin, zone),
      end: onServer(s.end, zone),
      next: onServer(s.next, zone),
    }))
    seasonsOn.set(zone, seasons)
  }
  return seasons
}

/** When a Spiral Abyss period opened. */
export function abyssStart(season: number, zone: Zone) {
  const start = toMs(table.abyss[String(season)])
  return start === undefined ? undefined : onServer(start, zone)
}

/**
 * The season of the Spiral Abyss period that opened at `start`. Past the table's last period one
 * opens every month, so the seasons are counted on from it.
 */
export function abyssSeasonOf(start: number, zone: Zone) {
  const seasons = Object.keys(table.abyss).map(Number)
  const known = seasons.find(season => abyssStart(season, zone) === start)
  if (known !== undefined) return known
  const last = Math.max(...seasons)
  const lastStart = abyssStart(last, zone)
  if (lastStart === undefined || start < lastStart) return undefined
  const from = serverDate(lastStart, zone)
  const to = serverDate(start, zone)
  return last + (to.year - from.year) * 12 + to.month - from.month
}

const ABYSS_STARTS = Object.values(table.abyss)
  .map(start => start * 1000)
  .sort((a, b) => a - b)

/** The Spiral Abyss period running at `at`, while the table has the one after it to end it. */
export function abyssPeriodAt(at: number, zone: Zone) {
  const starts = ABYSS_STARTS.map(start => onServer(start, zone))
  const i = starts.findLastIndex(start => start <= at)
  const start = starts[i]
  const end = starts[i + 1]
  return start === undefined || end === undefined ? undefined : { start, end }
}

/** The Realm Currency an hour at `comfort` Adeptal Energy: that of the highest level it reaches. */
export function realmRate(comfort: number) {
  return table.realmRates.findLast(level => comfort >= level.comfort)?.perHour
}

export function theaterLevelName(level: number) {
  return table.theaterLevels[String(level)]
}

export type City = {
  id: number
  name: string
  /** The wide art of the name card that stands for the city. */
  card: string
  offerings: { id: number; name: string }[]
}

/** The cities with a Statue of The Seven, in game order. */
export const CITIES: City[] = Object.entries(table.cities)
  .map(([id, city]) => ({
    id: Number(id),
    name: city.name,
    card: city.card,
    offerings: city.offerings.map(offering => ({
      id: offering,
      name: table.offerings[String(offering)] ?? text.names.unknown(String(offering)),
    })),
  }))
  .sort((a, b) => a.id - b.id)

/**
 * A city's exploration as a fraction: the points of its areas, each capped
 * at the area's total, over the sum of those totals. Most areas report more
 * points than their total, so the cap and the weighting are estimates. Null
 * when none of the city's areas has points.
 */
export function cityExploration(city: number, explore: ReadonlyMap<number, number>) {
  let done = 0
  let total = 0
  let seen = false
  for (const [id, area] of Object.entries(table.areas)) {
    if (area.city !== city) continue
    const points = explore.get(Number(id))
    if (points !== undefined) seen = true
    done += Math.min(points ?? 0, area.total)
    total += area.total
  }
  return seen && total > 0 ? done / total : null
}

/** An area of a city and its explored share from 0 to 1, by the same cap as the city's. */
export type CityArea = { id: number; name: string; fraction: number }

/** A city's areas in the game's order; one without points in `explore` counts as unexplored. */
export function cityAreas(city: number, explore: ReadonlyMap<number, number>): CityArea[] {
  return Object.entries(table.areas)
    .filter(([, area]) => area.city === city && area.total > 0)
    .map(([id, area]) => ({
      id: Number(id),
      name: area.name,
      fraction: Math.min(explore.get(Number(id)) ?? 0, area.total) / area.total,
    }))
    .sort((a, b) => a.id - b.id)
}
