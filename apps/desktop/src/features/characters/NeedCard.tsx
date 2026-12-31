// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ArrowRight, ChevronsUp } from "lucide-react"
import { EmptyLine } from "@/components/EmptyState"
import { GameIcon } from "@/components/GameIcon"
import { Tag } from "@/components/Tag"
import { Tip, useTip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import { characterTalents } from "@/domain/names"
import type { Line } from "@/domain/planner"
import {
  amountTip,
  lineMadeUp,
  lineView,
  MaterialIcon,
  materialTip,
  recipeNote,
} from "@/features/planner/MaterialCell"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"
import type { Need, NeedRow } from "./need"
import { PlanButton } from "./PlanButton"
import { GLYPH } from "./TalentCards"

const t = text.characterDetail

type Props = {
  account: Account
  uid: number | undefined
  characterKey: string
  need: Need | undefined
}

/** What the character still takes to level 90 and talents 10, and what of it the bag has. */
export function NeedCard({ account, uid, characterKey, need }: Props) {
  if (!need) return null
  return (
    <DetailCard
      title={t.need.title}
      lead={
        // Takes what the button leaves, so that this is cut short before the button wraps.
        <Tip whenCut content={t.need.goal} className="tabular min-w-0 flex-1 truncate">
          {t.need.goal}
        </Tip>
      }
      aside={
        uid !== undefined && <PlanButton account={account} uid={uid} characterKey={characterKey} />
      }
    >
      {need.rows.length === 0 ? (
        <EmptyLine className="p-0">{t.need.done}</EmptyLine>
      ) : (
        <>
          <ul className="flex flex-col gap-1.5">
            {need.rows.map(row => (
              <Row key={row.of} row={row} characterKey={characterKey} />
            ))}
          </ul>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {need.lines.map(line => (
              <Material key={line.key} line={line} bagRead={need.bagRead} />
            ))}
          </ul>
        </>
      )}
    </DetailCard>
  )
}

function Row({ row, characterKey }: { row: NeedRow; characterKey: string }) {
  const { of, from, to, short } = row
  const talent = of === "level" ? undefined : characterTalents(characterKey).talents?.[of]
  return (
    <li className="flex items-center gap-2 text-[13px]">
      {talent ? (
        <span aria-hidden className="contents">
          <GameIcon
            icon={talent.icon}
            label={talent.name}
            className={cn(GLYPH, "size-[26px] [&_img]:p-[3px]")}
          />
        </span>
      ) : (
        <span className={cn(GLYPH, "flex size-[26px] items-center justify-center")}>
          <ChevronsUp aria-hidden size={14} className="text-muted" />
        </span>
      )}
      {of === "level" ? t.level : text.game.talents[of]}
      <span className="tabular flex items-center gap-1.5 font-semibold">
        {from}
        <ArrowRight aria-hidden size={13} className="text-muted" />
        <span className="sr-only">{t.need.to}</span>
        {to}
      </span>
      {short > 0 && (
        <Tag tone="warn" className="ml-auto rounded-full px-2">
          {text.planner.status.short(short)}
        </Tag>
      )}
    </li>
  )
}

/** A material over how many it takes, or over "have / need", ringed, while the bag is short of it. */
function Material({ line, bagRead }: { line: Line; bagRead: boolean }) {
  const { key, have, need } = line
  const view = lineView(key)
  const short = bagRead && have < need
  const bag = bagRead ? line.bag : undefined
  const {
    amount,
    lines: [about, held],
  } = amountTip(key, bag, need, bag)
  // With recipes, the bag goes on their last line, with what is still needed.
  const recipe = recipeNote({ ...lineMadeUp(line), need, have }, held)
  const tip = useTip<HTMLLIElement>(
    materialTip(view.name, amount, [about, recipe ? undefined : held], [], recipe, view.drops),
  )
  return (
    <li {...tip.props} className="flex min-w-[46px] flex-col items-center gap-1">
      <MaterialIcon
        view={view}
        className={cn(
          "size-[42px] rounded-[10px] text-[16px]",
          short && "shadow-[0_0_0_1.5px_var(--warn-icon)]",
        )}
      />
      <span
        className={cn(
          "tabular whitespace-nowrap text-[11px] leading-none",
          short ? "font-semibold text-(--warn)" : "text-muted",
        )}
      >
        {short
          ? t.need.of(view.count(have, false), view.count(need, true))
          : view.count(need, true)}
      </span>
      {tip.bubble}
    </li>
  )
}
