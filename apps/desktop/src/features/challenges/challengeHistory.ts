// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useMemo, useState } from "react"
import { type AbyssChambers, abyssChambersOf } from "@/domain/account"
import { type TheaterSight, theaterSights } from "@/domain/theaterBook"
import { isHead, type Snapshot, toBackendError } from "@/lib/backend"
import { type ChallengeRows, getChallengeHistory } from "@/lib/backend/challenges"
import { shownGroup, useAccountStore, useCurrentAccount } from "@/stores/accountStore"

/**
 * What the account's exports say of the theater (`sights`) and of the Spiral Abyss's stars by
 * chamber: nothing while they are read.
 */
type ChallengeHistory = { sights?: TheaterSight[]; chambers?: AbyssChambers[]; error?: string }

/** What was read of the kept exports `ids` of the account with the UID `account`. */
type Read = { account: number | null; ids: string } & ({ rows: ChallengeRows } | { error: string })

/**
 * What of `read` is for the account `account` with the kept exports `ids`. The rows of the
 * account's earlier exports stand until the new ones are read; another account's never do, and an
 * error only for the exports it was of. No exports at all are no account's: what was kept of one
 * account's gone exports is not another's.
 */
export function standingRead(read: Read | undefined, account: number | null, ids: string) {
  const sameExports = read?.ids === ids && ids !== ""
  if (!read || (!sameExports && read.account !== account)) return undefined
  return "error" in read && read.ids !== ids ? undefined : read
}

/**
 * What is asked of an account's snapshots `list`: the exports it still keeps (`ids`), and the
 * newest snapshot it saved. Each one saved may move what an export told to what is kept, also
 * where the exports stay the same: an old file saved late keeps no export of its own.
 */
export function askedOf(list: readonly Snapshot[]) {
  const saved = list.filter(s => !isHead(s))
  return {
    ids: saved
      .filter(s => s.hasRaw)
      .map(s => s.id)
      .join(","),
    newest: saved.reduce((newest, s) => Math.max(newest, s.id), 0),
  }
}

/** The last read: the page opened again shows at once. A snapshot saved changes what is asked. */
let last: { account: number | null; ids: string; newest: number; rows: ChallengeRows } | undefined

function lastRows(account: number | null, ids: string, newest: number) {
  return last?.account === account && last.ids === ids && last.newest === newest
    ? last.rows
    : undefined
}

/**
 * What every export the shown account still keeps says of the Imaginarium Theater and the Spiral
 * Abyss's chambers, and what was kept of the exports that are gone; of the theater also what the
 * shown snapshot says. Read once `wanted`, and again when the account saves a snapshot, which is
 * when an export goes: what was read before stays until then, so that the page does not start
 * over at each new snapshot.
 */
export function useChallengeHistory(wanted: boolean): ChallengeHistory {
  const { snapshot, list, account } = useCurrentAccount()
  const { ids, newest } = askedOf(list)
  // The account's UID, not the snapshot's, which is missing where the export had none.
  const shown = useAccountStore(s => shownGroup(s)?.uid ?? null)
  const [read, setRead] = useState<Read | undefined>(() => {
    const rows = lastRows(shown, ids, newest)
    return rows && { account: shown, ids, rows }
  })

  useEffect(() => {
    if (!wanted) return
    // Nothing is kept of the snapshots of no account, so without an export there is none to ask.
    const none = ids === "" && shown === null ? { theater: [], abyss: [] } : undefined
    const rows = lastRows(shown, ids, newest) ?? none
    if (rows) {
      setRead({ account: shown, ids, rows })
      return
    }
    let active = true
    // An account whose exports are all gone still has what was kept of them.
    void getChallengeHistory(shown, ids === "" ? [] : ids.split(",").map(Number)).then(
      rows => {
        last = { account: shown, ids, newest, rows }
        if (active) setRead({ account: shown, ids, rows })
      },
      error => {
        if (active) setRead({ account: shown, ids, error: toBackendError(error).message })
      },
    )
    return () => {
      active = false
    }
  }, [wanted, shown, ids, newest])

  const own = account?.endgame?.theater
  const takenAt = snapshot?.takenAt
  return useMemo((): ChallengeHistory => {
    const standing = standingRead(read, shown, ids)
    if (!standing) return {}
    if ("error" in standing) return { error: standing.error }
    const { theater, abyss } = standing.rows
    return {
      sights: theaterSights(theater, takenAt === undefined ? undefined : { takenAt, theater: own }),
      chambers: abyss.flatMap(period => abyssChambersOf(period) ?? []),
    }
  }, [read, shown, ids, own, takenAt])
}
