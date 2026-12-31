// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { CSSProperties, ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { Tip, useTip } from "@/components/Tip"
import type { Element } from "@/domain/elements"
import { serverDate, serverDay, serverMonthDay, type Zone } from "@/domain/gameTime"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

/** A box washed from its top left with `--hue`, as the overview's challenge cards are. */
export const TINTED =
  "soft-12 bg-[image:linear-gradient(160deg,color-mix(in_oklab,var(--hue)_20%,var(--surface-secondary)),var(--surface-secondary)_64%)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hue)_36%,var(--border))]"
/** A bar that may still change: striped in `--bar` with its outline. */
const HATCHED =
  "bg-[image:repeating-linear-gradient(135deg,var(--bar)_0_3px,transparent_3px_6px)] shadow-[inset_0_0_0_1px_var(--bar)]"

/** When a period runs, as far as the tables tell, and whether the snapshot was taken in it. */
type Dated = { start?: number; end?: number; current: boolean }

/** "2026-11": the month the period opened in, by which the game names the Abyss's too. */
export function monthOf({ start }: Pick<Dated, "start">, zone: Zone) {
  return start === undefined ? text.number.missing : serverDay(start, zone).slice(0, 7)
}

/** Whether the period still runs; the one an older snapshot was taken in may be over. */
export function isRunning({ current, end }: Dated, now: number) {
  return current && (end === undefined || now < end)
}

/** "2026-10-16 to 11-16", with the second year where the period runs into it. */
export function datesOf({ start, end }: Pick<Dated, "start" | "end">, zone: Zone) {
  if (start === undefined) return text.challengePage.unknownDates
  const from = serverDay(start, zone)
  if (end === undefined) return from
  const sameYear = serverDate(start, zone).year === serverDate(end, zone).year
  return text.challenges.period(from, (sameYear ? serverMonthDay : serverDay)(end, zone))
}

/** A character's color: their element's, or the accent for one without. */
export function hueOf(element: Element | undefined) {
  return element ? `var(--el-${element})` : "var(--accent-hover)"
}

/** The color of a bar: gold for the most a period offers, else the accent. */
function barColor(gold: boolean) {
  return gold ? "var(--gold-fill)" : "var(--accent-hover)"
}

type SectionProps = { title: string; hint?: string; children: ReactNode }

/** A titled part of the details, with a gray note at the title's right. */
export function Section({ title, hint, children }: SectionProps) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="flex-none font-semibold text-[13px]">{title}</h3>
        {hint && (
          <Tip whenCut content={hint} className="min-w-0 truncate text-[12px] text-muted">
            {hint}
          </Tip>
        )}
      </div>
      {children}
    </section>
  )
}

type TileProps = { label: string; gold?: boolean; bar?: number; hint?: string; children: ReactNode }

/** One number of all periods, in a row of up to four; `bar` is a share drawn under it. */
export function Tile({ label, gold, bar, hint, children }: TileProps) {
  return (
    <Tip
      as="div"
      content={hint}
      className="glass-inset flex min-w-0 flex-col gap-0.5 soft-12 bg-surface-secondary px-3.5 py-2.5"
    >
      <dt className="truncate text-[12px] text-muted">{label}</dt>
      <dd
        className={cn(
          "tabular truncate font-semibold text-[20px] leading-[1.3]",
          gold && "text-(--gold-fg)",
        )}
      >
        {children}
      </dd>
      {bar !== undefined && <Bar value={bar} color="var(--gold-fill)" className="mt-auto h-1" />}
    </Tip>
  )
}

type LargeProps = { label: string; note?: ReactNode; children: ReactNode }

/** A period's main value in large type under its name, in the box at the top of its details. */
export function Large({ label, note, children }: LargeProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-baseline gap-2 whitespace-nowrap text-[12px] text-muted">
        {label}
        {note && <span className="tabular text-[11px]">{note}</span>}
      </span>
      <span className="tabular flex items-baseline gap-2 whitespace-nowrap font-semibold text-[32px] leading-none">
        {children}
      </span>
    </div>
  )
}

/** The height of a chart bar at its full share. */
const BAR = 64

type ChartProps = { children: ReactNode }

/** A row of ChartBars, the oldest at the left, with room below for their labels. */
export function Chart({ children }: ChartProps) {
  return (
    <div className="flex h-[108px] justify-end gap-1 pb-[18px] @[640px]/detail:gap-1.5">
      {children}
    </div>
  )
}

type ChartBarProps = {
  /** How much of the full height, 0 to 1. No bar is drawn for a value that is not known. */
  share?: number
  /** Above the bar. */
  value: ReactNode
  gold: boolean
  /** It may still change, or is not all there is to it. */
  hatched: boolean
  /** Below the bar. */
  label?: string
  /** Said by its tip and to screen readers. */
  name: string
  onPick: () => void
}

/**
 * A period's value as a bar. Pressing it shows the period. Tab skips it: the column of periods
 * has a row for the same.
 */
export function ChartBar({ share, value, gold, hatched, label, name, onPick }: ChartBarProps) {
  const tip = useTip<HTMLButtonElement>(name)
  return (
    <button
      {...tip.props}
      type="button"
      tabIndex={-1}
      aria-label={name}
      onClick={onPick}
      className="tabular group relative flex min-w-0 max-w-14 flex-1 cursor-pointer flex-col items-center justify-end gap-0.5 text-[10px] text-muted leading-[1.4] outline-none hover:text-foreground"
    >
      {value}
      {share !== undefined && (
        <span
          style={
            {
              "--bar": barColor(gold),
              height: Math.max(2, Math.round(share * BAR)),
            } as CSSProperties
          }
          className={cn(
            "w-full rounded-[3px_3px_1px_1px] transition-opacity duration-150 group-hover:opacity-80 motion-reduce:transition-none",
            hatched ? HATCHED : "bg-(--bar)",
          )}
        />
      )}
      {label && (
        <span className="absolute top-full whitespace-nowrap pt-1.5 text-muted">{label}</span>
      )}
      {tip.bubble}
    </button>
  )
}

type RowBarProps = { share?: number; gold: boolean; hatched: boolean }

/** The same bar lying down, in a row of the column of periods: its place alone without a share. */
export function RowBar({ share, gold, hatched }: RowBarProps) {
  if (share === undefined) return <span aria-hidden />
  return (
    <span
      aria-hidden
      style={{ "--bar": barColor(gold), width: `${share * 100}%` } as CSSProperties}
      className={cn("h-1.5 min-w-0.5 rounded-full", hatched ? HATCHED : "bg-(--bar)")}
    />
  )
}
