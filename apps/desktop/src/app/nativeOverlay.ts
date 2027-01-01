// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect } from "react"
import { setSidebarPopup } from "@/lib/backend"

/** Native child webviews draw above the page, so any page-level dialog, popover or toast hides them. */
const OVERLAYS =
  '[role="dialog"], [role="alertdialog"], [data-slot="toast"]:not([data-exiting="true"]):not([data-hidden="true"])'

let suspended = false

function apply(open: boolean) {
  if (open === suspended) return
  suspended = open
  void setSidebarPopup(open).catch(() => {})
}

/** Returns whether a visible overlay is blocking the page beneath it. */
export function hasBlockingOverlay(root: ParentNode = document): boolean {
  for (const element of root.querySelectorAll<HTMLElement>(OVERLAYS)) {
    if (element.getClientRects().length > 0) return true
  }
  return false
}

/** Keeps the embedded site webview and BetterGI out of the way while global UI is open. */
export function useNativeOverlaySuspension() {
  useEffect(() => {
    let frame = 0
    const refresh = () => {
      frame = 0
      apply(hasBlockingOverlay())
    }
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(refresh)
    }
    refresh()
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-exiting", "data-hidden", "hidden", "aria-hidden", "open"],
    })
    window.addEventListener("resize", schedule)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", schedule)
      if (frame !== 0) cancelAnimationFrame(frame)
      apply(false)
    }
  }, [])
}
