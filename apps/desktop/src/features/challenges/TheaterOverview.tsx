// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Info, Star } from "lucide-react"
import { ActStars } from "@/components/ActStars"
import { CardHeader } from "@/components/CardHeader"
import { ElementIcon } from "@/components/ElementIcon"
import { Panel } from "@/components/Panel"
import { allStars, theaterActs, theaterArcana } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import { theaterCast, theaterLevelName } from "@/domain/overviewData"
import { type ListedTheater, theaterOverall, theaterPlayed } from "@/domain/theaterBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { Chart, ChartBar, isRunning, monthOf, Section, Tile } from "./period"
import { levelOf, seasonLine, stellaShare } from "./theater"

const t = text.challengePage.theater
/** Up to this many bars each have their month below; past it, every third from the newest. */
const ALL_LABELLED = 8

type Props = {
  /** The newest first. */
  seasons: readonly ListedTheater[]
  onPick: (id: number) => void
  zone: Zone
}

/** The seasons as a whole: how many Stellas each won, and where the seasons are from. */
export function TheaterOverview({ seasons, onPick, zone }: Props) {
  const now = useNow()
  const overall = theaterOverall(seasons)
  const first = seasons.at(-1)
  const last = seasons[0]
  return (
    <Panel aria-label={text.challengePage.overview} className="@container/detail min-w-0 gap-4">
      <CardHeader title={text.challengePage.overview}>
        {first && last && (
          <span className="tabular text-[12px] text-muted">
            {text.challenges.period(monthOf(first, zone), monthOf(last, zone))}
          </span>
        )}
      </CardHeader>
      <dl className="-mt-2 grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-4">
        <Tile label={t.tiles.recorded}>{text.challengePage.periodCount(overall.recorded)}</Tile>
        <Tile label={t.tiles.full} gold bar={overall.full / Math.max(1, overall.counted)}>
          {text.challengePage.periodCount(overall.full)}
        </Tile>
        <Tile label={t.tiles.level}>
          {(overall.level > 0 && theaterLevelName(overall.level)) || text.number.missing}
        </Tile>
        <Tile label={t.tiles.stars}>
          {overall.counted > 0 ? overall.stars : text.number.missing}
        </Tile>
      </dl>
      <Section title={t.chart} hint={t.chartHint}>
        <Chart>
          {seasons.toReversed().map((season, i) => {
            const { stars, maxStars } = season.record
            const month = monthOf(season, zone)
            const fromNewest = seasons.length - 1 - i
            return (
              // Gold at every Stella, hatched while the season may still be played.
              <ChartBar
                key={season.id}
                share={stellaShare(season)}
                value={stars ?? text.number.missing}
                gold={allStars(stars, maxStars)}
                hatched={season.current}
                label={
                  isRunning(season, now)
                    ? text.challengePage.current
                    : seasons.length <= ALL_LABELLED || fromNewest % 3 === 0
                      ? month
                      : undefined
                }
                name={[month, seasonLine(season)].join(" · ")}
                onPick={() => onPick(season.id)}
              />
            )
          })}
        </Chart>
      </Section>
      <Section title={t.seasons}>
        <ul className="flex flex-col">
          {seasons.map(season => (
            <SeasonRow
              key={season.id}
              season={season}
              running={isRunning(season, now)}
              onPick={() => onPick(season.id)}
              zone={zone}
            />
          ))}
        </ul>
      </Section>
      <p className="flex gap-2 text-[12px] text-muted leading-[1.6]">
        <Info aria-hidden className="mt-[3px] size-3.5 flex-none" />
        {seasons.some(({ record }) => record.cast) ? t.noteReviewed : t.note}
      </p>
    </Panel>
  )
}

type RowProps = { season: ListedTheater; running: boolean; onPick: () => void; zone: Zone }

/**
 * A season in a line: its month, elements and difficulty, each act's Stella and how many were won.
 * Pressing it shows the season. Tab skips it: the column of seasons has a row for the same.
 */
function SeasonRow({ season, running, onPick, zone }: RowProps) {
  const { record } = season
  const played = theaterPlayed(record)
  const acts = played ? theaterActs(record) : undefined
  const full = allStars(record.stars, record.maxStars)
  return (
    <li className="border-(--separator) border-t first:border-t-0">
      <button
        type="button"
        tabIndex={-1}
        onClick={onPick}
        className="grid min-h-10 w-full cursor-pointer grid-cols-[64px_64px_minmax(0,1fr)_auto] items-center gap-3 rounded-[8px] px-2 text-left text-[13px] outline-none transition-colors duration-200 ease-[ease] hover:bg-surface-secondary motion-reduce:transition-none @[640px]/detail:grid-cols-[64px_72px_64px_minmax(0,1fr)_auto]"
      >
        <span className={cn("tabular", !running && "text-muted")}>
          {running ? text.challengePage.current : monthOf(season, zone)}
        </span>
        <span className="flex gap-1 @max-[640px]/detail:hidden">
          {theaterCast(season.id)?.elements.map(element => (
            <ElementIcon key={element} element={element} className="size-[18px] text-[10px]" />
          ))}
        </span>
        <span className="truncate font-semibold">{levelOf(season)}</span>
        {acts ? (
          <ActStars acts={acts} arcana={theaterArcana(record)} className="size-3.5" />
        ) : (
          // A run whose Stellas the snapshot does not tell still has the acts it passed.
          <span className="text-[12px] text-muted">
            {played ? text.challenges.theaterAct(record.acts) : t.notPlayed}
          </span>
        )}
        <span className="tabular flex items-center justify-end gap-1 font-semibold">
          <Star
            aria-hidden
            className={cn("size-3 fill-current", full ? "text-(--gold-fg)" : "text-muted")}
          />
          <span className={cn(full && "text-(--gold-fg)")}>
            {record.stars ?? text.number.missing}
          </span>
          {record.stars !== undefined && record.maxStars !== undefined && (
            <span className="font-normal text-[12px] text-muted">/ {record.maxStars}</span>
          )}
        </span>
      </button>
    </li>
  )
}
