// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; no upstream page is touched.

import { Delta } from "@/components/Delta"
import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { cn } from "@/lib/cn"
import { formatNumber, signedDelta } from "@/lib/format"
import { type BagStatRow, showsDelta } from "./compare"

/**
 * One material: its icon, name and the count it holds.
 *
 * The change is drawn only when the page is asked for changes. With the box
 * clear the page is a plain inventory — what is in the bag — and a `+100` on
 * every card would be comparing against nothing the reader asked about. With
 * the box ticked the page is a change report and the figure is the point.
 */
export function BagStatCard({ row, showDelta }: { row: BagStatRow; showDelta: boolean }) {
  const { name, icon, rarity, end, delta } = row
  return (
    <li className="glass flex min-w-0 items-center gap-3 rounded-[12px] border border-border bg-surface px-3 py-2.5 [contain-intrinsic-size:auto_64px] [content-visibility:auto]">
      <span aria-hidden className="contents">
        <GameIcon
          icon={icon}
          label={name}
          className={cn("size-10 rounded-[10px] text-[16px]", iconTone(rarity))}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-[13px] leading-snug">{name}</span>
        <span className="tabular flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
          <span className="font-semibold text-[16px]">{formatNumber(end)}</span>
          {showsDelta(row, showDelta) && (
            <Delta signed={signedDelta(delta)} className="text-[12px]" />
          )}
        </span>
      </div>
    </li>
  )
}
