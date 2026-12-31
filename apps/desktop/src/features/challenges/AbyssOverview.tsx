// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"
import { ABYSS_STARS, type ListedPeriod } from "@/domain/abyssBook"
import { heldRecords, pickTotals, type Recorded, starSummary } from "@/domain/abyssStats"
import type { Zone } from "@/domain/gameTime"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { AbyssLineups } from "./AbyssRoster"
import { Chart, ChartBar, isRunning, monthOf, Section, Tile } from "./period"
import { Ranking } from "./Ranking"
import { Records } from "./Records"

const t = text.challengePage
/** Every how many bars, counted back from the newest, one has its month below. */
const LABEL_EVERY = 6

type Props = {
  /** The newest first. */
  periods: readonly ListedPeriod[]
  /** Those the record book has, the oldest first. */
  book: readonly Recorded[]
  onPick: (id: number) => void
  zone: Zone
}

/**
 * The record book as a whole: how the stars went, who was fielded most, the highest of each
 * figure and how the line-up changed from period to period.
 */
export function AbyssOverview({ periods, book, onPick, zone }: Props) {
  const now = useNow()
  const summary = starSummary(book)
  const totals = pickTotals(book)
  const held = heldRecords(book)
  const first = book[0]
  const last = book.at(-1)
  return (
    <Panel aria-label={t.overview} className="@container/detail min-w-0 gap-4">
      <CardHeader title={t.overview}>
        {first && last && (
          <span className="tabular text-[12px] text-muted">
            {text.challenges.period(monthOf(first, zone), monthOf(last, zone))}
          </span>
        )}
      </CardHeader>
      <dl className="-mt-2 grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-4">
        <Tile label={t.tiles.recorded}>{t.periodCount(summary.recorded)}</Tile>
        <Tile label={t.tiles.full} gold bar={summary.full / Math.max(1, summary.recorded)}>
          {t.periodCount(summary.full)}
        </Tile>
        <Tile label={t.tiles.streak}>{t.periodCount(summary.streak)}</Tile>
        <Tile label={t.tiles.average}>
          {summary.average.toFixed(1)}
          <span className="font-normal text-[12px] text-muted"> / {ABYSS_STARS}</span>
        </Tile>
      </dl>
      <Section title={t.starsChart} hint={t.starsChartHint}>
        <Chart>
          {periods.toReversed().map((period, i) => (
            // Gold at every star, hatched while the stars may still change.
            <ChartBar
              key={period.id}
              share={period.stars / ABYSS_STARS}
              value={period.stars}
              gold={period.stars >= ABYSS_STARS}
              hatched={period.current}
              label={
                isRunning(period, now)
                  ? t.current
                  : (periods.length - 1 - i) % LABEL_EVERY === 0
                    ? monthOf(period, zone)
                    : undefined
              }
              name={[
                monthOf(period, zone),
                period.blessing?.name,
                text.challenges.stars(period.stars, ABYSS_STARS),
              ]
                .filter(part => part !== undefined)
                .join(" · ")}
              onPick={() => onPick(period.id)}
            />
          ))}
        </Chart>
      </Section>
      <div
        className={cn(
          "grid gap-4",
          // Side by side where there is room, unless the book has no figures to hold records of.
          held.length > 0 &&
            "@[640px]/detail:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @[640px]/detail:gap-6",
        )}
      >
        <Ranking
          title={t.ranking}
          hint={t.rankingHint}
          totals={totals}
          amount={t.times}
          share={t.inPeriods}
        />
        {held.length > 0 && (
          <Records
            records={held.map(({ name, value, by, period }) => ({
              label: t.figures[name],
              value,
              by,
              id: period.id,
              when: monthOf(period, zone),
            }))}
            onPick={onPick}
          />
        )}
      </div>
      <AbyssLineups book={book} totals={totals} zone={zone} />
    </Panel>
  )
}
