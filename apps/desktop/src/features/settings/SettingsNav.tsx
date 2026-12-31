// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { LucideIcon } from "lucide-react"
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/cn"
import { motionAllowed } from "@/lib/motion"
import { useRoute } from "@/lib/route"

export type NavGroup = { key: string; label: string; icon: LucideIcon }

/** A group's card and its top edge, counted from the top of what the page scrolls. */
type CardTop = { key: string; top: number }

/** How near the top of the view a card comes before the page is at its group. */
const LEAD = 96
/** How long a group jumped to keeps its outline; the fade is in index.css. */
const FLASH_MS = 1600
/** How long the pointer rests on the icons before their names open. */
const REST_MS = 120
/** What the user scrolls the page with. */
const BY_HAND = ["wheel", "pointerdown", "keydown"] as const

/**
 * The group the page is at: the last whose card has reached a line LEAD below the top of the
 * view. Over the last stretch of the page that line slides down to the view's bottom, so the
 * last groups get their turn too, though their cards never reach the top. The stretch is as
 * long as the line has to go, or all the page scrolls where a tall window leaves less: at the
 * top of the page the line is always LEAD down. `room` is how far the page scrolls, `view` how
 * much of it shows.
 */
export function groupAt(cards: readonly CardTop[], scrollTop: number, room: number, view: number) {
  let at = cards[0]?.key
  const slide = Math.min(room, view - LEAD)
  if (slide <= 0) return at
  const into = Math.max(0, scrollTop - (room - slide))
  const line = scrollTop + LEAD + ((view - LEAD) * into) / slide
  for (const card of cards) {
    if (card.top <= line) at = card.key
  }
  return at
}

/**
 * Whether a group jumped to keeps its mark once the user scrolls the page: while the page reads
 * (`at`) a group between it and the one read when the user took hold (`zone`). So the mark
 * never steps away from the way the page is going: from the bottom of the page, where a group
 * jumped to stays low in the view, it waits for the page to come back up to that group.
 * `order` is the groups as the page has them.
 */
export function keepsMark(order: readonly string[], jumped: string, zone: string, at: string) {
  const [k = -1, z = -1, a = -1] = [jumped, zone, at].map(key => order.indexOf(key))
  return a !== k && a >= Math.min(k, z) && a <= Math.max(k, z)
}

function cardOf(page: HTMLElement | null, key: string) {
  return [...(page?.querySelectorAll<HTMLElement>("[data-link]") ?? [])].find(
    card => card.dataset.link === key,
  )
}

/**
 * Which group the settings page is at, as it scrolls, and jumps to a group: from the column
 * (`pick`), or from another page through #/settings/<group>, which is then dropped from the
 * address so the same link works again. A jump scrolls the group's card into view, focuses it
 * and outlines it a moment (`flash`). `first` is the group marked until the page is read.
 */
