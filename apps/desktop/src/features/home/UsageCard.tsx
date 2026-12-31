// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Clock, Info } from "lucide-react"
import { CardEmpty } from "@/components/CardEmpty"
import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import { gameDay, nextDailyReset, type Zone } from "@/domain/gameTime"
import { playedDays, usage } from "@/domain/usage"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { formatDate, formatDuration, formatTime } from "@/lib/format"
import { HeatLegend, PlayHeat, WEEKS } from "./PlayHeat"

const h = text.home.usage
const SPANS = ["today", "week", "month", "total"] as const

type Props = { snapshots: readonly Snapshot[]; now: number; zone: Zone; className?: string }

/**
 * Time played today, this week, this month and in all, as auto sync saw the account's logins,
 * and each day's on a heat map.
 */
export function UsageCard({ snapshots, now, zone, className }: Props) {
  const played = usage(snapshots, now, zone)
  const { since } = played
  return (
    <Panel
      aria-label={h.title}
      className={cn("@container min-w-0 gap-0 px-4 pt-3 pb-3", className)}
    >
      <CardHeader
        title={h.title}
        icon={Clock}
        lead={
          since !== undefined && (
            <Tip content={h.note} className="-ml-1.5 flex text-muted">
              <Info aria-hidden size={14} />
              <span className="sr-only">{h.note}</span>
            </Tip>
          )
        }
      />
      {since === undefined ? (
        <CardEmpty icon={Clock}>{h.none}</CardEmpty>
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          <dl className="grid grid-cols-2 gap-x-1 gap-y-1.5 @[420px]:grid-cols-4">
            {SPANS.map(span => (
              <div key={span} className="flex min-w-0 flex-col">
                <dt className="text-[11px] text-muted">{h.spans[span]}</dt>
                <dd
                  className={cn(
                    "tabular truncate font-semibold text-[14px]",
                    span === "today" && "text-(--accent-text)",
                  )}
                >
                  {formatDuration(played[span])}
                </dd>
              </div>
            ))}
          </dl>
          <PlayHeat days={playedDays(snapshots, now, zone, WEEKS)} since={gameDay(since, zone)} />
          <div className="tabular mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted">
            <span>{h.logins(played.logins, formatDate(since))}</span>
            <span>{h.byReset(formatTime(nextDailyReset(now, zone)))}</span>
            <HeatLegend />
          </div>
        </div>
      )}
    </Panel>
  )
}
