// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { FilterChip } from "./FilterChip"
import { type FilterGroup, FilterGroups, LongFilterGroups } from "./FilterGroups"
import { PickedFilters } from "./PickedFilters"
import { ShownCount } from "./ShownCount"

const t = text.filters

type Props = {
  groups: readonly FilterGroup[]
  /** One of the groups is too long to have others beside it: see LongFilterGroups. */
  long?: boolean
  /** How the choices work, under them, where it is not as everywhere. */
  hint?: string
  shown: number
  total: number
  /** Reads out the count, as in "Showing 3 / 20". */
  format: (shown: string, total: string) => string
  /** The search box holds text, which clearing empties too. */
  searched: boolean
  onClear: () => void
  /** The rest of the toolbar, right of the bar. */
  children: ReactNode
}

/**
 * A list's toolbar: a line with what the list is filtered by, then the other controls. Pressing
 * the line opens every choice in a block over the list, which so stays where it is; the line
 * again, Esc, and the pointer or the focus going elsewhere close it, picking does not.
 */
export function FilterBar({
  groups,
  long = false,
  hint,
  shown,
  total,
  format,
  searched,
  onClear,
  children,
}: Props) {
  const [open, setOpen] = useState(false)
  const own = useRef<HTMLFieldSetElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (listOpen(own.current)) return
      if (e.target instanceof Node && !own.current?.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      setOpen(false)
      toggle.current?.focus()
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])
  const quick = groups.find(group => group.quick)
  const picked = groups.flatMap(group =>
    group.options
      .filter(option => option.picked)
      .map(option => ({ ...option, group: group.label, quick: group === quick })),
  )
  const clearable = picked.length > 0 || searched
  return (
    <div className="relative flex flex-wrap items-center gap-3">
      <fieldset
        ref={own}
        aria-label={text.gear.rail.filter}
        className="contents"
        onBlur={e => {
          const { currentTarget, relatedTarget } = e
          if (listOpen(currentTarget)) return
          if (relatedTarget && !currentTarget.contains(relatedTarget)) setOpen(false)
        }}
      >
        <div
          className={cn(
            "relative flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-[8px] border bg-(--field-background) px-2.5 text-[13px] transition-colors duration-200 ease-[ease] motion-reduce:transition-none",
            open
              ? "border-accent shadow-[0_0_0_1px_var(--accent)]"
              : "border-(--field-border) hover:border-(--field-hover)",
          )}
        >
          {/* It covers the whole line, under the icons and those picked, which are buttons too. */}
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex flex-none cursor-pointer items-center gap-1.5 text-muted outline-none after:absolute after:-inset-px after:rounded-[8px] focus-visible:after:outline-2 focus-visible:after:outline-(--focus) focus-visible:after:outline-offset-2"
          >
            <SlidersHorizontal aria-hidden size={15} />
            {text.gear.rail.filter}
          </button>
          {quick && <Quick group={quick} />}
          <PickedFilters options={picked} onRemoved={() => toggle.current?.focus()} />
          <span className="sr-only">{format(formatNumber(shown), formatNumber(total))}</span>
          <span aria-hidden className="flex flex-none">
            <ShownCount shown={shown} total={total} format={t.shown} />
          </span>
          <ChevronDown
            aria-hidden
            className={cn("mg-chev size-3.5 flex-none text-muted", open && "rotate-180")}
          />
        </div>
        <div
          className={cn(
            "absolute inset-x-0 top-full z-20 mt-1.5 flex origin-top flex-col gap-2 soft-12 border border-border bg-overlay px-3.5 py-3 shadow-(--pop-shadow) transition-[opacity,scale,visibility] duration-200 ease-(--mg-ease-soft) motion-reduce:transition-none",
            !open && "pointer-events-none invisible scale-95 opacity-0",
          )}
        >
          {long ? <LongFilterGroups groups={groups} /> : <FilterGroups groups={groups} />}
          <div className="flex items-center gap-3 border-(--separator) border-t pt-2 text-[12px] text-muted">
            <span
              className={cn(
                "flex-none",
                hint && picked.length > 0 && "font-semibold text-foreground",
              )}
            >
              {picked.length > 0 ? t.pickedCount(picked.length) : t.unfiltered}
            </span>
            <span className="min-w-0 flex-1">{hint}</span>
            <button
              type="button"
              // Out of reach, not gone: the focus it had would be lost.
              aria-disabled={!clearable || undefined}
              tabIndex={clearable ? undefined : -1}
              onClick={onClear}
              className={cn(
                "flex cursor-pointer items-center gap-1 -my-0.5 rounded-[6px] px-1.5 py-0.5 transition-[color,opacity] duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-(--focus) motion-reduce:transition-none",
                !clearable && "pointer-events-none opacity-0",
              )}
            >
              <RotateCcw aria-hidden size={13} />
              {text.gear.rail.clear}
            </button>
          </div>
        </div>
      </fieldset>
      {/* As one: when there is no room beside the bar, they go under it together. */}
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/** Whether a list of one of the groups is open: outside the block, though what happens there is not. */
function listOpen(block: Element | null) {
  return block?.querySelector('[aria-haspopup][aria-expanded="true"]') != null
}

/** A group's icons on the bar, from 1200 px on: a press filters without opening the block. */
function Quick({ group }: { group: FilterGroup }) {
  return (
    <fieldset
      aria-label={group.label}
      className="relative hidden flex-none gap-0.5 border-(--separator) border-x px-2 min-[1200px]:flex"
    >
      {group.options.map(({ id, label, icon, picked, onPress }) => (
        <FilterChip
          key={id}
          pressed={picked}
          onPress={onPress}
          label={label}
          size="s"
          selected="text-accent-foreground before:bg-accent"
          className={cn("size-7 flex-none justify-center px-0", !picked && "text-foreground")}
        >
          <span aria-hidden className={cn("flex flex-none", group.quick)}>
            {icon}
          </span>
        </FilterChip>
      ))}
    </fieldset>
  )
}
