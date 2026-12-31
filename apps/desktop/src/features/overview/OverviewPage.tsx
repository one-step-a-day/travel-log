// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useState } from "react"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { text } from "@/i18n"
import { isHead, type Snapshot } from "@/lib/backend"
import { useCurrentSnapshot } from "@/stores/accountStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { AccountHead } from "./AccountHead"
import { ChallengePanel } from "./ChallengePanel"
import { CollectionGrid } from "./CollectionGrid"
import { ConfirmImport } from "./ConfirmImport"
import { ExportMenu } from "./ExportMenu"
import { useEmptyBody } from "./emptyBody"
import { ImportButton } from "./ImportButton"
import { ImportResults } from "./ImportResults"
import { MonthTable } from "./MonthTable"
import { RecentSnapshots, sourceLabel } from "./RecentSnapshots"
import { RegionGrid } from "./RegionGrid"
import { ReviewNotices } from "./ReviewNotices"
import { RosterCards } from "./RosterCards"
import { SnapshotPicker } from "./SnapshotPicker"
import { TrendChart } from "./TrendChart"

/**
 * The account overview, as in the design: account, totals, the current
 * challenges, the world, then the history.
 * Blocks are direct children of the page's root so they rise in one after another. The root is
 * the container its blocks lay themselves out by: one column, two from 760 of content, three
 * from 1280 and the widest from 1560.
 */
export function OverviewPage() {
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const current = useCurrentSnapshot()
  // The page keeps showing the previous snapshot until the next one's export
  // is read, so cards do not vanish and rise again, moving everything below.
  // Its account's list is kept with it, so the header and the history change
  // with the cards when the account does.
  const settled =
    !current.snapshot?.hasRaw || (current.entry !== undefined && current.entry.status !== "loading")
  const [shown, setShown] = useState<typeof current | null>(null)
  if (
    settled &&
    (shown?.snapshot !== current.snapshot ||
      shown?.entry !== current.entry ||
      shown?.list !== current.list ||
      shown?.selected !== current.selected)
  ) {
    setShown(current)
  }
  const { snapshot, list, older, entry } = shown ?? {}
  const account = snapshot?.hasRaw && entry?.status === "ready" ? entry.account : undefined

  return (
    // 1720 of content between the page's margins.
    <div className="@container/overview mx-auto flex max-w-[1768px] flex-col gap-4 p-6">
      <Header snapshot={snapshot} list={list} />
      <ImportResults />
      {snapshots && <ReviewNotices snapshots={snapshots} />}
      {loadError && !snapshots && (
        <Notice tone="err" title={text.overview.loadFailed} detail={loadError} />
      )}
      {snapshots?.length === 0 && <Notice title={text.overview.emptyTitle} detail={emptyBody} />}
      {snapshot && list && (
        <>
          {(!snapshot.hasRaw || entry?.status === "summaryOnly") && (
            <Notice title={text.snapshot.summaryOnly} />
          )}
          {entry?.status === "failed" && (
            <Notice tone="err" title={text.snapshot.loadFailed} detail={entry.message} />
          )}
          <AccountHead account={account} snapshot={snapshot} older={older ?? []} />
          <RosterCards account={account} snapshot={snapshot} />
          {account && <ChallengePanel account={account} takenAt={snapshot.takenAt} />}
          {account && <RegionGrid account={account} />}
          {account && <CollectionGrid account={account} />}
          <History snapshots={list} />
        </>
      )}
      <ConfirmImport />
    </div>
  )
}

/** The title, the source and how many snapshots the account has, not counting head rows. */
function Header({ snapshot, list }: { snapshot?: Snapshot; list?: Snapshot[] }) {
  return (
    <PageHeader
      title={text.overview.title}
      sub={
        snapshot &&
        list &&
        text.overview.source(sourceLabel(snapshot), list.filter(s => !isHead(s)).length)
      }
      slot={
        <>
          <SnapshotPicker />
          <ImportButton menu={<ExportMenu snapshot={snapshot} />} />
        </>
      }
    />
  )
}

/**
 * Mora and Primogems over time, by month, and the snapshot list; all of one account. One under
 * another; from two columns the chart takes a row and the other two share the next; at the
 * widest the three stand side by side.
 */
function History({ snapshots }: { snapshots: Snapshot[] }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @[760px]/overview:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @[1560px]/overview:grid-cols-3 @[1560px]/overview:items-stretch">
      <TrendChart
        snapshots={snapshots}
        className="@[760px]/overview:col-span-2 @[1560px]/overview:col-span-1"
      />
      <MonthTable snapshots={snapshots} />
      <RecentSnapshots snapshots={snapshots} />
    </div>
  )
}
