// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect } from "react"

/** How many of the pages on screen show what each `stop` would end. */
const shownBy = new Map<() => void, number>()

/**
 * Stops what is worked out in the background once no page shows it. Counted, as a page on its way
 * out goes only after the next one, which may show the same, has asked.
 */
export function useStopWhenGone(stop: () => void, isShown: boolean) {
  useEffect(() => {
    if (!isShown) return
    return showing(stop)
  }, [stop, isShown])
}

/** Counts one page in; the function returned counts it out. */
export function showing(stop: () => void) {
  shownBy.set(stop, (shownBy.get(stop) ?? 0) + 1)
  return () => {
    const left = (shownBy.get(stop) ?? 1) - 1
    shownBy.set(stop, left)
    if (left === 0) stop()
  }
}
