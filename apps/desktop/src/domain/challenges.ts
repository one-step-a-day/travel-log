// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** Which period of each challenge is running, whether it is done, and what a record of it says. */

import type { StygianRecord, Theater } from "@/domain/account"
import type { GameEvent, Tasks } from "@/domain/accountTasks"
import { activity } from "@/domain/activities"
import type { Zone } from "@/domain/gameTime"
import { abyssPeriodAt, type StygianSeason, theaterSeasonAt } from "@/domain/overviewData"
import { text } from "@/i18n"

/** The Stygian Onslaught's difficulties, 1 to this. */
export const STYGIAN_DIFFICULTIES = 6
/** A Stygian Onslaught season is done with every fight won at this difficulty or harder. */
const STYGIAN_DONE = 5
/**
 * The game's medals, 1 to this: one a difficulty, and a second for the hardest, given for its
 * Perilous Objective.
 */
export const STYGIAN_MEDALS = STYGIAN_DIFFICULTIES + 1
/**
 * The Perilous Objective: a solo run at the hardest difficulty with every fight won within this
 * many seconds in all. The same for every season of `LeyLineLevelExcelConfigData`.
 */
export const STYGIAN_PERILOUS = 180
/** The Stygian Onslaught's event type in the game's data. */
const STYGIAN_EVENT = "LEY_LINE_CHALLENGE"

/**
 * Every star the period offers is won: the Abyss's 36, or the chosen theater difficulty's. Not so
 * where either number is not known.
 */
export function allStars(stars: number | undefined, maxStars: number | undefined) {
  return stars !== undefined && maxStars !== undefined && maxStars > 0 && stars >= maxStars
}

/**
 * The Spiral Abyss period running at `now`, and whether the snapshot's stars are of it; none
 * when neither the table nor the snapshot has it.
 */
export function currentAbyss(abyss: Tasks["abyss"], now: number, zone: Zone) {
  // The export ends a period a second before the table starts the next, so the table's period is
  // taken where it has one: the same period keeps one end. The table's times are moved to the
  // account's server, whose period starts with the export's.
  const period = abyssPeriodAt(now, zone) ?? (abyss && abyss.end > now ? abyss : undefined)
  return (
    period && {
      start: period.start,
      end: period.end,
      record: period.start === abyss?.start ? abyss : undefined,
    }
  )
}

/** The Imaginarium Theater season running at `now`, with the snapshot's record when it is of it. */
export function currentTheater(theater: Theater | undefined, now: number, zone: Zone) {
  const running = theaterSeasonAt(now, zone)
  return running && { ...running, record: theater?.season === running.season ? theater : undefined }
}

export type StygianPeriod = {
  /** The season running; missing between two, and past the table until a record tells it. */
  id?: number
  begin?: number
  end?: number
  /** When the next season opens; given only between two, when none is running. */
  opens?: number
  /** The season running, or the next one while none is, when the table has it. */
  season?: StygianSeason
  record?: StygianRecord
  cleared: boolean
}

/**
 * The Stygian Onslaught season running at `at`, with the best record of it
 * and whether any of its records is a full clear, or when the next one opens
 * if `at` is between two. Past the table's last season the running one is not
 * in the table: then its records are those of the latest season the table
 * lacks, it began when the last one's `next` says, and its end is unknown.
 *
 * While the snapshot's events list the game's own event as running, the
 * season is the one at the event's middle and it ends with the event.
 */
export function currentStygian(
  records: readonly StygianRecord[] | undefined,
  seasons: readonly StygianSeason[],
  at: number,
  events: readonly GameEvent[] = [],
): StygianPeriod {
  const event = events.find(
    e => e.start <= at && at < e.end && activity(e.id).type === STYGIAN_EVENT,
  )
  const within = event ? (event.start + event.end) / 2 : at
  let running: StygianSeason | undefined
  for (const season of seasons) {
    if (season.next > within && (!running || season.next < running.next)) running = season
  }
  if (!event && running && running.end <= at) {
    const opens = running.next
    return { opens, season: seasons.find(season => season.begin === opens), cleared: false }
  }
  const known = new Set(seasons.map(s => s.season))
  const id =
    running?.season ??
    Math.max(...(records ?? []).map(r => r.season).filter(season => !known.has(season)))
  const played = (records ?? []).filter(r => r.season === id)
  return {
    id: Number.isFinite(id) ? id : undefined,
    begin: running?.begin ?? event?.start ?? seasons.at(-1)?.next,
    end: event?.end ?? running?.end,
    season: running,
    record: rankedStygian(played)[0],
    cleared: played.some(stygianDone),
  }
}

