// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { CircleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/cn"
import { useTip } from "./Tip"

type Props = {
  /** What the note says; it opens while the pointer is on the mark, or once the mark is clicked. */
  note: ReactNode
  className?: string
}

/** A note behind an exclamation mark: a hover or a click opens it, never a line of text on the page. */
export function NoteTip({ note, className }: Props) {
  const { props, bubble } = useTip<HTMLButtonElement>(note, undefined, { click: true })
  return (
    <button
      type="button"
      aria-label={typeof note === "string" ? note : undefined}
      className={cn(
        "flex flex-none cursor-help items-center rounded-full text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      <CircleAlert aria-hidden className="size-4" />
      {bubble}
    </button>
  )
}
