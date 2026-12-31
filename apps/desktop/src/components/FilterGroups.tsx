// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { FilterChip } from "./FilterChip"
import type { FilterOption } from "./filterOption"
import { fitting, GAP } from "./PickedFilters"

export type FilterGroup = {
  label: string
  options: readonly FilterOption[]
  /** Its icons are on the bar itself in a wide window, this large. One group at most. */
  quick?: "size-5" | "size-6"
  /** Only what is left is listed, and the picked one, which goes once let go if it has none. */
  onlyLeft?: boolean
  /** A few options: it shares a line with the others like it. */
  short?: boolean
  /** For a great many options: one line of those that fit, then this, which lists them all. */
  all?: ReactNode
}

/**
 * The groups in rows, those with a few options side by side; from 1400 px on these stand in a
 * column of their own, right of the others.
 */
export function FilterGroups({ groups }: { groups: readonly FilterGroup[] }) {
  return (
    <div className="flex flex-col gap-2 min-[1400px]:flex-row min-[1400px]:gap-0">
      <div className="flex flex-col gap-2 min-[1400px]:flex-none">
        {groups
          .filter(group => !group.short)
          .map(group => (
            <Group key={group.label} group={group} />
          ))}
      </div>
      <div className="flex min-w-0 flex-wrap content-start gap-x-7 gap-y-2 border-(--separator) min-[1400px]:ml-6 min-[1400px]:border-l min-[1400px]:pl-6">
        {groups
          .filter(group => group.short)
          .map(group => (
            <Group key={group.label} group={group} />
          ))}
      </div>
    </div>
  )
}

/**
 * The groups one under another where one of them is long; only from 1700 px on do those of a
 * single line stand in a column of their own. A grid, so that they are gone through as they stand.
 */
export function LongFilterGroups({ groups }: { groups: readonly FilterGroup[] }) {
  const aside = (group: FilterGroup) => group.short || group.all !== undefined
  return (
    <div className="grid grid-flow-dense gap-y-2 min-[1700px]:grid-cols-[840px_1px_minmax(0,1fr)] min-[1700px]:gap-x-6">
      <span
        aria-hidden
        style={{ gridArea: `1 / 2 / span ${groups.filter(group => !aside(group)).length}` }}
        className="hidden bg-(--separator) min-[1700px]:block"
      />
      {groups.map(group => (
        <Group
          key={group.label}
          group={group}
          className={aside(group) ? "min-[1700px]:col-start-3" : "min-[1700px]:col-start-1"}
        />
      ))}
    </div>
  )
}

function Group({ group, className }: { group: FilterGroup; className?: string }) {
  const own = useRef<HTMLFieldSetElement>(null)
  /** Goes out of sight when let go: the focus it has moves first, to one that stays. */
  const leaving = (option: FilterOption): FilterOption => ({
    ...option,
    onPress: () => {
      const staying = own.current?.querySelectorAll<HTMLElement>(
        "[aria-pressed=false]:not(.invisible), [aria-haspopup]",
      )
      staying?.item(staying.length - 1)?.focus()
      option.onPress()
    },
  })
  return (
    <fieldset ref={own} aria-label={group.label} className={cn("flex min-w-0 gap-2", className)}>
      <span aria-hidden className="min-w-16 flex-none text-[12px] text-muted leading-[30px]">
        {group.label}
      </span>
      {group.all === undefined ? (
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {group.options.map(option => (
            <Option
              key={option.id}
              option={
                group.onlyLeft && option.picked && option.count === 0 ? leaving(option) : option
              }
            />
          ))}
        </div>
      ) : (
        <OneLine options={group.options} leaving={leaving}>
          {group.all}
        </OneLine>
      )}
    </fieldset>
  )
}

type OptionProps = {
  option: FilterOption
  /** Its icon is a picture with a ground of its own: larger, and closer to the edge. */
  picture?: boolean
  className?: string
}

function Option({ option, picture, className }: OptionProps) {
  const { label, icon, count, picked, onPress } = option
  return (
    <FilterChip
      pressed={picked}
      onPress={onPress}
      size="sm"
      className={cn(
        "h-[30px] gap-[5px] whitespace-nowrap pr-2.5 pl-2 transition-[color,opacity]",
        count === 0 && !picked && "opacity-45",
        className,
      )}
    >
      {icon && (
        <span
          aria-hidden
          className={cn("flex flex-none", picture ? "-ml-1 size-[22px]" : "size-[18px]")}
        >
          {icon}
        </span>
      )}
      {label}
      <span
        className={cn(
          "tabular font-normal text-[11px]",
          picked ? "text-accent-foreground/80" : "text-muted",
        )}
      >
        {formatNumber(count)}
      </span>
    </FilterChip>
  )
}

type OneLineProps = {
  options: readonly FilterOption[]
  /** For the picked one when it is there only for being picked. */
  leaving: (option: FilterOption) => FilterOption
  children: ReactNode
}

/** As many options as fit in the line, and the picked one after them when it is further on. */
function OneLine({ options, leaving, children }: OneLineProps) {
  const line = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(options.length)
  const picked = options.findIndex(option => option.picked)
  const names = options.map(({ label, count }) => `${label} ${count}`).join("\n")
  // biome-ignore lint/correctness/useExhaustiveDependencies: measures again for other options
  useLayoutEffect(() => {
    const box = line.current
    if (!box) return
    const measure = () => {
      const widths = [...box.children].map(child =>
        child instanceof HTMLElement ? child.offsetWidth : 0,
      )
      const room = box.clientWidth - (widths.pop() ?? 0) - GAP
      setShown(lineup(widths, room, picked))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [names, picked])
  return (
    <div ref={line} className="relative flex min-w-0 flex-1 gap-1.5 overflow-x-clip">
      {options.map((option, index) => (
        <Option
          key={option.id}
          option={
            index === picked && (index >= shown || option.count === 0) ? leaving(option) : option
          }
          picture
          className={cn(
            // The line is cut off at its ends.
            "flex-none focus-visible:-outline-offset-2",
            // Out of the line but still measured, for when there is room again.
            index >= shown && index !== picked && "invisible absolute",
          )}
        />
      ))}
      {children}
    </div>
  )
}

/** How many of the first options fit in the room, that of the picked one kept when it is not among them. */
export function lineup(widths: readonly number[], room: number, picked: number) {
  // What comes after them, and the gap before it, is not in the room.
  const within = (room: number) => fitting(widths, room, -GAP).shown
  const own = widths[picked]
  const shown = within(room)
  return own === undefined || picked < shown ? shown : within(room - own - GAP)
}
