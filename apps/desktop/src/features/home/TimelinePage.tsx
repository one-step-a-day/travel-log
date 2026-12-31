// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { EmptyLine } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import type { AccountGroup } from "@/domain/accounts"
import { serverZone } from "@/domain/gameTime"
import { shownNotices } from "@/domain/notices"
import { text } from "@/i18n"
import { formatDateTime } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useNow } from "@/lib/useNow"
import { useNewestAccount } from "@/stores/accountStore"
import { useNoticeStore, useNotices } from "@/stores/noticeStore"
import { usePublicDataStore } from "@/stores/publicDataStore"
import { BoardTimeline, Timeline } from "./EventTimeline"

const t = text.home.notices

/**
 * The wishes and events the game's announcement board lists, on a timeline.
 * Events on the account's to-do say whether they are done. Read when the page
 * shows, and again every few hours.
 */
export function TimelinePage({ group }: { group: AccountGroup }) {
  const now = useNow()
  const { uid } = group
  const { account, snapshot } = useNewestAccount(group)
  // Which wish a notice is of, and its items, come from the wish data.
  usePublicDataStore(s => s.wishes)
  const notices = shownNotices(useNotices(uid), now)
  const fetchedAt = useNoticeStore(s => s.fetchedAt)
  const failed = useNoticeStore(s => s.failed)
  const shared = { notices, now, zone: serverZone(uid) }
  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-4 p-6">
      <PageHeader
        title={text.home.timeline}
        parent={{ label: text.nav.home, onPress: () => navigate("home") }}
        sub={
          fetchedAt !== null && (
            <Tip content={t.source}>
              {failed ? t.stale(formatDateTime(fetchedAt)) : t.readAt(formatDateTime(fetchedAt))}
            </Tip>
          )
        }
      />
      <Panel aria-label={text.home.timeline} className="min-w-0">
        {notices.length === 0 ? (
          <EmptyLine>{fetchedAt === null ? (failed ? t.failed : t.reading) : t.none}</EmptyLine>
        ) : account && snapshot ? (
          <BoardTimeline {...shared} uid={uid} account={account} snapshot={snapshot} />
        ) : (
          <Timeline {...shared} board={null} />
        )}
      </Panel>
    </div>
  )
}
