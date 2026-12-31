// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { shareFill } from "@/components/ShareBar"
import { Tip } from "@/components/Tip"
import { statShort } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { countText, type RollRow, rollShares, sumRolls } from "./rolls"

const t = text.characterDetail

/** The rolls worth nothing. */
export const REST = "bg-(--field-border) [.dark_&]:bg-surface-tertiary"

/** Of all the rolls, how many count, as one bar of the stats they are of. */
export function EffectiveRolls({ rows }: { rows: readonly RollRow[] }) {
  const total = sumRolls(rows)
  const { shares, rest } = rollShares(rows)
  const parts = [
    ...shares.map(({ key, amount }) => ({
      key,
      name: statShort(key),
      amount,
      fill: shareFill(key),
    })),
    ...(rest >= 0.05 ? [{ key: "rest", name: t.markNone, amount: rest, fill: undefined }] : []),
  ]
  return (
    <div className="flex flex-col gap-1.5 border-(--separator) border-t pt-2.5">
      <p className="tabular flex items-baseline gap-1.5 font-semibold text-[13px]">
        {t.rollsEffective}
        <span>{total.effective.toFixed(1)}</span>
        <span className="font-normal text-[12px] text-muted">{t.rollsOf(countText(total))}</span>
      </p>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {parts.map(({ key, name, amount, fill }) => (
          <Tip
            key={key}
            content={`${name} ${amount.toFixed(1)}`}
            className={cn("min-w-0.5 basis-0", !fill && REST)}
            style={{ flexGrow: amount, background: fill }}
          >
            {null}
          </Tip>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        {parts.map(({ key, name, amount, fill }) => (
          <li key={key} className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-[2px]",
                !fill && [REST, "shadow-[inset_0_0_0_1px_var(--muted)]"],
              )}
              style={{ background: fill }}
            />
            {name}
            <span className="tabular text-foreground">{amount.toFixed(1)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
