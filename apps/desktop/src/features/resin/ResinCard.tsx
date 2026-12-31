// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ClipboardList, Zap } from "lucide-react"
import { type ReactNode, useMemo } from "react"
import { Bar } from "@/components/Bar"
import { CardEmpty } from "@/components/CardEmpty"
import { CardHeader } from "@/components/CardHeader"
import { LinkButton } from "@/components/LinkButton"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import { isUnknown } from "@/domain/customCharacter"
import { currentBosses, projectResin, resinUntil, WEEKLY_DISCOUNTS } from "@/domain/daily"
import { farmNeeds } from "@/domain/farm"
import { lastWeeklyReset, nextDailyReset, serverZone } from "@/domain/gameTime"
import type { MaterialTotal, Plan } from "@/domain/plan"
import { domainDay, tomorrowDay } from "@/domain/planner"
import { shareResin } from "@/domain/resinDay"
import { resinTerms } from "@/domain/resinEstimate"
import { burstFor, type ResinState, resinState } from "@/domain/resinPlan"
import { farmToday } from "@/domain/today"
import { usePlanOf } from "@/features/planner/usePlannerCards"
import { formatCountdown } from "@/features/tasks/taskText"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { navigate } from "@/lib/route"
import { usePlannerStore } from "@/stores/plannerStore"
import { usePublicDataStore } from "@/stores/publicDataStore"
import { ReadySteps } from "./ReadySteps"
import { ResinBudget } from "./ResinBudget"
import { ResinRows } from "./ResinRows"
import { ResinSettings } from "./ResinSettings"
import { useResinPrefs } from "./resinPrefs"
import { freeText, tomorrowLine } from "./resinText"
import { useClaimedBosses } from "./useClaimedBosses"

const r = text.resinPlan
const CONDENSED = "CondensedResin"
const NO_NEEDS = { needs: [], afterWeekly: 0 }

type Props = {
  account: Account
  /** The account's newest, which `account` is read from. */
  snapshot: Snapshot
  /** All of the account's. */
  snapshots: readonly Snapshot[]
  now: number
  /** The card's reminder bell. */
  bell: ReactNode
  className?: string
}

/**
 * What to spend today's resin on: what there is till the daily reset, shared among what the plan
 * is short of in the order it is best spent, with what it does not reach below a line; what the
 * bag already pays for comes first, what takes no resin last.
 */
