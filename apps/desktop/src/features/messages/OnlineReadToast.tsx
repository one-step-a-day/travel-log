// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { toast } from "@heroui/react"
import { CircleAlert } from "lucide-react"
import { useEffect } from "react"
import { notice } from "@/components/noticeToast"
import { regionOf } from "@/domain/notices"
import { text } from "@/i18n"
import { useAccountStore } from "@/stores/accountStore"
import { useNoticeStore } from "@/stores/noticeStore"
import { usePublicDataStore } from "@/stores/publicDataStore"

const t = text.onlineData
/** In the order the toast lists them. */
const KINDS = ["notices", "wishes", "gear", "teams", "spincrystals", "characters"] as const
type Kind = (typeof KINDS)[number]
/** How often it is checked whether a failed read is due again; the stores know when it is. */
const TICK = 5_000

const shownRegion = () => regionOf(useAccountStore.getState().group?.uid ?? null)

/** How many reads in a row failed; the notices count only for the server of the account shown. */
function missesNow(): Record<Kind, number> {
  const { region, misses } = useNoticeStore.getState()
  return {
    ...usePublicDataStore.getState().misses,
    notices: region === shownRegion() ? misses : 0,
  }
}

/** Makes the failed reads again as they come due: the page that needed one may be closed. */
function readDue() {
  const misses = missesNow()
  for (const kind of KINDS) {
    if (misses[kind] === 0) continue
    if (kind === "notices") void useNoticeStore.getState().load(shownRegion())
    else void usePublicDataStore.getState().load(kind)
  }
}

/**
 * Keeps one toast up while online data cannot be read, listing what, from the second failure in a
 * row of each. Closed by the player, it stays away until everything has been read again.
 */
export function watchOnlineReads() {
  let shown: string | null = null
  let listed = ""
  let isClosed = false
  /** The failures as Retry was pressed: one more, and the toast is back. */
  let retried: Record<Kind, number> | null = null
  let timer: ReturnType<typeof setInterval> | undefined

  const close = () => {
    const id = shown
    shown = null
    if (id !== null) toast.close(id)
  }
  const onClose = () => {
    // Also called for `close`, which is not the player's doing.
    if (shown !== null) isClosed = true
    shown = null
  }
  const retry = () => {
    const misses = missesNow()
    retried = misses
    for (const kind of KINDS) {
      if (misses[kind] < 2) continue
      if (kind === "notices") void useNoticeStore.getState().retry()
      else void usePublicDataStore.getState().retry(kind)
    }
  }
  const follow = () => {
    const misses = missesNow()
    if (KINDS.every(kind => misses[kind] === 0)) {
      isClosed = false
      retried = null
      clearInterval(timer)
      timer = undefined
    } else {
      timer ??= setInterval(readDue, TICK)
    }
    const failing = KINDS.filter(kind => misses[kind] > 1)
    const before = retried
    if (before && failing.some(kind => misses[kind] > before[kind])) {
      isClosed = false
      retried = null
    }
    if (failing.length === 0) {
      close()
      return
    }
    const list = failing.join()
    if (isClosed || (shown !== null && list === listed)) return
    listed = list
    shown = notice(
      CircleAlert,
      "danger",
      t.title,
      t.body(failing.map(kind => t.names[kind])),
      [{ label: t.retry, primary: true, onPress: retry }],
      { id: shown, onClose },
    )
  }

  follow()
  const stops = [
    useNoticeStore.subscribe(follow),
    usePublicDataStore.subscribe(follow),
    useAccountStore.subscribe(follow),
  ]
  return () => {
    for (const stop of stops) stop()
    clearInterval(timer)
    close()
  }
}

/** Tells, wherever the user is, that online data could not be read. Renders nothing. */
export function OnlineReadToast() {
  useEffect(() => {
    const stop = watchOnlineReads()
    return stop
  }, [])
  return null
}
