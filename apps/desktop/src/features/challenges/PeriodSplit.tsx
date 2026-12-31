// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChartColumn, type LucideIcon } from "lucide-react"
import { type ReactNode, useRef, useState } from "react"
import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"
import { useTip } from "@/components/Tip"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { usePickScroll } from "./usePickScroll"

const t = text.challengePage
const ROW =
  "h-8 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 text-left text-[12px] transition-colors duration-200 ease-[ease] focus-visible:outline-2 focus-visible:outline-(--focus) motion-reduce:transition-none"
const PICKED = "bg-(--accent-soft)"
const REST = "hover:bg-surface-secondary"

type Props<T extends { id: number }> = {
  /** The challenge, which heads the column. */
  name: string
  icon: LucideIcon
  /** Its periods, the newest first. */
  periods: readonly T[]
  /** A period's row in the column: a PeriodRow. */
  row: (period: T, picked: boolean, onPick: () => void) => ReactNode
  /** The details of all periods; `pick` shows one of them. */
  overview: (pick: (id: number) => void) => ReactNode
  /** The details of one period. */
  detail: (period: T) => ReactNode
  /** In the place of all this while there is no period. */
  empty: ReactNode
}

/**
 * A challenge's periods in a narrow column that stays while the details scroll, and beside it the
 * details of the picked one, or of all of them until one is picked.
 */
export function PeriodSplit<T extends { id: number }>(props: Props<T>) {
  const { name, icon, periods, row, overview, detail, empty } = props
  const [picked, setPicked] = useState<number | null>(null)
  const shown = periods.find(period => period.id === picked)
  const grid = useRef<HTMLDivElement>(null)
  const pickedRow = useRef<HTMLLIElement>(null)
  usePickScroll(grid, pickedRow, picked)
  if (periods.length === 0) {
    return (
      <Panel aria-label={name} className="min-h-[280px]">
        {empty}
      </Panel>
    )
  }
  return (
    <div
      ref={grid}
      className="grid grid-cols-[200px_minmax(0,1fr)] items-start gap-4 @[760px]/challenges:grid-cols-[236px_minmax(0,1fr)]"
    >
      <Panel
        aria-label={name}
        className="sticky top-6 max-h-[calc(100vh-80px)] min-w-0 gap-2 overflow-y-auto px-3"
      >
        <div className="px-2">
          <CardHeader title={name} icon={icon} />
        </div>
        <button
          type="button"
          aria-current={!shown || undefined}
          onClick={() => setPicked(null)}
          className={cn(ROW, "flex flex-none font-semibold", shown ? REST : PICKED)}
        >
          <ChartColumn aria-hidden className="size-3.5 flex-none text-(--accent-text)" />
          {t.overview}
        </button>
        <ul className="flex flex-col gap-px">
          {periods.map(period => (
            <li key={period.id} ref={period === shown ? pickedRow : undefined}>
              {row(period, period === shown, () => setPicked(period.id))}
            </li>
          ))}
        </ul>
      </Panel>
      {shown ? detail(shown) : overview(setPicked)}
    </div>
  )
}

type RowProps = {
  picked: boolean
  onPick: () => void
  /** Whether the period still runs: its name is then "this period". */
  running: boolean
  /** What names the period: its month or its name. */
  name: string
  tip: string
  /** The row's columns after the name: a `grid-cols-[...]` class. */
  className: string
  children: ReactNode
}

/** A period's row: what it is called, then what the challenge draws of it. */
export function PeriodRow({ picked, onPick, running, name, tip, className, children }: RowProps) {
  const bubble = useTip<HTMLButtonElement>(tip)
  return (
    <button
      {...bubble.props}
      type="button"
      aria-current={picked || undefined}
      onClick={onPick}
      className={cn(ROW, "grid", className, picked ? PICKED : REST)}
    >
      <span
        className={cn(
          "tabular truncate",
          running ? "font-semibold text-(--accent-text)" : !picked && "text-muted",
        )}
      >
        {running ? t.current : name}
      </span>
      {children}
      {bubble.bubble}
    </button>
  )
}
