// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { SubstatHitBadge } from "@/components/SubstatHitBadge"
import { Tip } from "@/components/Tip"
import { formatStat } from "@/domain/builds"
import type { Substat } from "@/domain/good"
import { statName } from "@/domain/names"
import type { Roll } from "@/domain/rolls"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

const t = text.characterDetail

/** Bar heights by tier (70% to 100% of the highest roll); the highest roll is also gold. */
const TIER_HEIGHTS = ["", "h-1", "h-[7px]", "h-2.5", "h-[13px]"]

/** Faint lines inside a bar where each lower tier's bar would end, to count its tier by. */
const TIER_LINES = ["bottom-[3px]", "bottom-[6px]", "bottom-[9px]"]

/** A roll as a bar as tall as its tier, gold for the highest; the starting roll is see-through. */
function Pip({ roll }: { roll: Roll }) {
  return (
    <span
      className={cn(
        "relative w-[5px] flex-none overflow-hidden rounded-[1.5px]",
        TIER_HEIGHTS[roll.tier],
        roll.tier >= 4 ? "bg-(--gold-fg)" : "bg-accent",
        roll.level === 0 && "opacity-50",
      )}
    >
      {TIER_LINES.slice(0, roll.tier - 1).map(line => (
        <span key={line} className={cn("absolute inset-x-0 h-px bg-surface/60", line)} />
      ))}
    </span>
  )
}

type Props = {
  substat: Substat
  pending?: boolean
  /** Its rolls by miao-plugin's count; 0 when it scores nothing. */
  rolls?: number
  /** Its rolls from the export's record, each a pip. */
  history?: Roll[]
  /** How many upgrade rolls hit it. */
  hits?: number
}

/**
 * A substat with a pip for each roll, left to right; one that scores nothing is dimmed.
 * On hover, the level and value of each roll.
 */
export function SubstatRow({ substat, pending, rolls, history, hits }: Props) {
  const name = statName(substat.key)
  const unscored = rolls === 0
  const row = (
    <div
      className={cn(
        "flex h-[21px] min-w-0 items-center gap-2",
        pending || rolls === undefined ? "text-muted" : unscored && "opacity-55",
      )}
    >
      <span className={cn("truncate", pending ? "flex-1" : "w-19 flex-none @min-[210px]:w-27")}>
        {pending ? `${name}${t.pending}` : name}
      </span>
      {!pending && (
        <span aria-hidden className="flex h-[13px] min-w-0 flex-1 items-end gap-0.5">
          {history?.map((roll, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rolls keep their order
            <Pip key={i} roll={roll} />
          ))}
        </span>
      )}
      <span className="tabular flex flex-none items-center gap-1">
        <span className="w-11.5 text-right">{formatStat(substat.key, substat.value)}</span>
        {!pending && (
          <span className="flex w-[15px] flex-none justify-center">
            <SubstatHitBadge hits={hits} />
          </span>
        )}
      </span>
    </div>
  )
  if (pending || rolls === undefined) return row
  const tip = history ? (
    <div className="flex flex-col gap-1 text-[12px]">
      {name}
      {history.map((roll, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: rolls keep their order
          key={i}
          className="grid grid-cols-[32px_8px_36px_auto] items-end gap-2"
        >
          <span className="tabular text-muted">
            {roll.level === 0 ? t.rollStart : t.artifactLevel(roll.level)}
          </span>
          <span className="flex h-[13px] items-end">
            <Pip roll={roll} />
          </span>
          <span className="tabular text-muted">{60 + roll.tier * 10}%</span>
          <span className="tabular text-right">
            {roll.value === undefined ? "" : formatStat(substat.key, roll.value)}
          </span>
        </div>
      ))}
      {unscored && <span className="text-muted">{t.markNone}</span>}
    </div>
  ) : unscored ? (
    `${name} · ${t.markNone}`
  ) : (
    `${name} · ${t.markRolls(rolls.toFixed(1))}`
  )
  return (
    <Tip as="div" content={tip} className="min-w-0">
      {row}
    </Tip>
  )
}
