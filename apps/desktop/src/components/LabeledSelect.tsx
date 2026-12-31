// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Header, ListBox, Select } from "@heroui/react"
import { ChevronDown } from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"
import { cn } from "@/lib/cn"
import { motionAllowed } from "@/lib/motion"
import { usePickHold } from "@/lib/usePickHold"
import { TickMark } from "./CheckboxField"
import { MenuHighlight } from "./MenuHighlight"
import { Tip } from "./Tip"

/** How long a select's old value takes to leave (controls.css). */
const VALUE_LEAVE_MS = 400

export type SelectOption = {
  value: string
  label: string
  /**
   * What the frame shows once picked, and what the row answers to, when the
   * row's own label does not name it: a row grouped under a date carries its
   * time alone, and the heading is gone once the list closes.
   */
  frame?: string
  /**
   * Shown before the label in the list and, when picked, in the trigger. It
   * fills a rounded box of 24 px in the list and 22 px in the trigger, so give
   * it size-full. Options without one keep the space in the list when others
   * have one, so the labels line up.
   */
  icon?: ReactNode
  /** Muted text at the end of the row, such as a count. */
  hint?: string
  /**
   * A short state word worn as a pill, both in the list and in the trigger once
   * picked. Unlike `hint` it is not a count: it says what the value *is*, so the
   * reader keeps seeing it after the list closes.
   */
  badge?: string
  /** The heading of the section the option is listed under; options of one group go together. */
  group?: string
  /** Shown on hovering the option, such as a larger icon. */
  tip?: ReactNode
}

type Props = {
  label: string
  /** Shown in the frame instead of the label, which still names the select; false for nothing. */
  mark?: ReactNode
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  /** Told whenever the list opens or closes, such as to reload what it lists. */
  onOpenChange?: (open: boolean) => void
  isDisabled?: boolean
  /**
   * The list exactly as wide as the frame, long labels cut short, for selects lined up in a grid.
   * Otherwise a long label widens it past the frame, and it moves left once measured.
   */
  fitList?: boolean
  /** 36 high in a toolbar; "s" is 28, for a form in a card. */
  size?: "md" | "s"
  /** Shown in place of the label and the value, on a dashed chip at the end of a row of filters. */
  chip?: string
  /** A fixed width, for options of very different lengths: the select would change size with each pick. */
  className?: string
  /**
   * How a group's heading is drawn. The default is a muted caption, for a
   * heading that only sorts the rows under it; pass a stronger one when the
   * heading carries what the rows leave out, as a date does above its times.
   */
  groupClassName?: string
}

/**
 * A select with its muted label inside the same frame, as in "Sort [Level v]".
 * HeroUI's, not the native one, whose list ignores the theme and the glass.
 */
export function LabeledSelect({
  label,
  mark,
  value,
  options,
  onChange,
  onOpenChange,
  isDisabled,
  fitList = false,
  size = "md",
  chip,
  className,
  groupClassName,
}: Props) {
  const picked = options.find(option => option.value === value)
  const hold = usePickHold()
  return (
    <Select
      aria-label={chip ?? label}
      isDisabled={isDisabled}
      value={value}
      isOpen={hold.isOpen}
      onOpenChange={open => {
        hold.onOpenChange(open)
        onOpenChange?.(open)
      }}
      onChange={key => {
        if (key === null) return
        hold.pick()
        onChange(String(key))
      }}
      className={cn("group", className)}
    >
      <Select.Trigger
        className={cn(
          "items-center gap-1.5 rounded-[8px] py-0 pr-2 pl-2.5 text-[13px] shadow-none group-data-open:border-(--accent)",
          size === "s" ? "h-7 min-h-7" : "h-9",
          chip &&
            "h-[30px] min-h-[30px] whitespace-nowrap rounded-full border-border border-dashed bg-transparent text-[12px] text-muted",
        )}
      >
        {chip ?? (
          <>
            {mark ?? <span className="text-muted">{label}</span>}
            {picked?.icon && (
              <span className="flex size-[22px] flex-none overflow-hidden rounded-[6px]">
                {picked.icon}
              </span>
            )}
            {/* Only the label: by default the value repeats the whole row, hint included. */}
            <Select.Value className="min-w-0 flex-1 text-left text-[13px] text-foreground">
              <SwapValue value={picked?.frame ?? picked?.label ?? ""} />
            </Select.Value>
            {/* The picked row's badge, so what the list told the reader stays readable
                after the list closes: it says what the value is, not a count. */}
            {picked?.badge !== undefined && (
              <span className="flex-none rounded-full bg-(--accent-soft) px-1.5 py-px text-[11px] leading-snug font-medium whitespace-nowrap text-(--accent-text)">
                {picked.badge}
              </span>
            )}
          </>
        )}
        <ChevronDown
          aria-hidden
          className="mg-chev size-3.5 flex-none text-muted group-data-open:rotate-180"
        />
      </Select.Trigger>
      <Select.Popover
        placement="bottom end"
        offset={6}
        maxHeight={360}
        className={cn(
          "pop pop--menu",
          fitList ? "w-(--trigger-width)" : "min-w-[max(9rem,var(--trigger-width))]",
        )}
      >
        <MenuHighlight />
        <OptionList options={options} groupClassName={groupClassName} />
      </Select.Popover>
    </Select>
  )
}

