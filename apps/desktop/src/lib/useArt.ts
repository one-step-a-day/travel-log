// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useState } from "react"

/** The pictures loaded since the start, which a card coming back to a list shows at once. */
const LOADED = new Set<string>()

/**
 * A picture that fades in the first time it loads: `isShown` from then on, and no `art` where no
 * host has it.
 */
export function useArt(icon: string | undefined) {
  const [loaded, setLoaded] = useState<string>()
  const [failed, setFailed] = useState<string>()
  const art = icon === failed ? undefined : icon
  return {
    art,
    isShown: art !== undefined && (art === loaded || LOADED.has(art)),
    onLoad: () => {
      if (icon !== undefined) LOADED.add(icon)
      setLoaded(icon)
    },
    onError: () => setFailed(icon),
  }
}
