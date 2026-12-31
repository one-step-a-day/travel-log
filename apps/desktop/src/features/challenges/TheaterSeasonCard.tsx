// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Star } from "lucide-react"
import type { CSSProperties } from "react"
import { ActStars } from "@/components/ActStars"
import { CardHeader } from "@/components/CardHeader"
import { ElementIcon } from "@/components/ElementIcon"
import { Panel } from "@/components/Panel"
import { Tag } from "@/components/Tag"
import { allStars, theaterActs, theaterArcana } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import { theaterCast } from "@/domain/overviewData"
import { type ListedTheater, theaterPlayed } from "@/domain/theaterBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDate } from "@/lib/format"
import { useNow } from "@/lib/useNow"
import { datesOf, isRunning, Large, TINTED } from "./period"
import { ArcanaTeams, Cast } from "./TheaterCast"
import { castGroups, levelOf, seasonGroups } from "./theater"

const t = text.challengePage.theater

type Props = { season: ListedTheater; zone: Zone }

/**
 * One season: the difficulty, the acts passed and each act's Stella, the Arcana Challenges' teams,
 * then who played the run, where the game's Past Performances screen told it, else the season's
 * own cast. The game tells no act's team.
 */
export function TheaterSeasonCard({ season, zone }: Props) {
  const running = isRunning(season, useNow())
  // Without its end the table lacks the season, whenever the one before it ended.
  const dates = season.end === undefined ? text.challengePage.unknownSeason : datesOf(season, zone)
  const { cast, challenges } = season.record
  const own = theaterCast(season.id)
  const groups = cast ? castGroups(cast, own) : own ? seasonGroups(own) : []
  return (
    <Panel aria-label={dates} className="@container/detail min-w-0 gap-1">
      <CardHeader
        title={dates}
        lead={running && <Tag tone="accent">{text.challengePage.current}</Tag>}
      >
        <span className="tabular text-[12px] text-muted">
          {season.seenAt === undefined ? t.fromReview : t.seenAt(formatDate(season.seenAt))}
        </span>
      </CardHeader>
      {/* Fades in anew for each season. */}
      <div key={season.id} data-rise className="flex flex-col gap-4">
        <Result season={season} />
        {challenges && challenges.length > 0 && <ArcanaTeams challenges={challenges} />}
        {groups.map(group => (
          <Cast key={group.title} {...group} />
        ))}
      </div>
    </Panel>
  )
}

/**
 * The acts passed and the Stellas in large type with the difficulty, each act's Stella, and the
 * season's elements.
 */
function Result({ season }: { season: ListedTheater }) {
  const { record } = season
  const acts = theaterActs(record)
  const level = levelOf(season)
  const cast = theaterCast(season.id)
  const full = allStars(record.stars, record.maxStars)
  const played = theaterPlayed(record)
  return (
    <div
      style={{ "--hue": "var(--accent-hover)" } as CSSProperties}
      className={cn(
        TINTED,
        "flex flex-col gap-3 px-4 py-3.5 @[640px]/detail:flex-row @[640px]/detail:items-center @[640px]/detail:gap-6",
      )}
    >
      {played ? (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 @[640px]/detail:flex-none">
          {level && <Large label={t.level}>{level}</Large>}
          <Large label={t.acts}>
            {record.acts}
            {acts && <span className="font-normal text-[14px] text-muted">/ {acts.length}</span>}
          </Large>
          <Large label={t.stella} note={record.stars === undefined && text.snapshot.notRead}>
            <Star
              aria-hidden
              className={cn(
                "size-6 self-center fill-current",
                full ? "text-(--gold-fg)" : "text-muted",
              )}
            />
            <span className={cn(full && "text-(--gold-fg)")}>
              {record.stars ?? text.number.missing}
            </span>
            {record.stars !== undefined && record.maxStars !== undefined && (
              <span className="font-normal text-[14px] text-muted">/ {record.maxStars}</span>
            )}
          </Large>
        </div>
      ) : (
        <p className="flex-none text-[13px] text-muted">{t.notPlayed}</p>
      )}
      {((acts && played) || cast) && (
        <div className="flex min-w-0 flex-col gap-2.5 border-[color-mix(in_oklab,var(--hue)_24%,var(--separator))] @max-[640px]/detail:border-t @max-[640px]/detail:pt-3 @[640px]/detail:border-l @[640px]/detail:pl-6">
          {acts && played && (
            <ActStars acts={acts} arcana={theaterArcana(record)} className="size-5" />
          )}
          {cast && (
            <span className="flex items-center gap-2 text-[12px] text-muted">
              {text.challenges.elements}
              <ul aria-label={text.challenges.elements} className="flex gap-1.5">
                {cast.elements.map(element => (
                  <li key={element} className="flex">
                    <ElementIcon element={element} className="size-5 text-[11px]" />
                  </li>
                ))}
              </ul>
            </span>
          )}
        </div>
      )}
    </div>
  )
}