export function ResinCard({ account, snapshot, snapshots, now, bell, className }: Props) {
  const { takenAt } = snapshot
  const { uid, plan, ready, failed, cards, totals } = usePlanOf(snapshot, account, true)
  const error = usePlannerStore(s => s.error)
  const [prefs, setPrefs] = useResinPrefs()
  const zone = serverZone(uid)
  const claimed = useClaimedBosses(account, snapshot, snapshots, lastWeeklyReset(now, zone))
  // No plan to read: no UID to keep one by, or it could not be read.
  const blocked =
    uid === null ? text.planner.noUidDetail : failed ? r.planFailed(error ?? "") : undefined
  const known = ready && !blocked
  const planned = known && plan.goals.some(goal => !goal.off)

  const { tasks } = account
  const resin = tasks?.resin && projectResin(tasks.resin, now)
  const usable = tasks?.resin && resinUntil(tasks.resin, now, nextDailyReset(now, zone))
  const halves = tasks?.weeklyBosses && currentBosses(tasks.weeklyBosses, takenAt, now, zone)
  const burst = burstFor(account, now)
  const { items, training } = resinState(account, now)
  const held = items.find(item => item.key === CONDENSED)?.count ?? 0
  const wishes = usePublicDataStore(s => s.wishes)
  // biome-ignore lint/correctness/useExhaustiveDependencies: made anew for other wish data
  const farm = useMemo(
    () =>
      planned
        ? farmNeeds(cards, totals, {
            ...resinTerms(account, plan, takenAt, now),
            today: domainDay(now, zone),
            tomorrow: tomorrowDay(now, zone),
            claimed,
          })
        : NO_NEEDS,
    [planned, cards, totals, account, plan, takenAt, now, zone, claimed, wishes],
  )
  const day = shareResin(farm, {
    purse:
      usable === undefined ? undefined : { resin: usable, condensed: prefs.condensed ? held : 0 },
    halves: halves?.left,
    weekHalves: halves?.limit ?? WEEKLY_DISCOUNTS,
    burst: burst !== undefined,
    // What the plan leaves is not known till it is read.
    prefs: known ? prefs : { ...prefs, allHalves: false, rest: "none" },
  })
  const listed = [...day.today, ...day.later].some(row => row.need)
  const free = planned ? freeText(totals) : undefined

  return (
    <Panel aria-label={r.title} className={cn("min-w-0 gap-0 px-4 pt-3 pb-2", className)}>
      <CardHeader title={r.title} icon={Zap}>
        <div className="-mr-1.5 flex items-center">
          <ResinSettings prefs={prefs} onChange={setPrefs} />
          {bell}
        </div>
      </CardHeader>
      <ResinBudget
        resin={resin && usable !== undefined ? { ...resin, usable } : undefined}
        halves={halves}
        // Nobody's bag is empty: such a list was not in the file.
        items={account.materials.size > 0 ? items : undefined}
        now={now}
      />
      {planned && <ReadySteps cards={cards} />}
      <ResinRows
        day={day}
        known={usable !== undefined}
        burstLeft={burst && formatCountdown(burst.end - now)}
      />
      {(ready || blocked) && !listed && (
        <NoNeeds plan={plan} blocked={blocked} totals={totals} now={now} zone={zone} />
      )}
      {(free || training) && <Foot free={free} training={training} />}
    </Panel>
  )
}

type NoNeedsProps = {
  plan: Plan
  /** Why there is no plan to read. */
  blocked?: string
  totals: ReadonlyMap<string, MaterialTotal>
  now: number
  zone: ReturnType<typeof serverZone>
}

/** Why nothing of the plan is listed. */
function NoNeeds({ plan, blocked, totals, now, zone }: NoNeedsProps) {
  const link = <LinkButton label={r.planner} onPress={() => navigate("planner")} />
  if (blocked) return <CardEmpty icon={ClipboardList}>{blocked}</CardEmpty>
  if (plan.goals.length === 0) {
    return (
      <CardEmpty icon={ClipboardList} title={r.empty.noPlan} action={link}>
        {r.empty.noPlanDetail}
      </CardEmpty>
    )
  }
  if (plan.goals.every(goal => goal.off)) {
    return <CardEmpty icon={ClipboardList} title={r.empty.allOff} action={link} />
  }
  const short = [...totals.values()].some(total => !isUnknown(total.key) && total.have < total.need)
  if (!short) return <CardEmpty icon={ClipboardList} title={r.empty.enough} action={link} />
  const domains = !plan.resinSkips?.includes("domain")
  const tomorrow = domains ? farmToday(totals, tomorrowDay(now, zone)) : []
  return (
    <CardEmpty icon={ClipboardList} title={r.empty.notToday}>
      {tomorrow.length > 0 && tomorrowLine(tomorrow)}
    </CardEmpty>
  )
}

type FootProps = { free?: string; training: ResinState["training"] }

/** What takes no resin, and the training event's count of the resin spent. */
function Foot({ free, training }: FootProps) {
  return (
    <div className="mt-auto flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 border-(--separator) border-t py-1.5 text-[11px] text-muted">
      {free && <span className="min-w-0">{r.free(free)}</span>}
      {training && (
        <Tip content={r.training.tip} className="tabular ml-auto flex items-center gap-2">
          {r.training.title}
          <Bar value={training.spent / training.goal} className="w-16" />
          {r.training.value(training.spent, training.goal)}
        </Tip>
      )}
    </div>
  )
}
