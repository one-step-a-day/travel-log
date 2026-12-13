// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * How long snapshots are kept: the most days of them the app holds on to,
 * and deleting the ones the page picks out.
 */

import { call, isNullableNumber, isNumber, protocolError } from "@/lib/backend/shared"

/** The most days of snapshots kept; null keeps them all. */
export async function snapshotKeepDays(): Promise<number | null> {
  const value = await call("snapshot_keep_days")
  if (isNullableNumber(value)) return value
  throw protocolError("snapshot keep days")
}

/** Sets the most days of snapshots kept; null keeps them all. */
export async function setSnapshotKeepDays(days: number | null): Promise<void> {
  await call("set_snapshot_keep_days", { days })
}

/** Deletes the snapshots `ids` names; how many of them were there. */
export async function deleteSnapshots(ids: readonly number[]): Promise<number> {
  const value = await call("delete_snapshots", { ids })
  if (isNumber(value)) return value
  throw protocolError("snapshot deletion")
}
