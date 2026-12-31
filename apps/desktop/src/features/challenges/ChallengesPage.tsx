// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Drama, type LucideIcon, MoonStar, Skull } from "lucide-react"
import { useMemo, useState } from "react"
import { CardEmpty } from "@/components/CardEmpty"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { Panel } from "@/components/Panel"
import { Segmented } from "@/components/Segmented"
import { SnapshotLine } from "@/components/SnapshotLine"
import { TabFrame } from "@/components/TabFrame"
import { listedPeriods } from "@/domain/abyssBook"
import { serverZone } from "@/domain/gameTime"
import { stygianSeasons } from "@/domain/overviewData"
import { listedSeasons } from "@/domain/stygianBook"
import { listedTheater } from "@/domain/theaterBook"
import { useEmptyBody } from "@/features/overview/emptyBody"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { navigate, useRoute } from "@/lib/route"
import { shownGroup, useAccountStore, useCurrentAccount } from "@/stores/accountStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { AbyssView } from "./AbyssView"
import { useChallengeHistory } from "./challengeHistory"
import { StygianView } from "./StygianView"
import { TheaterView } from "./TheaterView"
import { useEntryScroll } from "./useEntryScroll"

const t = text.challengePage
/** The challenges in the overview's order; the route's parameter names one, none the first. */
const VIEWS = ["abyss", "theater", "stygian"] as const
type View = (typeof VIEWS)[number]
const ICONS: Record<View, LucideIcon> = { abyss: MoonStar, theater: Drama, stygian: Skull }
const ID_BASE = "challenges"

/**
 * The past periods of the Spiral Abyss, the Imaginarium Theater and the Stygian Onslaught, as far
 * as the shown snapshot and the ones kept before it tell. The root is the container the views lay
 * themselves out by.
 */
export function ChallengesPage() {
  const route = useRoute()
  // The page stays mounted behind the others: it follows the address only while it is in front.
  const [view, setView] = useState<View>("abyss")
  const named = VIEWS.find(v => v === route.param) ?? "abyss"
  if (route.page === "challenges" && named !== view) setView(named)
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const { snapshot, entry, account } = useCurrentAccount()
  // The views start over with another account, each back at all its periods: the UID of the
  // account, which another snapshot of it does not change.
  const owner = useAccountStore(s => shownGroup(s)?.uid ?? null)
  const pickHere = useEntryScroll(view, owner)
  // A snapshot that is a summary only has no account to tell its server: the theater's seasons
  // kept of the exports that are gone still show, on the server of the UID it is listed under.
  const zone = serverZone(account ? account.player?.uid : owner)
  const takenAt = snapshot?.takenAt
  // The kept exports are read only once the theater is looked at, or an Abyss that has periods.
  const history = useChallengeHistory(
    view === "theater" || (view === "abyss" && !!account?.endgame?.abyss?.length),
  )
  const abyss = useMemo(
    () =>
      account && takenAt !== undefined
        ? listedPeriods(account, takenAt, zone, history.chambers)
        : undefined,
    [account, takenAt, zone, history],
  )
  const stygian = useMemo(
    () =>
      account && takenAt !== undefined
        ? listedSeasons(account.endgame?.stygian, stygianSeasons(zone), takenAt, account.events)
        : undefined,
    [account, takenAt, zone],
  )
  const theater = useMemo(
    () =>
      takenAt !== undefined && history.sights
        ? listedTheater(history.sights, takenAt, zone, account?.theaterPast)
        : undefined,
    [takenAt, history, zone, account],
  )
  // Which the theater's seasons are from: the game's screen once it told any, else the snapshots.
  const theaterSource = account?.theaterPast?.length ? t.theater.updatedBy : t.theater.source
  const recorded = abyss?.filter(period => period.record).length ?? 0
  const lines: Record<View, readonly string[]> = {
    abyss: recorded > 0 ? [t.summary(recorded), t.updatedBy] : [t.source],
    stygian: stygian?.length
      ? [t.onRecord(stygian.length), t.stygian.updatedBy]
      : [t.stygian.updatedBy],
    theater:
      history.error !== undefined
        ? []
        : !theater
          ? [t.theater.reading]
          : theater.length > 0
            ? [t.onRecord(theater.length), theaterSource]
            : [theaterSource],
  }
  return (
    // 1720 of content between the page's margins, as on the overview.
    <div className="@container/challenges mx-auto flex max-w-[1768px] flex-col gap-4 p-6">
      <PageHeader
        title={text.challenges.title}
        sub={
          account &&
          snapshot && (
            // The header wraps by its widest line. The other views' lines take their width and no
            // height, so that the tabs sit in the same place whichever view is shown.
            <span className="flex flex-col">
              {VIEWS.map(v => (
                <span
                  key={v}
                  aria-hidden={v !== view || undefined}
                  className={cn(v !== view && "invisible h-0 overflow-hidden")}
                >
                  <SnapshotLine snapshot={snapshot} parts={lines[v]} />
                </span>
              ))}
            </span>
          )
        }
        slot={
          <Segmented
            mode="tab"
            idBase={ID_BASE}
            label={t.viewLabel}
            value={view}
            options={VIEWS.map(v => {
              const Icon = ICONS[v]
              return {
                value: v,
                label: (
                  <span className="flex items-center gap-1.5">
                    <Icon aria-hidden className="size-3.5 flex-none" />
                    {text.challenges[v]}
                  </span>
                ),
              }
            })}
            onPick={v => {
              pickHere(v)
              navigate("challenges", v === "abyss" ? undefined : v)
            }}
          />
        }
      />
      {loadError && !snapshots && (
        <Notice tone="err" title={text.overview.loadFailed} detail={loadError} />
      )}
      {snapshots?.length === 0 && <Notice title={text.overview.emptyTitle} detail={emptyBody} />}
      {snapshot && (!snapshot.hasRaw || entry?.status === "summaryOnly") && (
        <Notice title={text.snapshot.summaryOnly} />
      )}
      {entry?.status === "failed" && (
        <Notice tone="err" title={text.snapshot.loadFailed} detail={entry.message} />
      )}
      <TabFrame
        value={view}
        order={VIEWS}
        idBase={ID_BASE}
        // Kept while another is shown, so each stays on the period picked in it for this account.
        keep={VIEWS}
        panelClassName="flex flex-col gap-4"
        render={shown =>
          // Without an account the notices above say why the Abyss and the Onslaught are empty.
          // The theater needs only a snapshot: its seasons are read apart from the account.
          snapshot && (
            <>
              {shown !== "stygian" && history.error !== undefined && (
                <Notice tone="err" title={t.historyFailed} detail={history.error} />
              )}
              {account && shown === "abyss" && abyss && (
                <AbyssView key={owner} periods={abyss} account={account} zone={zone} />
              )}
              {shown === "stygian" && stygian && (
                <StygianView key={owner} seasons={stygian} zone={zone} />
              )}
              {shown === "theater" && theater && (
                <TheaterView key={owner} seasons={theater} zone={zone} />
              )}
              {shown === "theater" && !theater && history.error === undefined && (
                <Panel aria-label={text.challenges.theater} className="min-h-[280px]">
                  <CardEmpty icon={Drama} title={t.theater.reading} />
                </Panel>
              )}
            </>
          )
        }
      />
    </div>
  )
}
