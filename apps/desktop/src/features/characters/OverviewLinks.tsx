// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  type LucideIcon,
  Sparkles,
  Users,
} from "lucide-react"
import { type ReactNode, useEffect, useMemo } from "react"
import { GameIcon } from "@/components/GameIcon"
import { CARD_CLICK } from "@/components/Panel"
import { Tag } from "@/components/Tag"
import type { Account } from "@/domain/account"
import { wielderKey } from "@/domain/builds"
import type { GearData } from "@/domain/gear"
import { partiesOf } from "@/domain/gearParties"
import { characterData } from "@/domain/names"
import type { Card } from "@/domain/plan"
import { compareStages, TALENTS } from "@/domain/planner"
import { itemIdOf, itemPulls } from "@/domain/wishes"
import { stageLabel } from "@/features/planner/GoalCard"
import { usePlannerCards } from "@/features/planner/usePlannerCards"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDate } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useGearViewStore } from "@/stores/gearViewStore"
import { useWishStore } from "@/stores/wishStore"

const t = text.characterDetail.links

type Props = {
  account: Account
  gear: GearData
  uid: number | undefined
  characterKey: string
  className?: string
}

/** The ways to the character elsewhere: its parties, its goal in the planner and its wishes. */
export function OverviewLinks({ account, gear, uid, characterKey, className }: Props) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <PartyLink account={account} gear={gear} characterKey={characterKey} />
      {uid !== undefined && <PlanLink characterKey={characterKey} />}
      {uid !== undefined && <WishLink uid={uid} characterKey={characterKey} />}
    </div>
  )
}

/** How many parties the character is in, with the members of the one in use, else of the first. */
function PartyLink({
  account,
  gear,
  characterKey,
}: Pick<Props, "account" | "gear" | "characterKey">) {
  const parties = useMemo(() => {
    const { saved, game } = partiesOf(account, gear)
    const wielder = wielderKey(characterKey)
    return [...saved, ...game].filter(({ members }) =>
      members.some(key => wielderKey(key) === wielder),
    )
  }, [account, gear, characterKey])
  const party = parties.find(({ current }) => current) ?? parties[0]
  return (
    <Link
      icon={Users}
      label={t.party}
      onPress={() => {
        useGearViewStore.getState().showParty(party?.id ?? null)
        navigate("gear")
      }}
    >
      <Strong>{parties.length}</Strong>
      {party && (
        <span className="flex">
          {party.members.map(key => {
            const { name, icon } = characterData(key)
            return (
              <GameIcon
                key={key}
                icon={icon}
                label={name}
                className="-ml-1.5 size-6 rounded-full bg-surface-secondary text-[11px] ring-2 ring-surface first:ml-0"
              />
            )
          })}
        </span>
      )}
    </Link>
  )
}

/** What the planner has the character raised to, and how that stands. */
function PlanLink({ characterKey }: { characterKey: string }) {
  const { cards, ready } = usePlannerCards()
  const card = cards.find(({ goal }) => goal.kind === "character" && goal.key === characterKey)
  const short = card?.lines.filter(({ have, need }) => have < need).length ?? 0
  const raise = card && raiseOf(card)
  return (
    <Link icon={ClipboardList} label={t.plan} onPress={() => navigate("planner", card?.goal.id)}>
      {ready && !card && <span className="min-w-0 truncate leading-6">{t.notPlanned}</span>}
      {raise && (
        <Strong>
          {raise.name}
          <span className="tabular flex items-center gap-1">
            {raise.from}
            <ArrowRight aria-hidden size={13} className="text-muted" />
            <span className="sr-only">{text.characterDetail.need.to}</span>
            {raise.to}
          </span>
        </Strong>
      )}
      {card && !raise && <Strong>{text.planner.status.done}</Strong>}
      {short > 0 && (
        <span className="flex items-center">
          <Tag tone="warn" className="rounded-full">
            {text.planner.status.short(short)}
          </Tag>
        </span>
      )}
    </Link>
  )
}

/** The level still to raise, else the talents: from the lowest of them to the highest aim. */
export function raiseOf({ goal, from, caps }: Pick<Card, "goal" | "from" | "caps">) {
  if (goal.kind !== "character") return undefined
  const { stage, talents } = goal.to
  if (compareStages(from.stage, stage) < 0) {
    return {
      name: text.characterDetail.level,
      from: stageLabel(from.stage, caps),
      to: stageLabel(stage, caps),
    }
  }
  const left = TALENTS.filter(talent => from.talents[talent] < talents[talent])
  if (left.length === 0) return undefined
  return {
    name: text.characterDetail.talents,
    from: Math.min(...left.map(talent => from.talents[talent])),
    to: Math.max(...left.map(talent => talents[talent])),
  }
}

/** When the wish records first have the character; none without a record of it. */
function WishLink({ uid, characterKey }: { uid: number; characterKey: string }) {
  const storeUid = useWishStore(s => s.uid)
  const records = useWishStore(s => s.records)
  useEffect(() => {
    void useWishStore.getState().load(uid)
  }, [uid])
  const itemId = itemIdOf("characters", characterKey)
  const first = useMemo(
    () => (itemId === undefined ? undefined : itemPulls(records, itemId).at(-1)),
    [records, itemId],
  )
  if (storeUid !== uid || !first) return null
  return (
    <Link icon={Sparkles} label={t.wish} onPress={() => navigate("wishes")}>
      <Strong>{formatDate(first.time)}</Strong>
      <span className="leading-6">{t.obtained}</span>
    </Link>
  )
}

type LinkProps = { icon: LucideIcon; label: string; onPress: () => void; children: ReactNode }

function Link({ icon: Icon, label, onPress, children }: LinkProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={cn(
        "glass flex h-11 min-w-0 flex-none items-center gap-1.5 whitespace-nowrap soft-14 border border-border bg-surface px-3 text-[12px] text-muted",
        CARD_CLICK,
      )}
    >
      <Icon aria-hidden size={15} className="flex-none" />
      {label}
      {/* What there is no room for goes to a second line, which is cut off. */}
      <span className="flex h-6 min-w-0 flex-1 flex-wrap items-center gap-x-1.5 overflow-hidden *:h-6">
        {children}
      </span>
      <ChevronRight aria-hidden size={14} className="flex-none" />
    </button>
  )
}

const Strong = ({ children }: { children: ReactNode }) => (
  <span className="tabular flex items-center gap-1 font-semibold text-[13px] text-foreground">
    {children}
  </span>
)
