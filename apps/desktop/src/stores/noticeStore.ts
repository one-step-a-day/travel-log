// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect } from "react"
import { create } from "zustand"
import { regionOf } from "@/domain/notices"
import { lang } from "@/i18n"
import {
  cachedNotices,
  fetchNotices,
  type GameNotice,
  type NoticeList,
  type Region,
} from "@/lib/backend/notices"
import { retryAfter } from "@/lib/retry"

/** The board is read again after this long while the app runs. */
export const NOTICE_REFRESH = 3 * 3_600_000
/**
 * A read this much short of NOTICE_REFRESH old counts as due: the timer starts before the read
 * it waits on ends, so at its next tick that read is a few moments short of the full time.
 */
const SLACK = 60_000

type State = {
  region: Region | null
  notices: GameNotice[]
  fetchedAt: number | null
  failed: boolean
  /** How many reads in a row failed. */
  misses: number
  /** Reads the cached list of `region`, then the board's, unless read for it lately. */
  load: (region: Region) => Promise<void>
  /** Reads the board of the region again now, however lately that failed. */
  retry: () => Promise<void>
}

/** Ignores an answer for a region asked before the one now shown. */
let asked = 0
/** The region being read, so a second asker waits on the same read. */
let reading: Region | null = null
/** When a board that could not be read is due again. */
let retryAt = 0

export const useNoticeStore = create<State>((set, get) => ({
  region: null,
  notices: [],
  fetchedAt: null,
  failed: false,
  misses: 0,
  load: async region => {
    const s = get()
    const due = s.misses > 0 ? retryAt : (s.fetchedAt ?? 0) + NOTICE_REFRESH - SLACK
    if (s.region === region && Date.now() < due) return
    if (reading === region) return
    reading = region
    const ask = ++asked
    if (s.region !== region) {
      set({ region, notices: [], fetchedAt: null, failed: false, misses: 0 })
      try {
        const cached = await cachedNotices(region, lang)
        if (ask === asked && cached.fetchedAt !== null) set(cached)
      } catch {
        // No cache to show; the read below decides.
      }
    }
    const end = (read: Partial<NoticeList>) => {
      if (ask !== asked) return
      const misses = read.failed ? get().misses + 1 : 0
      retryAt = Date.now() + retryAfter(misses)
      set({ ...read, misses })
    }
    try {
      end(await fetchNotices(region, lang))
    } catch {
      end({ failed: true })
    } finally {
      if (ask === asked) reading = null
    }
  },
  retry: async () => {
    retryAt = 0
    const { region, load } = get()
    if (region) await load(region)
  },
}))

/** The notices for an account's server, read while shown and again every few hours. */
export function useNotices(uid: number | null) {
  const region = regionOf(uid)
  useEffect(() => {
    const load = () => void useNoticeStore.getState().load(region)
    load()
    const timer = setInterval(load, NOTICE_REFRESH)
    return () => clearInterval(timer)
  }, [region])
  return useNoticeStore(s => (s.region === region ? s.notices : NONE))
}

const NONE: GameNotice[] = []
