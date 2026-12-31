// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Drama, Star } from "lucide-react"
import { CardEmpty } from "@/components/CardEmpty"
import { allStars } from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import type { ListedTheater } from "@/domain/theaterBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { PeriodRow, PeriodSplit } from "./PeriodSplit"
import { isRunning, monthOf, RowBar } from "./period"
import { TheaterOverview } from "./TheaterOverview"
import { TheaterSeasonCard } from "./TheaterSeasonCard"
import { seasonLine, stellaShare } from "./theater"

const t = text.challengePage.theater

type Props = { seasons: readonly ListedTheater[]; zone: Zone }

/** The Imaginarium Theater's seasons, as Past Performances and the kept snapshots tell them. */
export function TheaterView({ seasons, zone }: Props) {
  const now = useNow()
  return (
    <PeriodSplit
      name={text.challenges.theater}
      icon={Drama}
      periods={seasons}
      row={(season, picked, onPick) => {
        const { stars, maxStars } = season.record
        const month = monthOf(season, zone)
        const running = isRunning(season, now)
        const full = allStars(stars, maxStars)
        return (
          <PeriodRow
            picked={picked}
            onPick={onPick}
            running={running}
            name={month}
            tip={[running && month, seasonLine(season)].filter(Boolean).join(" · ")}
            className="grid-cols-[52px_minmax(0,1fr)_36px]"
          >
            {/* Gold at every Stella, hatched while the season may still be played. */}
            <RowBar share={stellaShare(season)} gold={full} hatched={season.current} />
            <span className="tabular flex items-center justify-end gap-1 font-semibold">
              <Star
                aria-hidden
                className={cn("size-2.5 fill-current", full ? "text-(--gold-fg)" : "text-muted")}
              />
              <span className={cn(full && "text-(--gold-fg)")}>{stars ?? text.number.missing}</span>
            </span>
          </PeriodRow>
        )
      }}
      overview={pick => <TheaterOverview seasons={seasons} onPick={pick} zone={zone} />}
      detail={season => <TheaterSeasonCard season={season} zone={zone} />}
      empty={
        <CardEmpty icon={Drama} title={t.emptyTitle}>
          {t.emptyBody}
        </CardEmpty>
      }
    />
  )
}
