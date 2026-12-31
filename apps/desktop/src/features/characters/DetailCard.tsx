// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { CARD_CLICK, Panel } from "@/components/Panel"
import { cn } from "@/lib/cn"

type Props = {
  title: string
  /** Beside the title. */
  lead?: ReactNode
  /** At the header's right end: a note, or the card's button. */
  aside?: ReactNode
  /** For a card that leads somewhere as a whole; `aside` holds the button the keyboard gets to. */
  onPress?: () => void
  className?: string
  children: ReactNode
}

/** A card of the character details, denser than a page's cards: a whole tab fits in the window. */
export function DetailCard({ title, lead, aside, onPress, className, children }: Props) {
  return (
    <Panel
      aria-label={title}
      onClick={onPress}
      className={cn(
        "gap-0 soft-14 px-3.5 py-2.5",
        onPress && [
          CARD_CLICK,
          "has-focus-visible:outline-2 has-focus-visible:outline-(--focus) has-focus-visible:outline-offset-2",
        ],
        className,
      )}
    >
      <div className="mb-1.5 flex min-h-6 flex-wrap items-center gap-x-2 text-[12px] text-muted">
        <h2 className="flex-none font-semibold text-[13px] text-foreground">{title}</h2>
        {lead}
        {aside && <div className="ml-auto flex flex-none items-center gap-2">{aside}</div>}
      </div>
      {children}
    </Panel>
  )
}
