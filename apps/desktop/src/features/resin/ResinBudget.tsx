// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { RollingNumber } from "@/components/RollingNumber"
import { Tip } from "@/components/Tip"
import { formatDuration, RESIN_CAP } from "@/domain/daily"
import { materialData } from "@/domain/names"
import type { ResinState } from "@/domain/resinPlan"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDayTime } from "@/lib/format"
import { ResinIcon } from "./ResinIcon"

const r = text.resinPlan
/** The most Condensed Resin the bag holds. */
const CONDENSED_CAP = 5
const CONDENSED = "CondensedResin"

type Props = {
  /**
   * The Original Resin there is, when it is full, and what there is of it till the daily reset;
   * none when not read.
   */
  resin?: { value: number; fullAt?: number; usable: number }
  /** The weekly bosses' half-price claims; none when not read. */
  halves?: { left: number; limit: number }
  /** The resin items held; none when the bag was not read. */
  items?: ResinState["items"]
  now: number
}

/**
 * The Original Resin there is and when it is full, the Condensed Resin held beside it, and
 * below them what else there is to spend.
 */
export function ResinBudget({ resin, halves, items, now }: Props) {
  const condensed = items && (items.find(item => item.key === CONDENSED)?.count ?? 0)
  const others = items?.filter(item => item.key !== CONDENSED) ?? []
  return (
    <div className="flex flex-col gap-2 pb-2">
      <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-2">
        <Tile of="OriginalResin">
          {resin ? (
            <>
              {/* Too narrow for both, the time goes under the number. */}
              <div className="flex min-h-8 flex-wrap items-end justify-between gap-x-2">
                <Count value={resin.value} cap={RESIN_CAP} />
                <Refill value={resin.value} fullAt={resin.fullAt} now={now} />
              </div>
              <Bar value={resin.value / RESIN_CAP} className="mt-auto" />
            </>
          ) : (
            <NotRead />
          )}
        </Tile>
        <Tile of={CONDENSED}>
          {condensed === undefined ? (
            <NotRead />
          ) : (
            <>
              <div className="flex min-h-8 items-end">
                <Count value={condensed} cap={CONDENSED_CAP} />
              </div>
              <span aria-hidden className="mt-auto grid h-1.5 grid-cols-5 gap-0.5">
                {Array.from({ length: CONDENSED_CAP }, (_, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: marks in a fixed order
                    key={i}
                    className={cn(
                      "rounded-full",
                      i < condensed ? "bg-accent" : "bg-(--field-border)",
                    )}
                  />
                ))}
              </span>
            </>
          )}
        </Tile>
      </div>
      {(resin || halves || others.length > 0) && (
        <div className="tabular flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
          {resin && (
            <Tip content={r.usableTip(resin.value, resin.usable - resin.value)}>
              {r.usable} <Strong>{resin.usable}</Strong>
            </Tip>
          )}
          {halves && (
            <span>
              {r.halves} <Strong>{r.halvesLeft(halves.left)}</Strong>
            </span>
          )}
          {others.map(({ key, count }) => (
            <span key={key}>
              {materialData(key).name} <Strong>{count}</Strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

type TileProps = { of: "OriginalResin" | "CondensedResin"; children: ReactNode }

function Tile({ of, children }: TileProps) {
  return (
    <div className="glass-inset flex min-w-0 flex-col gap-1 soft-12 bg-surface-secondary px-3 py-2">
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        <ResinIcon of={of} className="size-[18px]" />
        <Tip content={materialData(of).name} whenCut className="min-w-0 truncate">
          {materialData(of).name}
        </Tip>
      </span>
      {children}
    </div>
  )
}

function NotRead() {
  return <p className="flex min-h-8 items-end font-semibold text-[13px]">{r.notRead}</p>
}

/** How many there are of how many at most, fainter with none. */
function Count({ value, cap }: { value: number; cap: number }) {
  return (
    <span className="tabular whitespace-nowrap text-[12px] text-muted">
      <span className={cn("font-semibold text-[24px] leading-7", value > 0 && "text-foreground")}>
        <RollingNumber value={value} />
      </span>{" "}
      / {cap}
    </span>
  )
}

type RefillProps = { value: number; fullAt?: number; now: number }

/** How long till the Original Resin is full, and the moment under it; nothing with no timer read. */
function Refill({ value, fullAt, now }: RefillProps) {
  const full = value >= RESIN_CAP
  if (!full && fullAt === undefined) return null
  return (
    <span className="ml-auto flex flex-col items-end whitespace-nowrap leading-[1.35]">
      <span className="font-semibold text-[13px]">
        {fullAt === undefined || full ? r.full : r.fullIn(formatDuration(fullAt - now))}
      </span>
      {fullAt !== undefined && !full && (
        <span className="tabular text-[11px] text-muted">{formatDayTime(fullAt, now)}</span>
      )}
    </span>
  )
}

function Strong({ children }: { children: ReactNode }) {
  return <b className="font-semibold text-foreground">{children}</b>
}
