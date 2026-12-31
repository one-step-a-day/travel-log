// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { cn } from "@/lib/cn"

const TONES = {
  accent: "bg-(--bar-fill)",
  gold: "bg-(--gold-fill)",
  muted: "bg-muted",
  ok: "bg-(--ok)",
  warn: "bg-(--warn)",
} as const

type Props = {
  /** 0 to 1; values outside are clamped. */
  value: number
  tone?: keyof typeof TONES
  /** A CSS color for the fill, in the tone's place. */
  color?: string
  /** Its track is fainter in the dark theme: for thin bars, many beside each other. */
  faint?: boolean
  /** Sets the height, 6 px unless given. */
  className?: string
}

/**
 * A rounded progress bar. The groove and the default fill have bar tokens of
 * their own (defaulting to the field border and the accent) so each theme can
 * keep the filled part clearly apart from the empty part.
 */
export function Bar({ value, tone = "accent", color, faint, className }: Props) {
  const width = `${Math.min(Math.max(value, 0), 1) * 100}%`
  return (
    <span
      aria-hidden
      className={cn(
        "block h-1.5 overflow-hidden rounded-full bg-(--bar-track)",
        faint && "[.dark_&]:bg-surface-secondary",
        className,
      )}
    >
      <span
        className={cn("block h-full rounded-full", !color && TONES[tone])}
        style={{ width, background: color }}
      />
    </span>
  )
}
