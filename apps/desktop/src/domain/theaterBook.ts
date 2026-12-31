// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The Imaginarium Theater's seasons. A login tells the running season only; the game's Past
 * Performances screen, once opened, the best run of each season with its cast. A season the
 * screen did not tell is known as far as a snapshot taken in it does: one whose export is still
 * kept, or what was kept of one whose export is gone.
 */

import { type Theater, theaterOf } from "@/domain/account"
import { allStars } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import { theaterEnd } from "@/domain/overviewData"

/** What one snapshot says of the season running when it was taken. */
export type TheaterSight = { takenAt: number; theater: Theater }

export type ListedTheater = {
  /** The season. */
  id: number
  /** Missing for a season the table lacks. */
  start?: number
  end?: number
  record: Theater
  /** When the snapshot the record is from was taken; missing for a run the game's screen told. */
  seenAt?: number
  /** The season the shown snapshot was taken in, whose record may not be the last word. */
  current: boolean
}

/** Whether a run of the season shows in the record: the overview's card asks the same. */
export function theaterPlayed({ acts }: Theater) {
  return acts > 0
}

/**
 * What the account's exports say (`rows`, each an export's unparsed theater state) and, after
 * them, what the shown snapshot does: no kept export may have that yet.
 */
export function theaterSights(
  rows: readonly { takenAt: number; theater: unknown }[],
  shown?: { takenAt: number; theater: Theater | undefined },
): TheaterSight[] {
  const sights = rows.flatMap(({ takenAt, theater: raw }) => {
    const theater = theaterOf(raw)
    return theater ? [{ takenAt, theater }] : []
  })
  if (shown?.theater) sights.push({ takenAt: shown.takenAt, theater: shown.theater })
  return sights
}

/**
 * Whether the run `a` stands before `b` as the game keeps a season's best: by the acts passed,
 * then the difficulty, then the Stellas. Alike, it does.
 */
function standsBefore(a: Theater, b: Theater) {
  const marks = (run: Theater) => [run.acts, run.level ?? 0, run.stars ?? -1]
  const others = marks(b)
  for (const [i, mark] of marks(a).entries()) {
    const other = others[i] ?? 0
    if (mark !== other) return mark > other
  }
  return true
}

/**
 * Each season in the last snapshot that has it, up to the one taken at `takenAt`, and each the
 * game's screen told that snapshot (`past`); the newest season first. A run started over shows
 * nothing until it ends, so a snapshot without a run does not take the place of one with. The
 * screen's run of a season stands unless a snapshot saw a better one: the screen may have been
 * opened before it.
 */
export function listedTheater(
  sights: readonly TheaterSight[],
  takenAt: number,
  zone: Zone,
  past: readonly Theater[] = [],
): ListedTheater[] {
  const last = new Map<number, TheaterSight>()
  let newest: TheaterSight | undefined
  for (const sight of sights.toSorted((a, b) => a.takenAt - b.takenAt)) {
    if (sight.takenAt > takenAt) break
    newest = sight
    const held = last.get(sight.theater.season)
    if (!held || theaterPlayed(sight.theater) || !theaterPlayed(held.theater)) {
      last.set(sight.theater.season, sight)
    }
  }
  const told = new Map(past.map(run => [run.season, run]))
  return [...new Set([...last.keys(), ...told.keys()])]
    .flatMap((id): ListedTheater[] => {
      const sight = last.get(id)
      const run = told.get(id)
      const record = run && (!sight || standsBefore(run, sight.theater)) ? run : sight?.theater
      if (!record) return []
      const end = theaterEnd(id, zone)
      // Seasons follow one another, so one began when the one before it ended.
      const start = theaterEnd(id - 1, zone)
      // A shown snapshot without the theater's state may be of a later season than the newest.
      const newestSeen = id === newest?.theater.season && !(end !== undefined && takenAt >= end)
      const running = start !== undefined && end !== undefined && takenAt >= start && takenAt < end
      return [
        {
          id,
          start,
          end,
          record,
          seenAt: record === run ? undefined : sight?.takenAt,
          current: newestSeen || running,
        },
      ]
    })
    .toSorted((a, b) => b.id - a.id)
}

/**
 * The seasons as a whole: how many have a run whose Stellas are told (`counted`), how many of
 * those won every one, the Stellas of them all, and the hardest difficulty played.
 */
export function theaterOverall(listed: readonly ListedTheater[]) {
  const runs = listed.filter(({ record }) => theaterPlayed(record))
  const stars = runs.flatMap(({ record }) => record.stars ?? [])
  return {
    recorded: listed.length,
    counted: stars.length,
    full: runs.filter(({ record }) => allStars(record.stars, record.maxStars)).length,
    stars: stars.reduce((sum, n) => sum + n, 0),
    level: Math.max(0, ...runs.map(({ record }) => record.level ?? 0)),
  }
}
