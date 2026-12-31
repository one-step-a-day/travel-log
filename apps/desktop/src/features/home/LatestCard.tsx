// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { History } from "lucide-react"
import { LabeledList } from "@/components/Delta"
import { LinkButton } from "@/components/LinkButton"
import { Panel } from "@/components/Panel"
import { StatusDot } from "@/components/StatusDot"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { type AccountGroup, liveUid } from "@/domain/accounts"
import { describeChange, sourceLabel } from "@/features/overview/RecentSnapshots"
import { historyItems } from "@/features/overview/sessions"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { formatDateTime, formatWhen } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useCaptureStore } from "@/stores/captureStore"

const t = text.home

type Row = {
  snapshot: Snapshot
  live: boolean
  change: ReturnType<typeof describeChange>
  first: boolean
}

/**
 * The account's newest row as the overview's history has it: a login as a
 * whole, else the newest snapshot against the one before.
 */
function newestRow(snapshots: Snapshot[]): Row | null {
  const item = historyItems(snapshots)[0]
  if (!item) return null
  if (item.kind === "session") {
    const { newest, oldest } = item
    const change = newest === oldest ? null : describeChange(newest, [oldest])
    return { snapshot: newest, live: item.live, change, first: false }
  }
  const older = snapshots.slice(item.index + 1)
  return {
    snapshot: item.snapshot,
    live: false,
    change: describeChange(item.snapshot, older),
    first: older.length === 0,
  }
}

type Props = { group: AccountGroup; now: number; className?: string }

/**
 * The account's newest snapshot on two lines: from where, then when and what changed in the
 * totals.
 */
export function LatestCard({ group, now, className }: Props) {
  const liveNow = useCaptureStore(s => liveUid(s.status))
  const row = newestRow(group.snapshots)
  if (!row) return null
  const live = row.live || (group.uid !== null && group.uid === liveNow)
  const { takenAt } = row.snapshot
  return (
    <Panel aria-label={t.latest} className={cn("min-w-0 gap-0.5 px-4 pt-2 pb-2", className)}>
      <div className="flex min-h-7 items-center gap-2">
        <History aria-hidden size={14} className="flex-none text-muted" />
        <h2 className="font-semibold text-[13px]">{t.latest}</h2>
        <Tag>{sourceLabel(row.snapshot)}</Tag>
        <div className="-mr-1.5 ml-auto">
          <LinkButton label={t.openOverview} onPress={() => navigate("overview")} />
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 text-[12px]">
        {live ? (
          <StatusDot tone="ok" halo className="font-semibold text-[14px]">
            {text.snapshot.live}
          </StatusDot>
        ) : (
          <Tip className="tabular font-semibold text-[14px]" content={formatDateTime(takenAt)}>
            {formatWhen(takenAt, now)}
          </Tip>
        )}
        {/* Keyed by what it says, so new totals while playing fade in. */}
        <span
          key={JSON.stringify(row.change)}
          data-rise
          className={cn("tabular", !row.change && "text-muted")}
        >
          {row.change ? (
            <LabeledList items={row.change} />
          ) : row.first ? (
            text.overview.first
          ) : (
            text.overview.unchanged
          )}
        </span>
      </div>
    </Panel>
  )
}
