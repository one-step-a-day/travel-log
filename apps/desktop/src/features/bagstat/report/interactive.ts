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
  now: number
  exports: number
  basis: string
  initialPins: string[]
  pinSvg: string
  labels: ReportLabels
  items: Record<string, ReportItemData>
}

/** A thumbtack outline, as the page's pin button draws it. */
export const PIN_SVG =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z"/>' +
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
