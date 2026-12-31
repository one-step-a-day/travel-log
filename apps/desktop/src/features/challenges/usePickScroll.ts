// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type RefObject, useLayoutEffect, useRef } from "react"

/** How far under the page's top edge the column of periods stays: its `top-6`. */
const COLUMN_TOP = 24

/**
 * What was just picked shows from its top, and the column stays under the pointer: the page goes
 * back no further than to where the column stops moving with it. The picked period's `row` comes
 * into the column's sight, which one picked in the details may be out of. Only another pick moves
 * the two: shown again after another page, when the effect runs anew, they stay where they were.
 * A grid behind another tab has no place on the page and moves nothing.
 */
export function usePickScroll(
  grid: RefObject<HTMLElement | null>,
  row: RefObject<HTMLElement | null>,
  picked: number | null,
) {
  const last = useRef(picked)
  useLayoutEffect(() => {
    if (last.current === picked) return
    last.current = picked
    const page = grid.current?.closest("section[data-page]")
    if (!grid.current?.offsetParent || !page) return
    page.scrollTop = Math.min(page.scrollTop, grid.current.offsetTop - COLUMN_TOP)
    row.current?.scrollIntoView({ block: "nearest" })
  }, [grid, row, picked])
}
