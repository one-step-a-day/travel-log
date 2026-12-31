// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { MoonStar } from "lucide-react"
import { useMemo } from "react"
import { AbyssStar } from "@/components/AbyssStar"
import { CardEmpty } from "@/components/CardEmpty"
import { ABYSS_STARS, type ListedPeriod } from "@/domain/abyssBook"
import { recordedPeriods } from "@/domain/abyssStats"
import type { Account } from "@/domain/account"
import type { Zone } from "@/domain/gameTime"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { AbyssOverview } from "./AbyssOverview"
import { AbyssPeriodCard } from "./AbyssPeriodCard"
import { PeriodRow, PeriodSplit } from "./PeriodSplit"
import { isRunning, monthOf, RowBar } from "./period"

const t = text.challengePage

type Props = { periods: readonly ListedPeriod[]; account: Account; zone: Zone }

/** The Spiral Abyss's periods, from the record book of the shown snapshot. */
export function AbyssView({ periods, account, zone }: Props) {
  const now = useNow()
  const book = useMemo(() => recordedPeriods(periods), [periods])
  return (
    <PeriodSplit
      name={text.challenges.abyss}
      icon={MoonStar}
      periods={periods}
      row={(period, picked, onPick) => {
        const month = monthOf(period, zone)
        const running = isRunning(period, now)
        const full = period.stars >= ABYSS_STARS
        return (
          <PeriodRow
            picked={picked}
            onPick={onPick}
            running={running}
            name={month}
            tip={[running && month, period.blessing?.name].filter(Boolean).join(" · ")}
            className="grid-cols-[52px_minmax(0,1fr)_36px]"
          >
            {/* Gold at every star, hatched while the stars may still change. */}
            <RowBar share={period.stars / ABYSS_STARS} gold={full} hatched={period.current} />
            <span className="tabular flex items-center justify-end gap-1 font-semibold">
              <AbyssStar className={cn("size-2.5", !full && "text-foreground")} />
              <span className={cn(full && "text-(--gold-fg)")}>{period.stars}</span>
            </span>
          </PeriodRow>
        )
      }}
      overview={pick => <AbyssOverview periods={periods} book={book} onPick={pick} zone={zone} />}
      detail={period => (
        <AbyssPeriodCard period={period} book={book} roster={account} zone={zone} />
      )}
      empty={
        <CardEmpty icon={MoonStar} title={t.emptyTitle}>
          {t.emptyBody}
        </CardEmpty>
      }
    />
  )
}
