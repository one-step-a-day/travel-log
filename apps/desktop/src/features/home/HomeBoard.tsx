// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useMemo } from "react"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { Tip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import type { AccountGroup } from "@/domain/accounts"
import { versionSpan } from "@/domain/calendar"
import { gameDate, nextDailyReset, nextWeeklyReset, serverZone, type Zone } from "@/domain/gameTime"
import { BetterGiScheduleRecovery } from "@/features/bettergi/BetterGiScheduleRecovery"
import { ReminderBell } from "@/features/reminders/ReminderBell"
import { ResinCard } from "@/features/resin/ResinCard"
import { TodoCard } from "@/features/tasks/TodoCard"
import { formatCountdown } from "@/features/tasks/taskText"
import { useTaskBoard } from "@/features/tasks/useTaskBoard"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { formatDateTime } from "@/lib/format"
import { useNow } from "@/lib/useNow"
import { useNewestAccount } from "@/stores/accountStore"
import { LatestCard } from "./LatestCard"
import { UsageCard } from "./UsageCard"
import { WishesCard } from "./WishesCard"

const h = text.home

/**
 * One column, two from 760 of content and three from 1280. Read and tabbed through as laid
 * out, whichever cards come first.
 */
const GRID =
  "grid grid-cols-[minmax(0,1fr)] gap-4 [reading-flow:grid-order] @[760px]/home:grid-cols-2 @[1280px]/home:grid-cols-3"
/** Wide enough for cards side by side, the lower rows rise in after the first. */
const SECOND_ROW = "@[760px]/home:[--rise-delay:140ms]"
/** In one column, what to do today comes before the wishes and the time played. */
const FIRST_ALONE = "@max-[760px]/home:order-first"
/** In three columns, beside a card of one. */
const TWO_OF_THREE = "@[1280px]/home:col-span-2"

/**
 * The home page with an account: what there is to do in the game now. The
 * game's date and what is counted down to, the wishes, the time played, what
 * to spend today's resin on, the to-do and the newest snapshot. Always of the
 * account's newest snapshot, whatever the overview shows.
 */
export function HomeBoard({ group }: { group: AccountGroup }) {
  const now = useNow()
  const { uid, snapshots } = group
  const { snapshot, account, reading, error } = useNewestAccount(group)
  const zone = serverZone(uid)
  return (
    // 1720 of content between the page's margins.
    <div className="@container/home mx-auto flex max-w-[1768px] flex-col gap-4 p-6">
      <Header now={now} zone={zone} />
      <BetterGiScheduleRecovery />
      {/* Not before the account is read: its cards would push the others down. */}
      {!reading && (
        <div className={GRID}>
          <WishesCard uid={uid} now={now} />
          <UsageCard snapshots={snapshots} now={now} zone={zone} className={TWO_OF_THREE} />
          {account && snapshot ? (
            <TodayCards group={group} account={account} snapshot={snapshot} now={now} />
          ) : (
            <NoToday error={error} />
          )}
          <LatestCard group={group} now={now} className={cn("col-span-full", SECOND_ROW)} />
        </div>
      )}
    </div>
  )
}

type TodayProps = { group: AccountGroup; account: Account; snapshot: Snapshot; now: number }

/** Today's resin and the to-do, with their reminders' bells. */
function TodayCards({ group, account, snapshot, now }: TodayProps) {
  const { uid, snapshots } = group
  // The account's UID, which its newest snapshot may lack.
  const own = useMemo(() => ({ ...snapshot, uid }), [snapshot, uid])
  const board = useTaskBoard(account, own, now)
  const className = cn(FIRST_ALONE, SECOND_ROW)
  return (
    <>
      <ResinCard
        account={account}
        snapshot={own}
        snapshots={snapshots}
        now={now}
        bell={<ReminderBell card="resin" uid={uid} />}
        className={className}
      />
      <TodoCard
        board={board}
        uid={uid}
        now={now}
        bell={<ReminderBell card="todo" uid={uid} />}
        className={cn(className, TWO_OF_THREE)}
      />
    </>
  )
}

/** Why today's resin and the to-do are not there: the newest export's `error`, or none is kept. */
function NoToday({ error }: { error: string | undefined }) {
  return (
    <div className={cn("col-span-full", FIRST_ALONE, SECOND_ROW)}>
      <Notice
        tone={error === undefined ? "info" : "err"}
        title={h.noToday}
        detail={
          error === undefined ? h.summariesOnly : text.withReason(text.snapshot.loadFailed, error)
        }
      />
    </div>
  )
}

/**
 * The game's date on the account's server, which turns at 04:00 there, the two resets and the
 * next version, counted down.
 */
function Header({ now, zone }: { now: number; zone: Zone }) {
  const { month, day, weekday } = gameDate(now, zone)
  const version = versionSpan(now)
  return (
    <PageHeader
      title={h.date(month, day, weekday)}
      slot={
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <Countdown label={h.dailyReset} at={nextDailyReset(now, zone)} now={now} />
          <Countdown label={h.weeklyReset} at={nextWeeklyReset(now, zone)} now={now} />
          <Countdown
            label={h.versionUpdate}
            at={version.end}
            now={now}
            tip={h.versionTip(formatDateTime(version.end))}
          />
        </div>
      }
    />
  )
}

type CountdownProps = { label: string; at: number; now: number; tip?: string }

function Countdown({ label, at, now, tip }: CountdownProps) {
  return (
    <Tip as="div" content={tip ?? formatDateTime(at)} className="flex flex-col items-end">
      <span className="text-[12px] text-muted">{label}</span>
      <span className="tabular font-semibold text-[20px] leading-tight">
        {formatCountdown(at - now)}
      </span>
    </Tip>
  )
}
