// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronsDown } from "lucide-react"
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { motionAllowed } from "@/lib/motion"

/** The height the list fades over at the bottom, about a row's. */
const FADE = 44

type Props = {
  /** The box that scrolls, for its owner to put back to the top. */
  box: RefObject<HTMLDivElement | null>
  children: ReactNode
}

/**
 * A card's list, scrolled inside the card: while rows (data-row) lie under its
 * bottom edge it fades out there, and a button says how many and scrolls a page.
 */
export function ScrollList({ box, children }: Props) {
  const content = useRef<HTMLDivElement>(null)
  const [below, setBelow] = useState(0)
  useLayoutEffect(() => {
    const scroller = box.current
    if (!scroller || !content.current || typeof ResizeObserver === "undefined") return
    const count = () => {
      const edge = scroller.getBoundingClientRect().bottom + 2
      const rows = scroller.querySelectorAll("[data-row]")
      setBelow([...rows].filter(row => row.getBoundingClientRect().bottom > edge).length)
    }
    count()
    const observer = new ResizeObserver(count)
    observer.observe(scroller)
    observer.observe(content.current)
    scroller.addEventListener("scroll", count, { passive: true })
    // Rows coming in are a few pixels lower till they settle, which changes no size.
    scroller.addEventListener("transitionend", count)
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", count)
      scroller.removeEventListener("transitionend", count)
    }
  }, [box])
  const page = () => {
    const scroller = box.current
    scroller?.scrollBy({
      top: scroller.clientHeight - FADE,
      behavior: motionAllowed() ? "smooth" : "auto",
    })
  }
  return (
    // The rows are as wide as this box, whatever the scrollbar beside them takes.
    <div className="@container relative min-h-0 flex-1">
      <div
        ref={box}
        className={cn(
          // Positioned, so that what the rows keep for screen readers alone scrolls with them.
          "relative -mr-3 -ml-1 h-full scroll-pb-11 overflow-y-auto overflow-x-hidden pl-1",
          below > 0 && "[mask-image:linear-gradient(black_calc(100%-44px),transparent)]",
        )}
      >
        <div ref={content} className="w-[100cqw]">
          {children}
        </div>
      </div>
      {below > 0 && (
        // For the pointer only: the keyboard and a screen reader go through the rows themselves.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={page}
          className="-translate-x-1/2 absolute bottom-0 left-1/2 flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-border bg-overlay px-2.5 py-0.5 text-[11px] text-muted transition-colors duration-150 ease-(--ease-out-soft) hover:text-foreground motion-reduce:transition-none"
        >
          <ChevronsDown aria-hidden size={12} />
          {text.tasks.more(below)}
        </button>
      )}
    </div>
  )
}
