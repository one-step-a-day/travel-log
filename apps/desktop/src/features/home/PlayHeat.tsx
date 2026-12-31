// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { Tip } from "@/components/Tip"
import { gameDayDate } from "@/domain/gameTime"
import { type PlayedDay, playLevel } from "@/domain/usage"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDuration } from "@/lib/format"

const h = text.home.usage.heat

/** Calendar weeks drawn, the one running last; only the latest where the card has half the row. */
export const WEEKS = 53
const WEEKS_HALF = 26

/** By playLevel. */
const LEVELS = [
  "bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]",
  "bg-[color-mix(in_oklab,var(--accent-hover)_26%,transparent)]",
  "bg-[color-mix(in_oklab,var(--accent-hover)_50%,transparent)]",
  "bg-[color-mix(in_oklab,var(--accent-hover)_82%,transparent)]",
  "bg-(--heat-top)",
]
const CELL = "aspect-square rounded-[3px]"
/** A column of the map: the month's line, whose name may run past it, then Monday to Sunday. */
const COLUMN = "grid grid-cols-[minmax(0,1fr)] gap-[3px]"

type Props = {
  /** Every game day drawn, from a Monday to today. */
  days: readonly PlayedDay[]
  /** The game day of the first login recorded; none is known of the days before. */
  since: number
}

/**
 * The time played on each game day as a cell, darker the longer, a column a week. For the eye
 * and the pointer: the figures above it say the totals.
 */
export function PlayHeat({ days, since }: Props) {
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) =>
    days.slice(i * 7, i * 7 + 7),
  )
  return (
    <div aria-hidden className="flex gap-[3px]">
      <div
        className={cn(COLUMN, "min-w-4 grid-rows-[12px_repeat(7,minmax(0,1fr))] items-center pr-1")}
      >
        {h.weekdays.map((name, weekday) => (
          <span
            key={name}
            style={{ gridRow: weekday * 2 + 2 }}
            // No height of its own, which small cells would not reach.
            className="text-[10px] text-muted leading-[0]"
          >
            {name}
          </span>
        ))}
      </div>
      {weeks.map((week, i) => (
        <div
          key={week[0]?.day}
          className={cn(
            COLUMN,
            "min-w-0 flex-1 grid-rows-[12px] content-start",
            i < weeks.length - WEEKS_HALF && "@[760px]/home:@max-[1280px]/home:hidden",
          )}
        >
          <span className="h-3 whitespace-nowrap text-[10px] text-muted leading-3">
            {monthOf(week)}
          </span>
          {week.map((day, weekday) => (
            <Tip
              key={day.day}
              as="div"
              content={day.day < since ? undefined : <DayTip {...day} weekday={weekday} />}
              bubbleClassName="whitespace-nowrap text-[11px]"
              className={cn(
                CELL,
                day.day < since
                  ? "border border-[color-mix(in_oklab,var(--foreground)_9%,transparent)]"
                  : LEVELS[playLevel(day)],
                day === days.at(-1) &&
                  "outline outline-[1.5px] outline-foreground outline-offset-[1.5px]",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/** The month that begins in the week, written over its column. */
function monthOf(week: readonly PlayedDay[]): ReactNode {
  const first = week.find(({ day }) => gameDayDate(day).day === 1)
  return first && text.home.notices.month(gameDayDate(first.day).month)
}

function DayTip({ day, played, logins, weekday }: PlayedDay & { weekday: number }) {
  const { month, day: date } = gameDayDate(day)
  return (
    <span className="tabular">
      <b className="font-semibold">{h.day(month, date, weekday)}</b>
      {text.tasks.detail.separator}
      {logins > 0 ? h.played(formatDuration(played), logins) : h.none}
    </span>
  )
}

/** What the cells' shades run from and to. */
export function HeatLegend() {
  return (
    <span aria-hidden className="ml-auto flex items-center gap-1">
      {h.less}
      {LEVELS.map(level => (
        <span key={level} className={cn(CELL, level, "w-2.5")} />
      ))}
      {h.more}
    </span>
  )
}
