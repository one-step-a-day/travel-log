// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Face } from "@/components/Faces"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { figureRank, type Recorded } from "@/domain/abyssStats"
import type { AbyssFigure, AbyssPeriod } from "@/domain/account"
import type { Zone } from "@/domain/gameTime"
import { lookup } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatAmount, formatNumber } from "@/lib/format"
import { monthOf, Section } from "./period"

const t = text.challengePage
/** The strongest strike leads in a larger box; the rest are in the game's order. */
const ORDER = ["strike", "defeats", "damageTaken", "skills", "bursts"] as const

type Props = {
  figures: AbyssPeriod["figures"]
  /** The id of the period they are of. */
  of: number
  /** The periods the record book has, the oldest first. */
  book: readonly Recorded[]
  zone: Zone
}

/**
 * The game's figures, a box each: what, how much, whose, where it stands among the periods and
 * the same figure of every period.
 */
export function AbyssFigures({ figures, of, book, zone }: Props) {
  return (
    <Section title={t.stats} hint={t.barsHint}>
      <dl className="grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-[1.25fr_1fr_1fr]">
        {ORDER.map(name => {
          const figure = figures[name]
          const main = name === "strike"
          const rank = figureRank(book, name, of)
          return (
            <div
              key={name}
              className={cn(
                "glass-inset flex min-w-0 flex-col gap-2 soft-12 bg-surface-secondary px-3.5 py-3",
                main && "col-span-2 @[640px]/detail:col-span-1 @[640px]/detail:row-span-2",
              )}
            >
              <dt className="flex items-center justify-between gap-2 text-[12px] text-muted">
                <Tip whenCut content={t.figures[name]} className="min-w-0 truncate">
                  {t.figures[name]}
                </Tip>
                {/* Among two periods or more: alone it is neither the best nor a place. */}
                {rank && rank.of > 1 && (
                  <Tag small tone={rank.rank === 1 ? "gold" : "default"} className="tabular">
                    {rank.rank === 1 ? t.best : t.rank(rank.rank, rank.of)}
                  </Tag>
                )}
              </dt>
              <dd className="flex min-h-8 items-center justify-between gap-2">
                <Amount value={figure?.value} large={main} />
                {figure?.by && <Owner of={figure.by} large={main} />}
              </dd>
              <History name={name} of={of} book={book} zone={zone} tall={main} />
            </div>
          )
        })}
      </dl>
    </Section>
  )
}

/** In the units the settings name, in full on hover where they round it. */
function Amount({ value, large }: { value: number | undefined; large: boolean }) {
  const written = value === undefined ? text.number.missing : formatAmount(value)
  const full = value === undefined ? written : formatNumber(value)
  return (
    <Tip
      content={written === full ? undefined : full}
      className={cn(
        "tabular flex-none whitespace-nowrap font-semibold",
        large ? "text-[24px] @[1000px]/detail:text-[32px]" : "text-[20px]",
      )}
    >
      {written}
    </Tip>
  )
}

function Owner({ of, large }: { of: string; large: boolean }) {
  const { name } = lookup("characters", of)
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Tip whenCut content={name} className="min-w-0 truncate text-[12px] text-muted">
        {name}
      </Tip>
      <span aria-hidden className="contents">
        <Face
          of={of}
          className={
            large
              ? "size-10 text-[14px] @[1000px]/detail:size-14 @[1000px]/detail:text-[16px]"
              : "size-8 text-[12px]"
          }
        />
      </span>
    </span>
  )
}

type HistoryProps = {
  name: AbyssFigure
  of: number
  book: readonly Recorded[]
  zone: Zone
  tall: boolean
}

/** One figure in every period, the oldest first, with the shown one standing out. */
function History({ name, of, book, zone, tall }: HistoryProps) {
  // A period without the figure keeps its place, so that the boxes line up by month.
  const bars = book.map(period => ({ period, value: period.record.figures[name]?.value }))
  const values = bars.flatMap(({ value }) => value ?? [])
  if (values.length < 2) return null
  const most = Math.max(1, ...values)
  return (
    <div
      aria-hidden
      className={cn(
        "flex items-end gap-0.5",
        // The larger box is as tall as two of the others, which its bars take up.
        tall ? "h-8 @[640px]/detail:h-auto @[640px]/detail:flex-1" : "mt-auto h-7",
      )}
    >
      {bars.map(({ period, value }) => (
        // As tall as the box, so that a low bar is as easy to point at.
        <Tip
          key={period.id}
          content={`${monthOf(period, zone)} · ${value === undefined ? text.number.missing : formatAmount(value)}`}
          className="flex h-full min-w-0 max-w-8 flex-1 items-end"
        >
          {value !== undefined && (
            <span
              style={{ height: `${Math.max(6, (value / most) * 100)}%` }}
              className={cn(
                "w-full rounded-[2px]",
                period.id === of
                  ? "bg-(--accent-hover)"
                  : "bg-[color-mix(in_oklab,var(--foreground)_16%,transparent)]",
              )}
            />
          )}
        </Tip>
      ))}
    </div>
  )
}
