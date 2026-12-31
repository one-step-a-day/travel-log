// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type CSSProperties, useSyncExternalStore } from "react"
import { WINDOWS } from "@/lib/platform"

/** The window's width the page needs for the cards at their size and the art beside them, but for `FRAME`. */
const CONTENT = 1310
/** What stays its size beside them: the sidebar, the page's padding and the column of avatars. */
const FRAME = 296
/** The title bar, the page's padding and its header row. */
const ABOVE = 129
/** How tall the tabs' cards are of themselves; those of the growth tab with materials to list. */
const CARDS = 690
const GROWTH_CARDS = 830
const MOST = 1.7

/** For the page, and for the growth tab when it lists materials. */
export type DetailZoom = { page: number; growth: number }

/**
 * How much larger the art and the cards are drawn in a large window, which would only pull the
 * cards' lines apart: as much as fits its width and its height, in steps of 5%.
 */
export function detailZoom(width: number, height: number): DetailZoom {
  const largest = (cards: number) => {
    const most = Math.min((width - FRAME) / CONTENT, (height - ABOVE) / cards, MOST)
    return Math.max(1, Math.floor(most * 20 + 1e-6) / 20)
  }
  return { page: largest(CARDS), growth: largest(GROWTH_CARDS) }
}

function onResize(changed: () => void) {
  window.addEventListener("resize", changed)
  return () => window.removeEventListener("resize", changed)
}

/**
 * WebKitGTK does not zoom `vh`, and WebViews from before this property measure a zoomed block in
 * px of another size: there the details keep their size.
 */
const CAN_ZOOM = WINDOWS && typeof Element !== "undefined" && "currentCSSZoom" in Element.prototype

/** `detailZoom` for the window as it is. */
export function useDetailZoom() {
  const width = useSyncExternalStore(onResize, () => window.innerWidth)
  const height = useSyncExternalStore(onResize, () => window.innerHeight)
  return CAN_ZOOM ? detailZoom(width, height) : { page: 1, growth: 1 }
}

/** Draws a block `zoom` times its size, where `--pane` still means the window's height for it. */
export function zoomed(zoom: number, within = 1) {
  return {
    zoom: zoom / within,
    "--zoom": zoom,
    "--pane": `calc((100vh - ${ABOVE}px) / ${zoom})`,
  } as CSSProperties
}
