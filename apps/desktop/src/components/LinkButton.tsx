// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/cn"

type Props = {
  label: string
  onPress: () => void
  arrow?: boolean
  /** Hides the words where only the arrow fits; the button keeps its name. */
  labelClassName?: string
}

/**
 * "label ›" in accent text, at a card's top right, opening the page with the rest. Without the
 * arrow it toggles in place (show all / fewer).
 */
export function LinkButton({ label, onPress, arrow = true, labelClassName }: Props) {
  return (
    <Button
      variant="ghost"
      aria-label={labelClassName && label}
      onPress={onPress}
      className={cn("btn-s min-w-0 flex-none gap-0.5 text-(--accent-text)", arrow && "pr-1.5")}
    >
      {labelClassName ? <span className={labelClassName}>{label}</span> : label}
      {/* Sized by class: the button sets its icons to 16 px. */}
      {arrow && <ChevronRight aria-hidden className="size-3.5" />}
    </Button>
  )
}
