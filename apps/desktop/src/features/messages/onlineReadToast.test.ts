// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { toast } from "@heroui/react"
import type { ReactElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { AccountGroup } from "@/domain/accounts"
import { text } from "@/i18n"
import { fetchNotices, type NoticeList } from "@/lib/backend/notices"
import { onManifestCheck, publicIndex } from "@/lib/backend/publicData"
import { useAccountStore } from "@/stores/accountStore"
import { useNoticeStore } from "@/stores/noticeStore"
import { usePublicDataStore, watchPublicData } from "@/stores/publicDataStore"
import { watchOnlineReads } from "./OnlineReadToast"

vi.mock("@/lib/backend/notices", async importOriginal => ({
  ...(await importOriginal<object>()),
  cachedNotices: vi.fn(async () => ({ notices: [], fetchedAt: null, failed: false })),
  fetchNotices: vi.fn(),
}))
vi.mock("@/lib/backend/publicData", () => ({ publicIndex: vi.fn(), onManifestCheck: vi.fn() }))

const { names, body } = text.onlineData
const MINUTE = 60_000
const board = vi.mocked(fetchNotices)
const index = vi.mocked(publicIndex)
const failedBoard: NoticeList = { notices: [], fetchedAt: null, failed: true }

type Button = ReactElement<{ onPress: () => void }>
/** What `notice` gives a toast for its description: the text, then the row of buttons. */
type Description = ReactElement<{ children: [string, ReactElement<{ children: Button[] }>] }>

const toasts = () => toast.getQueue().visibleToasts
const parts = () => toasts().map(t => (t.content.description as Description).props.children)
const says = () => parts().map(([says]) => says)
const press = () => parts()[0]?.[1].props.children[0]?.props.onPress()
const closeByHand = () => toast.close(toasts()[0]?.key ?? "")

const account = (uid: number) => ({ uid, token: uid, snapshots: [] }) as AccountGroup
const readNotices = () => useNoticeStore.getState().load("cn_gf01")
const readIndex = usePublicDataStore.getState().load
const online = () => {
  board.mockImplementation(async () => ({ notices: [], fetchedAt: Date.now(), failed: false }))
  index.mockResolvedValue(null)
}
const offline = () => {
  board.mockResolvedValue(failedBoard)
  // The copy on disk is still answered for: none.
  index.mockImplementation(async (_kind, refresh) => {
    if (refresh) throw new Error("offline")
    return null
  })
}

let stop = () => {}
beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 30) })
  useAccountStore.setState({ group: account(100_000_001) })
  useNoticeStore.setState(useNoticeStore.getInitialState())
  // A check later than any before, so that no read is too soon after another test's.
  usePublicDataStore.setState(s => ({
    ...usePublicDataStore.getInitialState(),
    check: s.check + 1,
  }))
  offline()
  stop = watchOnlineReads()
})
afterEach(() => {
  stop()
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe("toast of online data that cannot be read", () => {
  it("tries once more by itself before it says anything", async () => {
    await readNotices()
    expect(board).toHaveBeenCalledTimes(1)
    expect(toasts()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(board).toHaveBeenCalledTimes(2)
    expect(says()).toEqual([body([names.notices])])
  })

  it("says nothing of a slip", async () => {
    await readNotices()
    online()
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    expect(board).toHaveBeenCalledTimes(2)
    expect(toasts()).toHaveLength(0)
  })

  it("does not take a new check's read, right after the first, for the second try", async () => {
    await readIndex("wishes")
    usePublicDataStore.setState(s => ({ check: s.check + 1 }))
    await readIndex("wishes")
    expect(toasts()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(says()).toEqual([body([names.wishes])])
  })

  it("lists all kinds in one toast, changed in place, and closes it once all are read", async () => {
    await readIndex("wishes")
    await vi.advanceTimersByTimeAsync(MINUTE)
    const [first] = toasts()
    await Promise.all([readNotices(), readIndex("characters")])
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(says()).toEqual([body([names.notices, names.wishes, names.characters])])
    expect(toasts()[0]?.key).toBe(first?.key)
    index.mockResolvedValue(null)
    await vi.advanceTimersByTimeAsync(6 * MINUTE)
    expect(says()).toEqual([body([names.notices])])
    online()
    await vi.advanceTimersByTimeAsync(6 * MINUTE)
    expect(toasts()).toHaveLength(0)
  })

  it("reads failed notices again every 5 minutes, read ones not before 3 hours", async () => {
    await readNotices()
    await vi.advanceTimersByTimeAsync(MINUTE)
    board.mockClear()
    await vi.advanceTimersByTimeAsync(15 * MINUTE)
    expect(board).toHaveBeenCalledTimes(3)
    online()
    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    board.mockClear()
    await vi.advanceTimersByTimeAsync(170 * MINUTE)
    await readNotices()
    expect(board).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    await readNotices()
    expect(board).toHaveBeenCalledTimes(1)
  })

  it("stays away once closed, until all has been read and fails again", async () => {
    await readNotices()
    await vi.advanceTimersByTimeAsync(MINUTE)
    closeByHand()
    await readIndex("wishes")
    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(toasts()).toHaveLength(0)
    online()
    await vi.advanceTimersByTimeAsync(6 * MINUTE)
    offline()
    await readIndex("wishes")
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(says()).toEqual([body([names.wishes])])
  })

  it("reads the failed kinds at once on Retry, and is back if they fail again", async () => {
    await Promise.all([readNotices(), readIndex("wishes")])
    await vi.advanceTimersByTimeAsync(MINUTE)
    board.mockClear()
    index.mockClear()
    press()
    expect(toasts()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(0)
    expect(board).toHaveBeenCalledTimes(1)
    expect(index).toHaveBeenCalledWith("wishes", true)
    expect(index.mock.calls.every(([kind]) => kind === "wishes")).toBe(true)
    expect(says()).toEqual([body([names.notices, names.wishes])])
    online()
    press()
    await vi.advanceTimersByTimeAsync(0)
    expect(toasts()).toHaveLength(0)
  })

  it("says nothing when only the checks cannot be listened for", async () => {
    vi.mocked(onManifestCheck).mockRejectedValue(new Error("no events"))
    watchPublicData()
    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(usePublicDataStore.getState().failed.wishes).toBe(true)
    expect(toasts()).toHaveLength(0)
    expect(index).not.toHaveBeenCalled()
  })

  it("drops the notices of a server no longer shown", async () => {
    await readNotices()
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(toasts()).toHaveLength(1)
    board.mockClear()
    useAccountStore.setState({ group: account(600_000_001) })
    expect(toasts()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(board).not.toHaveBeenCalled()
  })
})
