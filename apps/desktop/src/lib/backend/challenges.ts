// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { call, isNumber, isRecord, protocolError } from "@/lib/backend/shared"

/** One export's Imaginarium Theater state, unparsed, and when the export was read. */
export type TheaterRow = { takenAt: number; theater: Record<string, unknown> }

/**
 * What an account's exports say of the challenges: each one's Imaginarium Theater state, the
 * oldest first, and the stars by chamber of each Spiral Abyss period, unparsed, one entry a period.
 */
export type ChallengeRows = { theater: TheaterRow[]; abyss: Record<string, unknown>[] }

function isTheaterRow(value: unknown): value is TheaterRow {
  return isRecord(value) && isNumber(value.takenAt) && isRecord(value.theater)
}

/**
 * What the exports of the account `uid` say: what was kept of the exports that are gone, and what
 * the kept exports of the snapshots `ids` tell; exports without either are left out.
 */
export async function getChallengeHistory(
  uid: number | null,
  ids: readonly number[],
): Promise<ChallengeRows> {
  const value = await call("challenge_history", { uid, ids })
  if (isRecord(value)) {
    const { theater, abyss } = value
    if (Array.isArray(theater) && theater.every(isTheaterRow)) {
      if (Array.isArray(abyss) && abyss.every(isRecord)) return { theater, abyss }
    }
  }
  throw protocolError("challenge history")
}
