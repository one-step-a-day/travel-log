// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Link } from "@heroui/react"
import { Check, Copy } from "lucide-react"
import { useEffect, useState } from "react"
import { useTip } from "@/components/Tip"
import { cn } from "@/lib/cn"

const COPIED_MS = 1500

type Props = {
  /** What the link shows and copies. */
  value: string
  /** The tip, and what is announced once copied. */
  label: string
  copiedLabel: string
  className?: string
}

/** Copies `value`; `copied` for a moment after it did. */
function useCopy(value: string) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = () => {
    navigator.clipboard.writeText(value).then(
      () => setCopied(true),
      () => {
        // Nothing to undo: it can be pressed again.
      },
    )
  }
  return { copied, copy }
}

/** The copy icon, a check while `copied`. */
function CopyIcon({ copied, className }: { copied: boolean; className: string }) {
  return (
    <span className={cn("mg-swap", className)}>
      <Copy aria-hidden className={cn("size-full", !copied && "is-shown")} />
      <Check aria-hidden className={cn("size-full text-(--ok)", copied && "is-shown")} />
    </span>
  )
}

/**
 * Text as a link that copies itself, underlined on hover; its copy icon turns
 * to a check for a moment once copied.
 */
export function CopyLink({ value, label, copiedLabel, className }: Props) {
  const { copied, copy } = useCopy(value)
  // On a wrapper: the link passes on only its own props.
  const tip = useTip<HTMLSpanElement>(label)
  return (
    <span {...tip.props} className="inline-flex min-w-0 max-w-full align-bottom">
      <Link
        // What it does too: a line's button may go by the same name.
        aria-label={`${value} ${label}`}
        onPress={copy}
        className={cn(
          "min-w-0 max-w-full text-(--accent-text) underline-offset-3 hover:decoration-current",
          className,
        )}
      >
        <span className="truncate">{value}</span>
        <Link.Icon className={cn("ms-1 size-[0.9em]", copied && "opacity-100")}>
          <CopyIcon copied={copied} className="size-full" />
        </Link.Icon>
      </Link>
      <span aria-live="polite" className="sr-only">
        {copied ? copiedLabel : ""}
      </span>
      {tip.bubble}
    </span>
  )
}

/** An icon button that copies `value`, which the page need not show; the icon turns as the link's. */
export function CopyButton({ value, label, copiedLabel, className }: Props) {
  const { copied, copy } = useCopy(value)
  const tip = useTip<HTMLButtonElement>(label)
  return (
    <>
      <button
        {...tip.props}
        type="button"
        aria-label={label}
        onClick={event => {
          // Not a click on the line it sits in.
          event.stopPropagation()
          copy()
        }}
        className={cn(
          "mg-press flex size-7 flex-none cursor-pointer items-center justify-center rounded-[8px] text-muted transition-colors duration-200 ease-[ease] hover:text-foreground hover:before:bg-default motion-reduce:transition-none",
          className,
        )}
      >
        <CopyIcon copied={copied} className="size-3.5" />
        {tip.bubble}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? copiedLabel : ""}
      </span>
    </>
  )
}
