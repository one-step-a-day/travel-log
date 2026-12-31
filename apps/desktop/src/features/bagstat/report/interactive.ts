// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The data the report's interactive script runs on, embedded as base64 of its
 * UTF-8 JSON so the backend's `{{...}}` pass never reads it as a placeholder
 * and no item name can close the script tag.
 */

export type ReportLabels = {
  count: string
  latest: string
  inRange: string
  maxPrefix: string
  rangeLabel: string
  ranges: { "7": string; "30": string; "90": string; all: string }
  modes: { snapshot: string; day: string }
  changeDay: string
  changeSnapshot: string
  emptyRange: string
  empty: string
  pin: string
  unpin: string
  pinned: string
  close: string
  pinsFold: string
  pinsUnfold: string
  kindSuffix: string
  wan: string
  yi: string
}

export type ReportItemData = {
  name: string
  rarity: number
  end: number
  delta: number
  /** `[takenAt, count]` in kept full exports, oldest first. */
  points: [number, number][]
}

export type ReportPayload = {
  uid: number | null
  /** The report's own tag, so pins toggled in one report do not collide with another's. */
  reportKey?: string
  now: number
  exports: number
  basis: string
  initialPins: string[]
  pinSvg: string
  labels: ReportLabels
  items: Record<string, ReportItemData>
}

/** A four-point star, as the page's follow button draws it (2.0 theme). */
export const PIN_SVG =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">' +
  '<path d="M12 1.8c.9 6.5 2.9 8.5 9.4 9.4-6.5.9-8.5 2.9-9.4 9.4-.9-6.5-2.9-8.5-9.4-9.4C9.1 10.3 11.1 8.3 12 1.8z"/>' +
  "</svg>"

/** Base64 of the payload's UTF-8 JSON; alphabet has no `<`, `>` or braces. */
export function encodeReportData(payload: ReportPayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  let binary = ""
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** Inverse of `encodeReportData`. */
export function decodeReportData(encoded: string): ReportPayload {
  const binary = atob(encoded)
  const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as ReportPayload
}