/**
 * A select list's options, with their icons, hints and tips; grouped ones in sections, in the
 * order their groups first come, after the ungrouped.
 */
function OptionList({
  options,
  groupClassName,
}: {
  options: readonly SelectOption[]
  groupClassName?: string
}) {
  const icons = options.some(option => option.icon)
  const row = (option: SelectOption) => (
    <ListBox.Item
      key={option.value}
      id={option.value}
      textValue={option.frame ?? option.label}
      className="gap-2 rounded-[6px] text-[13px]"
    >
      <Tip content={option.tip} className="flex min-w-0 flex-1 items-center gap-2">
        {option.icon ? (
          <span className="flex size-6 flex-none overflow-hidden rounded-[6px]">{option.icon}</span>
        ) : (
          icons && <span aria-hidden className="size-6 flex-none" />
        )}
        <span className="min-w-0 flex-1 truncate">{option.label}</span>
      </Tip>
      {option.badge && (
        // The same pill the trigger wears once picked, so a reader learns
        // the mark in the list and keeps reading it in the frame.
        <span className="flex-none rounded-full bg-(--accent-soft) px-1.5 py-px text-[11px] leading-snug font-medium whitespace-nowrap text-(--accent-text)">
          {option.badge}
        </span>
      )}
      {option.hint && (
        <span className="flex-none text-[12px] text-muted tabular">{option.hint}</span>
      )}
      <OptionTick />
    </ListBox.Item>
  )
  const groups = [...new Set(options.flatMap(option => (option.group ? [option.group] : [])))]
  return (
    <ListBox>
      {groups.length === 0
        ? options.map(row)
        : [
            ...options.filter(option => !option.group).map(row),
            ...groups.map(group => (
              <ListBox.Section key={group} id={group}>
                <Header
                  className={cn(
                    "px-2 pt-2 pb-1 font-normal text-[12px] text-muted",
                    groupClassName,
                  )}
                >
                  {group}
                </Header>
                {options.filter(option => option.group === group).map(row)}
              </ListBox.Section>
            )),
          ]}
    </ListBox>
  )
}

/** A select list's tick, drawn on the picked option. */
export function OptionTick() {
  return (
    <ListBox.ItemIndicator>
      <TickMark className="size-4 [stroke-width:2]" />
    </ListBox.ItemIndicator>
  )
}

type Slot = { text: string; key: number }

/**
 * A select's shown value. A new one rises in as the old one leaves upwards,
 * out of the layout so the trigger fits the new one at once; with motion off
 * it is just replaced.
 */
export function SwapValue({ value }: { value: string }) {
  const [shown, setShown] = useState<{ now: Slot; old: Slot | null }>({
    now: { text: value, key: 0 },
    old: null,
  })
  if (shown.now.text !== value) {
    const now = { text: value, key: shown.now.key + 1 }
    setShown({ now, old: motionAllowed() ? shown.now : null })
  }
  useEffect(() => {
    if (!shown.old) return
    const timer = setTimeout(() => setShown(s => ({ ...s, old: null })), VALUE_LEAVE_MS)
    return () => clearTimeout(timer)
  }, [shown.old])
  // Entering only while the old one leaves: a page shown again would replay it.
  return (
    <span className="mg-vals max-w-full">
      <Tip
        key={shown.now.key}
        whenCut
        content={shown.now.text}
        className={cn("truncate", shown.old && "is-entering")}
      >
        {shown.now.text}
      </Tip>
      {shown.old && (
        <span key={shown.old.key} aria-hidden className="is-leaving truncate">
          {shown.old.text}
        </span>
      )}
    </span>
  )
}
