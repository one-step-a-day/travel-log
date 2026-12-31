// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { X } from "lucide-react"
import { useLayoutEffect, useRef, useState } from "react"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import type { FilterOption } from "./filterOption"

const t = text.filters

/** Between two picked ones on the bar, and what "+N" after them takes. */
export const GAP = 6
const MORE = 36

/**
 * How many of the picked ones fit in a line `room` wide, "+N", `more` wide, included when some do
 * not. One with no width is not drawn at all and takes no part.
 */
export function fitting(widths: readonly number[], room: number, more = MORE) {
  const drawn = widths.filter(width => width > 0)
  const span = (count: number) =>
    drawn.slice(0, count).reduce((sum, width) => sum + width + GAP, 0) - GAP
  let shown = drawn.length
  if (span(shown) > room) while (shown > 0 && span(shown) + GAP + more > room) shown--
  return { shown, more: drawn.length - shown }
}

type Props = {
  options: readonly (FilterOption & { group: string; quick: boolean })[]
  /** The one pressed is gone, and the focus with it. */
  onRemoved: () => void
}

/**
 * What a filter bar has picked, each with an × that lets it go; those that do not fit become "+N". The quick
 * group's is lit among its icons instead where those show.
 */
export function PickedFilters({ options, onRemoved }: Props) {
  const line = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ shown: options.length, more: 0 })
  const names = options.map(({ group, label, token }) => `${group} ${token ?? label}`).join("\n")
  // biome-ignore lint/correctness/useExhaustiveDependencies: measures again when others are picked
  useLayoutEffect(() => {
    const box = line.current
    if (!box) return
    const measure = () => {
      const items = [...box.querySelectorAll<HTMLElement>("[data-picked]")]
      const next = fitting(
        items.map(item => item.offsetWidth),
        box.clientWidth,
      )
      setFit(last => (last.shown === next.shown && last.more === next.more ? last : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [names])
  // The quick group comes first and is not drawn where its icons show, so count from the end.
  const cut = options.length - fit.more
  return (
    <div
      ref={line}
      className="pointer-events-none relative flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-hidden"
    >
      {options.map(({ id, group, label, token, icon, quick, onPress }, index) => (
        <button
          key={`${group} ${id}`}
          data-picked
          type="button"
          aria-label={t.remove(token ?? label)}
          onClick={() => {
            onPress()
            onRemoved()
          }}
          className={cn(
            "pointer-events-auto flex h-6 flex-none cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-(--accent-soft) pr-1.5 pl-2 text-(--accent-text) text-[12px] transition-colors duration-150 hover:text-foreground motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:-outline-offset-2",
            quick && "min-[1200px]:hidden",
            // Out of the line but still measured, for when there is room again.
            index >= cut && "invisible absolute",
          )}
        >
          {/* A name of its own says it all. */}
          {icon && token === undefined && (
            <span aria-hidden className="flex size-4 flex-none">
              {icon}
            </span>
          )}
          {token ?? label}
          <X aria-hidden size={12} className="flex-none" />
        </button>
      ))}
      {fit.more > 0 && (
        <span className="tabular flex h-6 flex-none items-center rounded-full bg-(--accent-soft) px-2 text-(--accent-text) text-[12px]">
          {t.more(fit.more)}
        </span>
      )}
    </div>
  )
}
