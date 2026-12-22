// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; no upstream page is touched.

import { useMemo } from "react"
import { Delta } from "@/components/Delta"
import { GameIcon } from "@/components/GameIcon"
import { CARD_CLICK } from "@/components/Panel"
import { iconTone } from "@/components/RarityChip"
import { useTip } from "@/components/Tip"
import { materialData } from "@/domain/names"
import { buildBuckets } from "@/domain/trend"
import { useMaterialHistory } from "@/features/materials/history"
import { CardBody } from "@/features/materials/MaterialCard"
import type { MaterialRow } from "@/features/materials/order"
import { PinButton } from "@/features/materials/PinButton"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber, signedDelta } from "@/lib/format"
import { useNow } from "@/lib/useNow"
import { type BagStatRow, showsDelta } from "./compare"

const mt = text.materials
/** How long a tip stays open before it reads, and the days its line covers. */
const READ_AFTER_MS = 300
const TIP_DAYS = 30

type Props = {
  row: BagStatRow
  showDelta: boolean
  /** Null when the account has no UID, whose pins could not be kept. */
  pinned: boolean | null
  /** Opens the item's history trend. */
  onOpen: (key: string) => void
  onPin: (key: string) => void
}

/** The span's end count and change, in the shape the shared trend components read. */
function spanRowOf(row: BagStatRow): MaterialRow {
  return { ...materialData(row.key), key: row.key, count: row.end, change: row.delta }
}

/**
 * One material: its icon, name and the count it holds, opening its history
 * trend when pressed, showing the last 30 days on hover, with a pin on hover.
 *
 * The change is drawn only when the page is asked for changes. With the box
 * clear the page is a plain inventory — what is in the bag — and a `+100` on
 * every card would be comparing against nothing the reader asked about. With
 * the box ticked the page is a change report and the figure is the point.
 */
export function BagStatCard({ row, showDelta, pinned, onOpen, onPin }: Props) {
  const { key, name, icon, rarity, end, delta } = row
  const tipRow = useMemo(() => spanRowOf(row), [row])
  const tip = useTip<HTMLButtonElement>(<CardTip tipRow={tipRow} />, "w-[240px] gap-2 py-2")
  return (
    <li
      data-glide
      className="group relative min-w-0 [contain-intrinsic-size:auto_64px] [content-visibility:auto]"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        {...tip.props}
        onClick={() => onOpen(key)}
        className={cn(
          "glass flex size-full min-w-0 items-center gap-3 rounded-[12px] border border-border bg-surface px-3 py-2.5",
          CARD_CLICK,
        )}
      >
        <span aria-hidden className="contents">
          <GameIcon
            icon={icon}
            label={name}
            className={cn("size-10 rounded-[10px] text-[16px]", iconTone(rarity))}
          />
        </span>
        <div className="flex min-w-0 flex-1 flex-col pr-6">
          <span className="line-clamp-2 text-[13px] leading-snug">{name}</span>
          <span className="tabular flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
            <span className="font-semibold text-[16px]">{formatNumber(end)}</span>
            {showsDelta(row, showDelta) && (
              <Delta signed={signedDelta(delta)} className="text-[12px]" />
            )}
          </span>
        </div>
        {tip.bubble}
      </button>
      {pinned !== null && (
        <PinButton
          pinned={pinned}
          onPress={() => onPin(key)}
          className="top-1.5 right-1.5"
          tone="text-foreground"
        />
      )}
    </li>
  )
}

/** Mounted only while the tip is open, so sweeping the pointer over cards reads none of them. */
function CardTip({ tipRow }: { tipRow: MaterialRow }) {
  const keys = useMemo(() => [tipRow.key], [tipRow.key])
  const history = useMaterialHistory(keys, READ_AFTER_MS)
  const now = useNow()
  const series = history.status === "ready" ? history.points.get(tipRow.key) : undefined
  const buckets = useMemo(
    () => (series ? buildBuckets(series, "day", TIP_DAYS, now) : undefined),
    [series, now],
  )
  const note =
    history.status === "reading"
      ? mt.trendReading
      : history.status === "failed"
        ? mt.trendFailed
        : history.exports === 0
          ? mt.trendEmpty
          : undefined
  return <CardBody row={tipRow} trend={buckets} note={note} />
}
