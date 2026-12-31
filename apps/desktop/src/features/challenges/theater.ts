// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** What the Imaginarium Theater's column, overview and details say of a season alike. */

import type { RunCast } from "@/domain/account"
import { theaterLevelName } from "@/domain/overviewData"
import { type ListedTheater, theaterPlayed } from "@/domain/theaterBook"
import { text } from "@/i18n"

export type Member = {
  key: string
  /** What sets the character apart: a friend's Supporting Cast character, or a trial one. */
  mark?: "supporting" | "trial"
  /** One of the season's Special Guest Stars: ringed in gold. */
  guest?: boolean
}

/** Some of a season's cast under a title, with a note at the title's right. */
export type CastGroup = { title: string; hint?: string; members: readonly Member[] }

/** The season's own cast, as its table has it: the Special Guest Stars, then the Opening Characters. */
export function seasonGroups(season: {
  openers: readonly string[]
  guests: readonly string[]
}): CastGroup[] {
  const t = text.challengePage.theater
  return [
    { title: t.guests, members: season.guests.map(key => ({ key, guest: true })) },
    { title: t.openers, members: season.openers.map(key => ({ key })) },
  ]
}

/**
 * A run's cast in the game's two groups: the season's Opening Characters in the season's order,
 * and the Alternate Cast, the friend's character first and the Special Guest Stars after it.
 * Without the season's own cast (`season`) which is which is not known, and all are one group.
 */
export function castGroups(
  { own, trial, supporting }: RunCast,
  season?: { openers: readonly string[]; guests: readonly string[] },
): CastGroup[] {
  const t = text.challengePage.theater
  const members: Member[] = [
    ...supporting.map(key => ({ key, mark: "supporting" as const })),
    ...own.map(key => ({ key, guest: season?.guests.includes(key) })),
    ...trial.map(key => ({ key, mark: "trial" as const })),
  ]
  if (!season) return [{ title: t.cast, members }]
  const of = new Map(members.map(member => [member.key, member]))
  const rank = ({ mark, guest }: Member) => (mark === "supporting" ? 0 : guest ? 1 : 2)
  const alternates = members
    .filter(({ key }) => !season.openers.includes(key))
    .toSorted((a, b) => rank(a) - rank(b))
  return [
    { title: t.openers, members: season.openers.flatMap(key => of.get(key) ?? []) },
    {
      title: t.alternates,
      hint: alternates.some(({ guest }) => guest) ? t.guestRing : undefined,
      members: alternates,
    },
  ].filter(group => group.members.length > 0)
}

/** A season's difficulty by name, where the snapshot and the table tell it. */
export function levelOf({ record }: ListedTheater) {
  return record.level === undefined ? undefined : theaterLevelName(record.level)
}

/** How much of a bar a season's Stellas fill, where the snapshot tells them. */
export function stellaShare({ record: { stars, maxStars } }: ListedTheater) {
  return stars === undefined || !maxStars ? undefined : stars / maxStars
}

/** "Visionary · Act 8 · 7 / 8 stars": a season's record in a line, with the Stellas it tells. */
export function seasonLine(season: ListedTheater) {
  if (!theaterPlayed(season.record)) return text.challengePage.theater.notPlayed
  const { acts, stars, maxStars } = season.record
  return [
    levelOf(season),
    text.challenges.theaterAct(acts),
    stars !== undefined && maxStars !== undefined && text.challenges.stars(stars, maxStars),
  ]
    .filter(Boolean)
    .join(" · ")
}