/** A season's records, solo and co-op, the best first. */
export function rankedStygian(records: readonly StygianRecord[]) {
  return records.toSorted(byBest)
}

/**
 * The better record first: one with every fight won, then the harder, the one with the higher
 * medal, the one with more fights won, the faster and the newer.
 */
function byBest(a: StygianRecord, b: StygianRecord) {
  const rank = (record: StygianRecord) => {
    const won = record.fights.filter(fight => fight.done)
    const time = won.reduce((sum, fight) => sum + fight.time, 0)
    return [
      Number(allWon(record)),
      record.difficulty,
      stygianMedal(record) ?? 0,
      won.length,
      -time,
      record.at,
    ]
  }
  const other = rank(a)
  return (
    rank(b)
      .map((value, i) => value - (other[i] ?? 0))
      .find(gap => gap !== 0) ?? 0
  )
}

/** Every fight of the record is won. */
export function allWon(record: StygianRecord) {
  return record.fights.length > 0 && record.fights.every(fight => fight.done)
}

/** Every fight won at `STYGIAN_DONE` or harder. */
export function stygianDone(record: StygianRecord) {
  return record.difficulty >= STYGIAN_DONE && allWon(record)
}

/**
 * The medal the game gives a record, 1 to `STYGIAN_MEDALS`: its difficulty's, or the last one for
 * the Perilous Objective. None unless every fight is won, or at a difficulty the game added since.
 */
export function stygianMedal(record: StygianRecord): number | undefined {
  if (!allWon(record) || record.difficulty < 1 || record.difficulty > STYGIAN_DIFFICULTIES) {
    return undefined
  }
  const time = record.fights.reduce((sum, fight) => sum + fight.time, 0)
  const perilous =
    record.difficulty === STYGIAN_DIFFICULTIES && !record.coop && time <= STYGIAN_PERILOUS
  return perilous ? STYGIAN_MEDALS : record.difficulty
}

/** No difficulty has more acts. Lunar Mode's two Arcana Challenges add to maxStars only. */
const MAX_ACTS = 10

export type ActState = "starred" | "passed" | "ahead"

/**
 * Each act of the chosen difficulty: won a star, passed without one, or not
 * reached. The export has no act count, so it is maxStars less Lunar Mode's
 * Arcana Challenges. None when Capture could not tell the starred acts.
 */
export function theaterActs(record: Theater): ActState[] | undefined {
  const { starredActs: starred, maxStars } = record
  if (!starred || !maxStars) return undefined
  return Array.from({ length: Math.min(maxStars, MAX_ACTS) }, (_, i) =>
    starred.includes(i + 1) ? "starred" : i < record.acts ? "passed" : "ahead",
  )
}

/**
 * Lunar Mode's Arcana Challenges, each worth a star: whether it was won. In their own order
 * where the record tells each challenge; else the export only counts them, as the stars beyond
 * the starred acts, so the won ones come first whichever they were. None for a difficulty
 * without them, or when Capture could not tell the starred acts.
 */
export function theaterArcana(record: Theater): boolean[] {
  const { starredActs: starred, stars, maxStars, challenges } = record
  if (!starred || stars === undefined || maxStars === undefined) return []
  const won = stars - starred.length
  return Array.from({ length: Math.max(0, maxStars - MAX_ACTS) }, (_, i) =>
    challenges?.length ? challenges[i]?.won === true : i < won,
  )
}

/** A fight time in seconds: seconds under a minute, else minutes and seconds. */
export function fightTime(seconds: number) {
  const s = Math.round(seconds)
  return s < 60
    ? text.challenges.seconds(s)
    : text.challenges.minutesSeconds(Math.floor(s / 60), s % 60)
}

/** How many fights were won, of how many, and the won fights' times added up. */
export function stygianSummary(record: StygianRecord) {
  const won = record.fights.filter(fight => fight.done)
  return {
    done: won.length,
    total: record.fights.length,
    totalTime: won.length > 0 ? won.reduce((sum, fight) => sum + fight.time, 0) : undefined,
  }
}
