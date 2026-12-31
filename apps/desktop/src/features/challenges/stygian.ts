// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** What the Stygian Onslaught's column, overview and details say of a season alike. */

import { fightTime, stygianDone } from "@/domain/challenges"
import { type ListedSeason, seasonBest } from "@/domain/stygianBook"
import { text } from "@/i18n"

/** A season's dates as the shared helpers take them. */
export function spanOf({ season, current }: ListedSeason) {
  return { start: season?.begin, end: season?.end, current }
}

/** What a season is called: its name, where the table has it. */
export function seasonName({ season }: ListedSeason) {
  return season?.name ?? text.challengePage.unknownSeason
}

/** Whether the season is done as the overview's card counts it: its bars are then gold. */
export function seasonDone({ records }: ListedSeason) {
  return records.some(stygianDone)
}

/** A total time as "2:31", short enough to stand under a bar. */
function clock(seconds: number) {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/**
 * A season's better record in a few characters: its total time, or how many fights were won where
 * one was lost. `write` puts the time into words where there is room for them.
 */
export function bestMark(season: ListedSeason, write: (seconds: number) => string = clock) {
  const best = seasonBest(season)
  if (best?.totalTime === undefined) return text.number.missing
  return best.cleared ? write(best.totalTime) : `${best.done}/${best.total}`
}

/** "Fearless · All 3 cleared · 2m 31s": a season's better record in a line. */
export function bestLine(season: ListedSeason) {
  const best = seasonBest(season)
  if (!best) return ""
  return [
    text.challenges.stygianDifficulty(best.record.difficulty),
    text.challenges.stygianNote(best.done, best.total),
    best.totalTime !== undefined && fightTime(best.totalTime),
  ]
    .filter(Boolean)
    .join(" · ")
}
