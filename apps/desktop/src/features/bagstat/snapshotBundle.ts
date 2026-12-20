// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition: naming and picking helpers for snapshot export and import.

import { fileStamp } from "./report/format"

/**
 * The tag a snapshot bundle's file name carries: the account's UID and the
 * first and last of the chosen time points, as in
 * "100000001_20261210-094946_20261211-111433". One time point names just its
 * own time; without a UID only the times stay.
 */
export function bundleTag(points: readonly { takenAt: number; uid: number | null }[]): string {
  if (points.length === 0) return ""
  const times = points.map(point => point.takenAt).sort((a, b) => a - b)
  const first = times[0] ?? 0
  const last = times[times.length - 1] ?? first
  const uid = points.find(point => point.uid !== null)?.uid ?? null
  const stamps = first === last ? [fileStamp(first)] : [fileStamp(first), fileStamp(last)]
  return [...(uid === null ? [] : [String(uid)]), ...stamps].join("_")
}

/** The time points ticked when the export dialog opens: the span's two ends. */
export function defaultExportIds(
  readable: readonly { id: number }[],
  startId: number | undefined,
  endId: number | undefined,
): number[] {
  const known = new Set(readable.map(snapshot => snapshot.id))
  return [...new Set([startId, endId])].filter(
    (id): id is number => id !== undefined && known.has(id),
  )
}

/** A time point this device can take in: not here yet, and not past the keep-days limit. */
export function importable(point: { existing: boolean; expiring?: boolean }): boolean {
  return !point.existing && !point.expiring
}

/** The time points ticked when a found bundle is shown: every one this device can take in. */
export function defaultImportIndices(
  snapshots: readonly { index: number; existing: boolean; expiring?: boolean }[],
): number[] {
  return snapshots.filter(importable).map(point => point.index)
}
