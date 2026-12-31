// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import { fightTime, STYGIAN_DIFFICULTIES, STYGIAN_PERILOUS } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import {
  fieldedTotals,
  fightRecords,
  type ListedSeason,
  medalCounts,
  seasonBest,
  stygianOverall,
} from "@/domain/stygianBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Chart, ChartBar, monthOf, Section, Tile } from "./period"
import { Ranking } from "./Ranking"
import { Records } from "./Records"
import { StygianMedal } from "./StygianMedal"
import { bestLine, bestMark, seasonDone, seasonName, spanOf } from "./stygian"

const t = text.challengePage.stygian

type Props = {
  /** The newest first. */
  seasons: readonly ListedSeason[]
  onPick: (id: number) => void
  zone: Zone
}

/**
 * The seasons as a whole: how hard each was beaten and how fast, who fought most, and the highest
 * of each fight figure.
 */
export function StygianOverview({ seasons, onPick, zone }: Props) {
  const overall = stygianOverall(seasons)
  const totals = fieldedTotals(seasons)
  const held = fightRecords(seasons)
  const medals = medalCounts(seasons)
  const perilous = t.perilousHint(
    text.challenges.stygianDifficulty(STYGIAN_DIFFICULTIES),
    STYGIAN_PERILOUS,
  )
  const first = seasons.at(-1)
  const last = seasons[0]
  return (
    <Panel aria-label={text.challengePage.overview} className="@container/detail min-w-0 gap-4">
      <CardHeader title={text.challengePage.overview}>
        {first && last && (
          <span className="tabular text-[12px] text-muted">
            {text.challenges.period(monthOf(spanOf(first), zone), monthOf(spanOf(last), zone))}
          </span>
        )}
      </CardHeader>
      <dl className="-mt-2 grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-4">
        <Tile label={t.tiles.recorded}>{text.challengePage.periodCount(overall.recorded)}</Tile>
        <Tile label={t.tiles.cleared} gold bar={overall.cleared / Math.max(1, overall.recorded)}>
          {text.challengePage.periodCount(overall.cleared)}
        </Tile>
        <Tile label={t.tiles.hardest}>
          {overall.hardest > 0
            ? text.challenges.stygianDifficulty(overall.hardest)
            : text.number.missing}
        </Tile>
        <Tile
          label={t.tiles.fastest}
          hint={
            overall.fastest && t.fastestHint(text.challenges.stygianDifficulty(overall.hardest))
          }
        >
          {overall.fastest ? fightTime(overall.fastest.time) : text.number.missing}
        </Tile>
      </dl>
      <Section title={t.chart} hint={t.chartHint}>
        <Chart>
          {seasons.toReversed().map(season => {
            const best = seasonBest(season)
            return (
              // Gold where the season is done, hatched where a fight was lost.
              <ChartBar
                key={season.id}
                share={(best?.record.difficulty ?? 0) / STYGIAN_DIFFICULTIES}
                value={best?.record.difficulty}
                gold={seasonDone(season)}
                hatched={!best?.cleared}
                label={bestMark(season)}
                name={[seasonName(season), bestLine(season)].join(" · ")}
                onPick={() => onPick(season.id)}
              />
            )
          })}
        </Chart>
      </Section>
      <Section title={t.medals} hint={t.medalsHint}>
        <ul className="grid grid-cols-4 gap-2 @[640px]/detail:grid-cols-7">
          {medals.map((count, i) => (
            <Tip
              as="li"
              // biome-ignore lint/suspicious/noArrayIndexKey: a medal's place is its identity
              key={i}
              content={i === STYGIAN_DIFFICULTIES ? perilous : undefined}
              className={cn(
                "glass-inset flex min-w-0 flex-col items-center gap-0.5 soft-12 bg-surface-secondary px-2 py-2.5",
                count === 0 && "opacity-45 grayscale",
              )}
            >
              <StygianMedal medal={i + 1} className="size-12" />
              <span className="text-balance text-center text-[12px] leading-[1.35]">
                {i === STYGIAN_DIFFICULTIES ? t.perilous : text.challenges.stygianDifficulty(i + 1)}
              </span>
              <span className="tabular mt-auto text-[12px] text-muted">
                {count > 0 ? text.challengePage.periodCount(count) : text.number.missing}
              </span>
            </Tip>
          ))}
        </ul>
      </Section>
      <div
        className={cn(
          "grid gap-4",
          // Side by side where there is room, unless no fight has a figure to hold a record of.
          held.length > 0 &&
            "@[640px]/detail:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @[640px]/detail:gap-6",
        )}
      >
        <Ranking
          title={t.ranking}
          hint={t.rankingHint}
          totals={totals}
          amount={t.fights}
          share={t.inSeasons}
        />
        {held.length > 0 && (
          <Records
            records={held.map(({ name, value, by, id }) => {
              const of = seasons.find(season => season.id === id)
              return { label: t.figures[name], value, by, id, when: of ? seasonName(of) : "" }
            })}
            onPick={onPick}
          />
        )}
      </div>
    </Panel>
  )
}
