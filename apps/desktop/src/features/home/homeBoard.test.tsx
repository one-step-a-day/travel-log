// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { Account } from "@/domain/account"
import type { AccountGroup } from "@/domain/accounts"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { useNewestAccount } from "@/stores/accountStore"
import { HomeBoard } from "./HomeBoard"

vi.hoisted(() => {
  vi.stubGlobal("location", { hash: "" })
  vi.stubGlobal("addEventListener", () => {})
})
vi.mock("@/stores/accountStore", async importOriginal => ({
  ...(await importOriginal<object>()),
  useNewestAccount: vi.fn(),
}))

const h = text.home
/** A made-up account with no snapshots listed. */
const group: AccountGroup = { uid: 100000001, token: 1, snapshots: [] }

function page(newest: Partial<ReturnType<typeof useNewestAccount>>) {
  vi.mocked(useNewestAccount).mockReturnValue({
    snapshot: undefined,
    account: undefined,
    reading: false,
    error: undefined,
    ...newest,
  })
  return renderToStaticMarkup(<HomeBoard group={group} />)
}

describe("the home page without today's cards", () => {
  it("says the newest snapshot could not be read, and why", () => {
    const html = page({ error: "made up" })
    expect(html).toContain(h.noToday)
    expect(html).toContain(text.withReason(text.snapshot.loadFailed, "made up"))
  })

  it("says that only summaries are kept", () => {
    const html = page({})
    expect(html).toContain(h.noToday)
    expect(html).toContain(h.summariesOnly)
  })

  it("says nothing while the snapshot is read, nor with the cards there", () => {
    expect(page({ reading: true })).not.toContain(h.noToday)
    const account: Account = {
      characters: [],
      weapons: [],
      artifacts: [],
      materials: new Map(),
      characterInfo: new Map(),
    }
    const snapshot = { id: 1, takenAt: Date.now(), hasRaw: true } as Snapshot
    const html = page({ account, snapshot })
    expect(html).not.toContain(h.noToday)
    expect(html).toContain(text.tasks.todo)
  })
})
