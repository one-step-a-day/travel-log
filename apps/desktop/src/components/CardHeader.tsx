// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/cn"

type Props = {
  title: string
  /** In a tinted box before the title: the accent's color, or gold for wishes. */
  icon?: LucideIcon
  tone?: keyof typeof TONES
  /** Beside the title. */
  lead?: ReactNode
  /** On the right: a note on the data, or the card's buttons. */
  children?: ReactNode
}

const TONES = {
  accent: "bg-(--accent-soft) text-(--accent-text)",
  gold: "bg-(--gold-bg) text-(--gold-fg)",
}

/**
 * A card's one header line, as tall on every card so the titles of cards side
 * by side line up: the title, what goes with it, and on the right a note or
 * buttons. Nothing but the to-do card's tabs, where they do not fit beside its title, goes on a
 * line of its own under the title.
 */
export function CardHeader({ title, icon: Icon, tone = "accent", lead, children }: Props) {
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2 pb-1.5">
      <h2 className="flex items-center gap-2 font-semibold text-[16px]">
        {Icon && (
          <span
            className={cn("grid size-6 flex-none place-items-center rounded-[6px]", TONES[tone])}
          >
            <Icon aria-hidden size={14} />
          </span>
        )}
        {title}
      </h2>
      {lead}
      {children && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div>
      )}
    </div>
  )
}
