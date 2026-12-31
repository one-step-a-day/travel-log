// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type RefObject, useEffect, useRef, useState } from "react"

const BATCH = 60

/** How many items are drawn, and for which values of `resetOn`. */
type Drawn = { key: string; count: number }

/**
 * Held by a page that unmounts its list to show one of its entries: the list comes back with as
 * many drawn, so the page can scroll to where it was.
 */
export type KeptBatches = RefObject<Drawn | undefined>

type Options = {
  /** How many are drawn at first, where 60 do not fill a large window (`windowful`). */
  first?: number
  kept?: KeptBatches
}

/** How many cards fill the window, 60 at least: `width` and `height` are a card's with its gap. */
export function windowful(width: number, height: number) {
  return Math.max(
    BATCH,
    Math.floor(window.innerWidth / width) * Math.ceil(window.innerHeight / height),
  )
}

/** The nearest ancestor that scrolls up and down, else the page's section. */
function scrollArea(node: HTMLElement) {
  for (let el = node.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if (overflowY === "auto" || overflowY === "scroll") return el
  }
  return node.closest("section[data-page]")
}

/**
 * The first items of a list, 60 or `first`, and 60 more each time the sentinel, drawn after them
 * while more are left, comes within 800 px of the bottom of the area that scrolls. Back to the
 * first ones when a value in `resetOn` (the filters, the account, the snapshot chosen) changes;
 * kept when only the list does, as each batch auto sync reads makes it anew. A long list of cards
 * at once is too much to draw.
 */
export function useBatches<T>(
  items: readonly T[],
  resetOn: readonly unknown[],
  { first = BATCH, kept }: Options = {},
) {
  const key = JSON.stringify(resetOn)
  const [batch, setBatch] = useState<Drawn>(kept?.current ?? { key, count: first })
  // Reset while rendering, not in an effect, so a new filter never shows with the old count.
  if (batch.key !== key) setBatch({ key, count: first })
  const count = batch.key === key ? batch.count : first
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (kept) kept.current = { key, count }
  }, [kept, key, count])
  // Rebuilt after every batch: a new observer reports at once if the sentinel is still in range.
  useEffect(() => {
    const node = sentinel.current
    if (!node || count >= items.length) {
      return
    }
    let observer: IntersectionObserver | undefined
    // Watched again when the window is resized: a page may scroll as a whole when narrow and by
    // columns when wide.
    const watch = () => {
      observer?.disconnect()
      observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            setBatch({ key, count: count + BATCH })
          }
        },
        // The page's section or a column of it scrolls, not the window: with the
        // viewport as the root, the margin below would be clipped by it.
        { root: scrollArea(node), rootMargin: "0px 0px 800px 0px" },
      )
      observer.observe(node)
    }
    watch()
    window.addEventListener("resize", watch)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", watch)
    }
  }, [items, count, key])
  return { visible: items.slice(0, count), more: count < items.length, sentinel }
}
