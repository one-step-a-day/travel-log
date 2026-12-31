// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ArrowDown, ArrowUp, Zap } from "lucide-react"
import { Fragment } from "react"
import { ShareBar, ShareLegend, shareFill, shareName, shareParts } from "@/components/ShareBar"
import { BY_WEIGHTS, ROLL_POINTS } from "@/domain/gear"
import type { Reading } from "@/domain/gearJudge"
import type { Share } from "@/domain/gearShares"
import type { SoloGear } from "@/domain/gearSolo"
import { changeBy } from "@/domain/gearTeam"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { changeText, SOME, toneOf } from "./changes"
import { amountText } from "./names"
import { whole } from "./Readings"

const t = text.shares

/** The longest bar of a change, and the shortest. */
const LONGEST = 56
const SHORTEST = 6

type Props = {
  solo: SoloGear
  /** How many pieces are to change; with none only those worn are shown. */
  swaps: number
}

/**
 * What each stat makes of the number the pieces are compared by, those worn above those suggested
 * or tried, on one scale; then what the change comes from.
 */
export function SoloShares({ solo, swaps }: Props) {
  const { member, tried, makeup } = solo
  const { now, erFloor, character } = member
  const next = swaps > 0 && makeup.next ? (tried?.next ?? member.next) : undefined
  const rows = [
    { who: t.now, value: now.value, parts: shareParts(makeup.now, character.key) },
    ...(next && makeup.next
      ? [
          {
            who: tried ? t.tried : t.next,
            value: next.value,
            parts: shareParts(makeup.next, character.key),
          },
        ]
      : []),
  ].filter(({ parts }) => parts.length > 0)
  if (rows.length === 0) return null
  const most = Math.max(...rows.map(({ value }) => value))
  const { kind } = now
  const title = t.titles[kind]
  const amount = (value: number) => sizeOf(kind, value, most)
  const rates = [now, next ?? now].map(({ stats }) =>
    whole("enerRech_", stats.enerRech_, { min: erFloor }),
  )
  return (
    <section
      aria-label={title}
      className="glass-inset flex min-w-0 flex-col gap-2 soft-12 bg-surface-secondary px-3 py-2 text-[13px]"
    >
      <header className="flex min-h-[22px] flex-wrap items-center gap-x-3">
        <strong className="font-semibold">{title}</strong>
        <span className="text-[12px] text-muted">
          {kind === BY_WEIGHTS ? t.byWeights : aloneText(now)}
        </span>
      </header>
      <div className="grid grid-cols-[minmax(30px,auto)_minmax(0,1fr)_minmax(68px,auto)] items-center gap-x-2 gap-y-1.5">
        {rows.map(({ who, value, parts }) => (
          <Fragment key={who}>
            <span className="text-[12px] text-muted">{who}</span>
            <div style={{ width: `${(value / most) * 100}%` }}>
              <ShareBar parts={parts} label={title} amountText={amount} showShares />
            </div>
            <span className="tabular text-right">{amount(value)}</span>
          </Fragment>
        ))}
        <ShareLegend
          parts={rows.flatMap(({ parts }) => parts)}
          className="col-span-2 col-start-2 mt-0.5"
        />
      </div>
      {next && makeup.change && (
        <ChangeRow now={now} next={next} change={makeup.change} characterKey={character.key} />
      )}
      {erFloor !== undefined && (
        <span className="flex items-center gap-1.5 text-[12px] text-muted">
          <Zap aria-hidden size={12} className="flex-none" />
          {t.floor([...new Set(rates)].join(" \u2192 "), amountText("enerRech_", erFloor))}
        </span>
      )}
    </section>
  )
}

/** That others in the party are left out, but for the CRIT Rate the build has from them. */
export const aloneText = ({ critRate, extraCrit }: Reading) =>
  critRate === undefined || extraCrit === undefined ? t.alone : t.aloneWith(extraCrit)

/** An amount as text: points as rolls, and a decimal where even the most there is is small. */
export function sizeOf(kind: Reading["kind"], value: number, most: number) {
  if (kind === BY_WEIGHTS) return t.rolls((value / ROLL_POINTS).toFixed(1))
  return most < 100 ? value.toFixed(1) : formatNumber(Math.round(value))
}

type ChangeProps = {
  now: Reading
  next: Reading
  change: readonly Share[]
  characterKey: string
}

/** Where the change comes from, the most gained first: a filled bar for more, a hollow for less. */
function ChangeRow({ now, next, change, characterKey }: ChangeProps) {
  const total = changeBy(now, next)
  if (total === undefined) return null
  const { kind } = now
  const unit = kind === BY_WEIGHTS ? ROLL_POINTS : now.value / 100
  const items = change
    .map(({ key, amount }) => ({ key, by: amount / unit }))
    .filter(({ by }) => Math.abs(by) >= SOME)
    .sort((a, b) => b.by - a.by)
  if (items.length === 0) return null
  const most = Math.max(...items.map(({ by }) => Math.abs(by)))
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-(--separator) border-t pt-2">
      <span className="min-w-[30px] text-[12px] text-muted">{t.change}</span>
      {items.map(({ key, by }) => {
        const Arrow = by > 0 ? ArrowUp : ArrowDown
        const width = Math.max(SHORTEST, (Math.abs(by) / most) * LONGEST)
        const fill = shareFill(key)
        return (
          <span key={key} className="flex items-center gap-1.5 whitespace-nowrap">
            {shareName(key, characterKey)}
            <span
              aria-hidden
              className="h-2.5 rounded-[2px]"
              style={
                by > 0
                  ? { width, background: fill }
                  : { width, boxShadow: `inset 0 0 0 1.5px ${fill}` }
              }
            />
            <span className={cn("tabular flex items-center gap-0.5 font-semibold", toneOf(by))}>
              <Arrow aria-hidden size={12} strokeWidth={2.4} />
              {changeText(kind, by)}
            </span>
          </span>
        )
      })}
      <span className="ml-auto whitespace-nowrap text-muted">
        {t.total}{" "}
        <span className={cn("tabular font-semibold", toneOf(total))}>
          {changeText(kind, total)}
        </span>
      </span>
    </div>
  )
}
