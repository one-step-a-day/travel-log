// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { formatAmountFine, formatMonthDay, formatNumber, formatTime } from "@/lib/format"

export type Stock = {
  /** A dash when neither this snapshot nor an older one has the count. */
  value: string
  /** The number `value` writes. */
  number?: number
  /** An older snapshot's value, shown because this one has none. */
  borrowed?: boolean
  /** Which snapshot a borrowed value is of. */
  note?: string
}

/**
 * A snapshot's Mora or Primogems. One without materials knows neither, and shows what the last of
 * the `older` ones (all of them, newest first) that did had.
 */
export function stock(snapshot: Snapshot, older: Snapshot[], key: "mora" | "primogems"): Stock {
  // Mora runs to millions, written down to the ten thousand; Primogems stay exact.
  const format = key === "mora" ? formatAmountFine : formatNumber
  const value = snapshot.summary[key]
  if (value !== null) return { value: format(value), number: value }
  const known = older.find(s => s.summary[key] !== null)
  const last = known?.summary[key] ?? null
  if (!known || last === null) return { value: text.number.missing }
  const when = `${formatMonthDay(known.takenAt)} ${formatTime(known.takenAt)}`
  return { value: format(last), number: last, borrowed: true, note: text.stock.borrowed(when) }
}
