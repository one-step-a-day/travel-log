// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useMemo, useState } from "react"
import type { Account } from "@/domain/account"
import { claimedBosses, WEEKLY_KEYS } from "@/domain/farm"
import { isHead, type Snapshot } from "@/lib/backend"
import { getMaterialHistory, type MaterialCounts } from "@/lib/backend/materials"

type Read = { uid: number | null; rows: readonly MaterialCounts[] }

/**
 * The weekly bosses claimed since `since`, the weekly reset, by what the account's snapshots kept
 * since then hold, and `account`, the newest of them, which auto sync may not have kept yet. The
 * snapshots do not say which were claimed, so one claimed before the first of them is not found;
 * none is while they are read, or cannot be.
 */
export function useClaimedBosses(
  account: Account,
  snapshot: Snapshot,
  snapshots: readonly Snapshot[],
  since: number,
) {
  const { uid } = snapshot
  const ids = snapshots
    .filter(s => s.hasRaw && !isHead(s) && s.takenAt >= since)
    .map(s => s.id)
    .join(",")
  const [read, setRead] = useState<Read>({ uid, rows: [] })
  useEffect(() => {
    let active = true
    const keep = (rows: readonly MaterialCounts[]) => {
      if (active) setRead({ uid, rows })
    }
    if (ids === "") keep([])
    // Not to be read: the bosses are listed as if none was claimed.
    else void getMaterialHistory(ids.split(",").map(Number), WEEKLY_KEYS).then(keep, () => keep([]))
    return () => {
      active = false
    }
  }, [uid, ids])
  return useMemo(() => {
    const kept = read.uid === uid ? read.rows.filter(row => row.takenAt >= since) : []
    const history = kept.map(row => row.counts)
    if (isHead(snapshot) && snapshot.takenAt >= since && account.materials.size > 0) {
      history.push(WEEKLY_KEYS.map(key => account.materials.get(key) ?? 0))
    }
    return claimedBosses(history)
  }, [read, uid, since, snapshot, account])
}
