// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useLayoutEffect, useRef } from "react"

/**
 * The challenges page opens at its top where it no longer shows what it was left on: another
 * account's periods, or another view come to from elsewhere, when the header and its tabs may be
 * out of sight. Returns what the page's own tabs tell the view they pick with: that view moves
 * nothing, and neither does the page shown again as it was left.
 *
 * A page shown again is first drawn as it was left and follows the address only after, so
 * whether it was hidden says nothing of where a new view comes from; the tabs say it.
 */
export function useEntryScroll(view: string, owner: number | null) {
  const left = useRef({ view, owner })
  const picked = useRef<string>(undefined)
  useLayoutEffect(() => {
    const other =
      left.current.owner !== owner || (left.current.view !== view && picked.current !== view)
    left.current = { view, owner }
    picked.current = undefined
    if (!other) return
    const section = document.querySelector('section[data-page="challenges"]')
    if (section) section.scrollTop = 0
  }, [view, owner])
  return (next: string) => {
    picked.current = next
  }
}
