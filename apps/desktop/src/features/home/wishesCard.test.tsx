// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { text } from "@/i18n"
import type { GameNotice } from "@/lib/backend/notices"
import { WishesCard } from "./WishesCard"

/** `start` is 7 December 2026, 04:00 on China's clock. */
const { DAY, start, shown } = vi.hoisted(() => {
  vi.stubGlobal("location", { hash: "" })
  vi.stubGlobal("addEventListener", () => {})
  return { DAY: 86_400_000, start: Date.UTC(2026, 11, 6, 20), shown: { notices: [] as unknown[] } }
})
vi.mock("@/stores/noticeStore", () => ({
  useNotices: () => shown.notices,
  useNoticeStore: () => false,
}))

const notice = (id: number, wish: boolean): GameNotice => ({
  id,
  wish,
  name: "Fake",
  title: "Fake",
  start,
  end: start + 10 * DAY,
  image: null,
  sections: [],
})

describe("what starts next on the wishes card", () => {
  it("has its day on the account's server, whatever the computer's time zone", () => {
    shown.notices = [notice(1, false)]
    const card = (uid: number) =>
      renderToStaticMarkup(<WishesCard uid={uid} now={start - 3 * DAY} />)
    expect(card(100000001)).toContain(text.home.wishes.starts("12-07"))
    expect(card(600000001)).toContain(text.home.wishes.starts("12-06"))
  })
})

describe("the wishes running", () => {
  it("leave no gap: the last of an odd number is across the card", () => {
    const across = (count: number) => {
      shown.notices = Array.from({ length: count }, (_, i) => notice(i + 1, true))
      const card = renderToStaticMarkup(<WishesCard uid={100000001} now={start + DAY} />)
      return card.split("col-span-2").length - 1
    }
    expect([1, 2, 3, 4].map(across)).toEqual([1, 0, 1, 0])
  })
})
