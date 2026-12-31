// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Skull } from "lucide-react"
import { CardEmpty } from "@/components/CardEmpty"
import { fightTime } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import { type ListedSeason, seasonBest } from "@/domain/stygianBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { PeriodRow, PeriodSplit } from "./PeriodSplit"
import { isRunning } from "./period"
import { StygianMedal } from "./StygianMedal"
import { StygianOverview } from "./StygianOverview"
import { StygianSeasonCard } from "./StygianSeasonCard"
import { bestLine, bestMark, seasonDone, seasonName, spanOf } from "./stygian"

const t = text.challengePage.stygian

type Props = { seasons: readonly ListedSeason[]; zone: Zone }

/** The Stygian Onslaught's seasons, from the records of the shown snapshot. */
export function StygianView({ seasons, zone }: Props) {
  const now = useNow()
  return (
    <PeriodSplit
      name={text.challenges.stygian}
      icon={Skull}
      periods={seasons}
      row={(season, picked, onPick) => {
        const best = seasonBest(season)
        const running = isRunning(spanOf(season), now)
        const name = seasonName(season)
        const line = bestLine(season)
        return (
          <PeriodRow
            picked={picked}
            onPick={onPick}
            running={running}
            name={name}
            tip={[name, line].join(" · ")}
            className="grid-cols-[24px_minmax(0,1fr)_auto]"
          >
            {/* Before the name, where the medals stay in line whatever the times' widths. */}
            <StygianMedal medal={best?.medal} className="order-first -my-1 size-6" />
            {/* The total time, or the fights won where one was lost; the tip has the line in full. */}
            <span
              className={cn(
                "tabular whitespace-nowrap text-right",
                best?.cleared ? "font-semibold" : "text-muted",
                seasonDone(season) && "text-(--gold-fg)",
              )}
            >
              {bestMark(season, fightTime)}
            </span>
            <span className="sr-only">{line}</span>
          </PeriodRow>
        )
      }}
      overview={pick => <StygianOverview seasons={seasons} onPick={pick} zone={zone} />}
      detail={season => <StygianSeasonCard season={season} zone={zone} />}
      empty={
        <CardEmpty icon={Skull} title={t.emptyTitle}>
          {t.emptyBody}
        </CardEmpty>
      }
    />
  )
}
