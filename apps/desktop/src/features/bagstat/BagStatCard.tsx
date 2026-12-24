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
import type { BagStatRow } from "./compare"

const mt = text.materials
/** How long a tip stays open before it reads, and the days its line covers. */
const READ_AFTER_MS = 150
const TIP_DAYS = 30

type Props = {
  row: BagStatRow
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
 * One material drawn as a square tile like the materials page's: its icon on
 * its rarity's colors, then its name, then the count it holds at the span's end
 * with the span's change beside it whenever it moved, whichever way the
 * only-changed box is set. Opens its history trend when pressed, shows the
 * last 30 days on hover, with a pin on hover that stays on a pinned one.
 */
export function BagStatCard({ row, pinned, onOpen, onPin }: Props) {
  const { key, name, icon, rarity, end, delta } = row
  const tipRow = useMemo(() => spanRowOf(row), [row])
  const tip = useTip<HTMLButtonElement>(<CardTip tipRow={tipRow} />, "w-[240px] gap-2 py-2", {
    side: true,
  })
  return (
    <li
      data-glide
      className="group relative min-w-0 [contain-intrinsic-size:auto_150px] [content-visibility:auto]"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        {...tip.props}
        onClick={() => onOpen(key)}
        className={cn(
          "flex w-full flex-col items-center gap-0.5 rounded-[12px] border border-transparent p-1",
          CARD_CLICK,
          "focus-visible:-outline-offset-2",
        )}
      >
        <span aria-hidden className="w-full">
          <GameIcon
            icon={icon}
            label={name}
            className={cn("aspect-square w-full rounded-[8px] text-[20px]", iconTone(rarity))}
          />
        </span>
        {/* Captions on a paper wash (v12.9): the Paimon watermark never sits under 12px type. */}
        <span className="bag-tile-meta">
          <span className="flex min-h-[32px] w-full items-center justify-center">
            <span className="line-clamp-2 w-full break-words text-center text-[12px] text-foreground leading-[1.3]">
              {name}
            </span>
          </span>
          <span className="tabular flex max-w-full flex-wrap items-baseline justify-center gap-x-1 whitespace-nowrap">
            <span className="font-semibold text-[13px]">{formatNumber(end)}</span>
            {delta !== 0 && <Delta signed={signedDelta(delta)} className="text-[12px]" />}
          </span>
        </span>
        {tip.bubble}
      </button>
      {pinned !== null && (
        <PinButton
          pinned={pinned}
          onPress={() => onPin(key)}
          className="top-[5px] right-[5px]"
          tone={cn(
            // A slate scrim keeps the pin readable on any rarity colour without touching the icon art.
            "[--button-bg:rgb(23_32_44/0.46)] [--button-bg-hover:rgb(23_32_44/0.68)] [--button-bg-pressed:rgb(23_32_44/0.78)]",
            pinned ? "text-white" : "text-white/90 hover:text-white",
          )}
        />
      )}
    </li>
  )
}

/** Mounted only while the tip is open, so sweeping the pointer over tiles reads none of them. */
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
