// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useRef } from "react"
import { Tip } from "@/components/Tip"
import type { Character } from "@/domain/good"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { motionAllowed } from "@/lib/motion"
import { navigate } from "@/lib/route"
import { CharacterAvatar } from "./CharacterAvatar"

/**
 * The list shrunk to a column of avatars that switches the character shown.
 * It stays in view while the page scrolls and scrolls on its own.
 */
export function CharacterRail({
  characters,
  selected,
}: {
  characters: Character[]
  selected: string
}) {
  const nav = useRef<HTMLElement>(null)
  const items = useRef(new Map<string, HTMLButtonElement>())
  const scrolled = useRef(false)
  useEffect(() => {
    const box = nav.current
    const item = items.current.get(selected)
    if (!box || !item) return
    // By hand rather than scrollIntoView, which may scroll the page as well:
    // only the column should move.
    const margin = 8
    const top = item.offsetTop - margin
    const bottom = item.offsetTop + item.offsetHeight + margin - box.clientHeight
    const target = Math.min(Math.max(box.scrollTop, bottom), top)
    if (target !== box.scrollTop) {
      box.scrollTo({
        top: target,
        behavior: scrolled.current && motionAllowed() ? "smooth" : "instant",
      })
    }
    scrolled.current = true
  }, [selected])

  // No taller than fits below the header row: it would end below the window and hide the avatar the
  // effect scrolls to.
  return (
    <nav
      ref={nav}
      aria-label={text.characterDetail.switcher}
      className="glass sticky top-6 flex max-h-(--pane) w-[60px] flex-none flex-col items-center gap-2 overflow-y-auto overflow-x-hidden soft-12 border border-border bg-surface py-2 [scrollbar-width:none]!"
    >
      {characters.map(character => {
        const name = characterData(character.key).name
        const on = character.key === selected
        return (
          <Tip key={character.key} content={name} className="contents">
            <button
              ref={element => {
                if (element) items.current.set(character.key, element)
                else items.current.delete(character.key)
              }}
              type="button"
              aria-label={name}
              aria-pressed={on}
              onClick={() => navigate("characters", character.key)}
              className={cn(
                "flex flex-none cursor-pointer rounded-[10px] outline-2 outline-offset-2 transition-[outline-color] duration-200 ease-[ease] focus-visible:outline-(--focus) motion-reduce:transition-none",
                on ? "outline-(--accent)" : "outline-transparent hover:outline-(--border)",
              )}
            >
              <CharacterAvatar characterKey={character.key} size="rail" />
            </button>
          </Tip>
        )
      })}
    </nav>
  )
}
