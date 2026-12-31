// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Tip } from "@/components/Tip"
import { elementOf } from "@/domain/builds"
import type { Share, ShareKey } from "@/domain/gearShares"
import { statShort } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

const t = text.shares

/** Every part's color, in the order the parts are drawn. */
const FILLS: Record<ShareKey, string> = {
  base: "var(--stat-base)",
  hp: "var(--stat-hp)",
  atk: "var(--stat-atk)",
  def: "var(--stat-def)",
  eleMas: "var(--stat-mastery)",
  critRate_: "var(--stat-crit-rate)",
  critDMG_: "var(--stat-crit-dmg)",
  elemental: "var(--stat-bonus)",
  otherElement: "var(--stat-bonus)",
  physical_dmg_: "var(--stat-physical)",
  heal_: "var(--stat-heal)",
  enerRech_: "var(--stat-recharge)",
  sets: "var(--stat-sets)",
}
/** The color of the text on a part, where it is not the usual dark one. */
const INKS: Partial<Record<ShareKey, string>> = {
  base: "text-foreground",
  def: "text-white",
  physical_dmg_: "text-white",
  heal_: "text-(--stat-heal-ink)",
  sets: "text-white",
}
const ORDER = Object.keys(FILLS)
const byOrder = (a: Share, b: Share) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)
/** A part smaller than this is not worth a mark. */
const LEAST = 0.0005

export const shareFill = (key: ShareKey) => FILLS[key]

/** What a part is called: a stat by its short name, DMG Bonus by the character's element. */
export function shareName(key: ShareKey, characterKey: string) {
  if (key === "base" || key === "otherElement" || key === "sets") return t[key]
  return statShort(key === "elemental" ? `${elementOf(characterKey)}_dmg_` : key, true)
}

/** A part as it is drawn: `share` of the whole, 0 to 1. */
export type SharePart = Share & { name: string; share: number }

/** The parts worth a mark, in the order they are drawn; none of a number that is 0. */
export function shareParts(shares: readonly Share[], characterKey: string): SharePart[] {
  const whole = shares.reduce((sum, { amount }) => sum + amount, 0)
  if (whole <= 0) return []
  return shares
    .map(({ key, amount }) => ({
      key,
      amount,
      name: shareName(key, characterKey),
      share: amount / whole,
    }))
    .filter(({ share }) => share > LEAST)
    .sort(byOrder)
}

const percent = (share: number, digits = 0) => `${(share * 100).toFixed(digits)}%`

type BarProps = {
  parts: readonly SharePart[]
  /** What the parts make up, for screen readers. */
  label: string
  amountText: (amount: number) => string
  /** Whether each part says its share, where that fits. */
  showShares?: boolean
  /** Sets the height, 22 px unless given. */
  className?: string
}

/** A number as one bar of its parts, each telling its name, amount and share under the pointer. */
export function ShareBar({ parts, label, amountText, showShares = false, className }: BarProps) {
  return (
    <ul aria-label={label} className={cn("flex h-[22px] min-w-0 gap-0.5", className)}>
      {parts.map(({ key, name, amount, share }) => {
        const line = t.part(name, amountText(amount), percent(share, 1))
        return (
          <Tip
            key={key}
            as="li"
            content={line}
            // The share wraps out of sight below the empty strut where it does not fit.
            className={cn(
              "relative flex min-w-0.5 basis-0 flex-wrap content-start justify-center overflow-hidden rounded-[2px]",
              "before:h-full before:w-0 first:rounded-l-[5px] last:rounded-r-[5px]",
              INKS[key] ?? "text-(--stat-ink)",
            )}
            style={{ flexGrow: share * 100, background: FILLS[key] }}
          >
            {showShares && (
              <span
                aria-hidden
                className="tabular whitespace-nowrap px-1 font-semibold text-[11px] leading-[22px]"
              >
                {percent(share)}
              </span>
            )}
            <span className="sr-only">{line}</span>
          </Tip>
        )
      })}
    </ul>
  )
}

type LegendProps = {
  /** Those of one bar, or of several on one scale: each is named once. */
  parts: readonly SharePart[]
  /** Whether each name has its share at the end of its cell. */
  showShares?: boolean
  className?: string
}

/** The names of a bar's parts by their colors; the bar says the same to screen readers. */
export function ShareLegend({ parts, showShares = false, className }: LegendProps) {
  const each = [...new Map(parts.map(part => [part.key, part])).values()].sort(byOrder)
  return (
    <div
      aria-hidden
      className={cn("flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted", className)}
    >
      {each.map(({ key, name, share }) => (
        <span key={key} className="flex items-center gap-1.5 whitespace-nowrap">
          <span
            className="size-[9px] flex-none rounded-[2px] shadow-[inset_0_0_0_1px_var(--stat-ring)]"
            style={{ background: FILLS[key] }}
          />
          {name}
          {showShares && (
            <span className="tabular ml-auto text-foreground">
              {share < 0.005 ? "<1%" : percent(share)}
            </span>
          )}
        </span>
      ))}
    </div>
  )
}