export function useGroupNav(page: RefObject<HTMLElement | null>, first: string) {
  const [current, setCurrent] = useState(first)
  const [flash, setFlash] = useState<string>()
  // A group jumped to stays marked while the page is where the jump put it, whatever the page
  // reads there: a card low in the view is not the one the line has reached. `zone` is what the
  // page read when the user next took hold of it; from then on, see keepsMark.
  const held = useRef<{ key: string; zone?: string } | null>(null)
  useEffect(() => {
    const scroller = page.current?.closest<HTMLElement>("section[data-page]")
    if (!scroller) return
    const read = () => {
      const edge = scroller.getBoundingClientRect().top - scroller.scrollTop
      const cards = [...scroller.querySelectorAll<HTMLElement>("[data-link]")].map(card => ({
        key: card.dataset.link ?? "",
        top: card.getBoundingClientRect().top - edge,
      }))
      const room = scroller.scrollHeight - scroller.clientHeight
      return {
        order: cards.map(card => card.key),
        at: groupAt(cards, scroller.scrollTop, room, scroller.clientHeight),
      }
    }
    const follow = () => {
      const { order, at } = read()
      if (at === undefined) return
      const hold = held.current
      if (hold) {
        if (hold.zone === undefined || keepsMark(order, hold.key, hold.zone, at)) return
        held.current = null
      }
      setCurrent(at)
    }
    const takeHold = () => {
      if (held.current) held.current.zone ??= read().at
    }
    scroller.addEventListener("scroll", follow, { passive: true })
    for (const event of BY_HAND) scroller.addEventListener(event, takeHold, { passive: true })
    follow()
    return () => {
      scroller.removeEventListener("scroll", follow)
      for (const event of BY_HAND) scroller.removeEventListener(event, takeHold)
    }
  }, [page])

  const jump = useCallback(
    (key: string, smooth: boolean) => {
      const card = cardOf(page.current, key)
      if (!card) return
      held.current = { key }
      setCurrent(key)
      const behavior = smooth && motionAllowed() ? "smooth" : "auto"
      // The first group's place is the top of the page, under the page's title.
      if (key === first) card.closest("section[data-page]")?.scrollTo({ top: 0, behavior })
      else card.scrollIntoView({ block: "start", behavior })
      // So the keyboard and a screen reader carry on from the group.
      card.focus({ preventScroll: true })
      setFlash(key)
    },
    [page, first],
  )
  const route = useRoute()
  const target = route.page === "settings" ? route.param : undefined
  useEffect(() => {
    if (target === undefined) return
    // Replaced, not pushed, so going back skips the jump.
    location.replace("#/settings")
    jump(target, false)
  }, [target, jump])
  useEffect(() => {
    if (flash === undefined) return
    const timer = setTimeout(() => setFlash(undefined), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flash])

  const pick = useCallback((key: string) => jump(key, true), [jump])
  return { current, flash, pick }
}

type Props = {
  label: string
  groups: readonly NavGroup[]
  current: string
  onPick: (key: string) => void
}

/**
 * The settings page's groups in a column that stays in view beside their cards. Where the page
 * is narrow the column is icons alone, in a slot as wide as they are, and opens over the cards
 * to show the names while the pointer rests on it or the keyboard's focus is in it.
 */
export function SettingsNav({ label, groups, current, onPick }: Props) {
  const list = useRef<HTMLDivElement>(null)
  // Measured and written as a translate, as the side menu's highlight is.
  const [mark, setMark] = useState<{ top: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const item = [...(list.current?.children ?? [])].find(
      (el): el is HTMLElement => el instanceof HTMLElement && el.dataset.key === current,
    )
    if (!item) return
    // A page kept hidden measures 0: the mark stays where it was.
    const measure = () => {
      if (item.offsetHeight > 0) setMark({ top: item.offsetTop, height: item.offsetHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(item)
    return () => observer.disconnect()
  }, [current])
  // Counted here and not as a transition's delay, so that with motion off too a pointer only
  // crossing the column on its way to the page opens nothing.
  const [rested, setRested] = useState(false)
  const rest = useRef<number>(undefined)
  return (
    <div className="sticky top-6 z-10 w-13.5 flex-none @[760px]/settings:w-auto">
      <nav
        aria-label={label}
        data-rested={rested || undefined}
        onPointerEnter={event => {
          if (event.pointerType === "touch") return
          rest.current = window.setTimeout(() => setRested(true), REST_MS)
        }}
        onPointerLeave={() => {
          clearTimeout(rest.current)
          setRested(false)
        }}
        className={cn(
          // As tall as the window leaves under the title bar (33) and the page's padding.
          "mg-rail glass max-h-[calc(100dvh-81px)] w-max overflow-y-auto soft-16 border border-border bg-(--overlay-glass,var(--overlay)) p-2 shadow-(--pop-shadow)",
          "[--names-gap:0px] [--names:0fr] data-rested:hover:[--names-gap:8px] data-rested:hover:[--names:1fr] has-[:focus-visible]:[--names-gap:8px] has-[:focus-visible]:[--names:1fr]",
          "@[760px]/settings:min-w-44 @[760px]/settings:bg-surface @[760px]/settings:shadow-none @[760px]/settings:[--names-gap:8px] @[760px]/settings:[--names:1fr]",
        )}
      >
        <div ref={list} className="relative flex flex-col gap-0.5">
          {mark && (
            <span
              aria-hidden
              className="mg-selection pointer-events-none absolute inset-x-0 top-0 rounded-[6px] bg-(--accent-soft)"
              style={{ height: mark.height, translate: `0 ${mark.top}px` }}
            />
          )}
          {groups.map(group => {
            const active = group.key === current
            const Icon = group.icon
            return (
              <button
                key={group.key}
                type="button"
                data-key={group.key}
                aria-current={active ? "true" : undefined}
                onClick={() => onPick(group.key)}
                className={cn(
                  "mg-rail-item relative grid h-9 cursor-pointer grid-cols-[16px_var(--names)] items-center gap-x-(--names-gap) whitespace-nowrap rounded-[6px] px-2.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:-outline-offset-2",
                  active
                    ? "text-foreground"
                    : "text-muted hover:bg-default/60 hover:text-foreground",
                )}
              >
                <Icon size={16} aria-hidden className={cn(active && "text-(--accent-text)")} />
                <span className="min-w-0 overflow-hidden">{group.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
