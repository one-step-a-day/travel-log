// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button, Popover } from "@heroui/react"
import { type ReactNode, useState } from "react"
import { ElementFilter } from "@/components/ElementFilter"
import { EmptyLine } from "@/components/EmptyState"
import { SearchBox } from "@/components/SearchBox"
import { Tip } from "@/components/Tip"
import type { Element } from "@/domain/elements"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Face } from "./Face"

type Props = {
  label: string
  /** The characters to pick from. */
  characterKeys: readonly string[]
  onPick: (characterKey: string) => void
  /** The look of the button that opens it, and what is in it. */
  className: string
  children: ReactNode
  /** Shows them as a wall of faces, filtered by element as well: for many to look through. */
  wall?: boolean
}

/** A button that opens the list of characters, to pick one of them. */
export function MemberPicker({ label, characterKeys, onPick, className, children, wall }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button variant="ghost" aria-label={label} className={className}>
        {children}
      </Button>
      <Popover.Content
        placement={wall ? "bottom end" : "bottom"}
        offset={6}
        className={cn("pop", wall ? "w-[316px]" : "w-[260px]")}
      >
        <Popover.Dialog
          aria-label={label}
          className="pop-pad flex flex-col gap-2 p-3 text-[13px] outline-none"
        >
          <Choices
            wall={wall}
            characterKeys={characterKeys}
            onPick={key => {
              setOpen(false)
              onPick(key)
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  )
}

function Choices({
  characterKeys,
  onPick,
  wall,
}: Pick<Props, "characterKeys" | "onPick" | "wall">) {
  const [query, setQuery] = useState("")
  const [element, setElement] = useState<Element | null>(null)
  const needle = query.trim().toLowerCase()
  const listed = characterKeys
    .map(key => ({ ...characterData(key), key }))
    .filter(each => each.name.toLowerCase().includes(needle))
    .filter(each => element === null || each.element === element)
  return (
    <>
      <SearchBox
        value={query}
        label={text.gear.rail.search}
        onChange={setQuery}
        className="w-auto"
      />
      {wall && (
        <ElementFilter
          value={element}
          onPick={setElement}
          all={text.characters.all}
          size="s"
          className="flex-nowrap justify-between gap-0"
          chipClassName="w-8"
        />
      )}
      {listed.length === 0 ? (
        <EmptyLine>{text.gear.rail.none}</EmptyLine>
      ) : wall ? (
        <ul className="-mr-1.5 grid max-h-[308px] grid-cols-5 gap-x-0.5 gap-y-1 overflow-y-auto pr-1.5">
          {listed.map(({ key, name }) => (
            <li key={key} className="flex min-w-0">
              <button
                type="button"
                onClick={() => onPick(key)}
                className="flex w-full min-w-0 cursor-pointer flex-col items-center gap-1 rounded-[8px] px-0.5 pt-2 pb-1 transition-colors duration-200 ease-[ease] hover:bg-default focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:-outline-offset-2 motion-reduce:transition-none"
              >
                <Face characterKey={key} element="size-4" className="size-10 text-[14px]" />
                <Tip whenCut content={name} className="max-w-full truncate text-[11px]">
                  {name}
                </Tip>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="-mx-1 flex max-h-[320px] flex-col overflow-y-auto px-1">
          {listed.map(({ key, name }) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => onPick(key)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[6px] px-1.5 py-1 text-left transition-colors duration-200 ease-[ease] hover:bg-default focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:-outline-offset-2 motion-reduce:transition-none"
              >
                <Face characterKey={key} className="size-7 text-[11px]" />
                <Tip whenCut content={name} className="min-w-0 flex-1 truncate">
                  {name}
                </Tip>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
