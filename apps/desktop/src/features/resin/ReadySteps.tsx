// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { CircleArrowUp } from "lucide-react"
import { GameIcon } from "@/components/GameIcon"
import { LinkButton } from "@/components/LinkButton"
import type { Card } from "@/domain/plan"
import { upgradeRows } from "@/domain/today"
import { goalFace } from "@/features/planner/FaceGroup"
import { targetText } from "@/features/planner/upgradeText"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { navigate } from "@/lib/route"

const r = text.resinPlan
/** The steps named before the rest are counted. */
const STEPS = 3

/** What the bag already pays for, which takes no resin at all; nothing without any. */
export function ReadySteps({ cards }: { cards: readonly Card[] }) {
  const count = cards.reduce((sum, card) => sum + card.steps.length, 0)
  if (count === 0) return null
  const steps = upgradeRows(cards)
    .flatMap(({ card, targets }) => targets.map(target => ({ card, target })))
    .slice(0, STEPS)
  return (
    <div className="flex min-h-10 items-center gap-2 rounded-[8px] bg-(--accent-soft) py-1.5 pr-1 pl-3">
      <CircleArrowUp aria-hidden size={20} className="flex-none text-(--accent-text)" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold text-[13px]">{r.ready(count)}</p>
        <ul className="tabular flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
          {steps.map(({ card, target }) => {
            const face = goalFace(card.goal)
            const what = target.kind === "talent" ? target.talent : target.kind
            return (
              <li key={`${face.key}:${what}`} className="flex items-center gap-1.5">
                <GameIcon
                  icon={face.icon}
                  label={face.label}
                  placeholder={face.placeholder}
                  className={cn("size-4 rounded-full text-[10px]", face.tone)}
                />
                {targetText(target, card.caps)}
              </li>
            )
          })}
          {count > steps.length && <li>{text.planner.moreFaces(count - steps.length)}</li>}
        </ul>
      </div>
      <LinkButton label={r.planner} onPress={() => navigate("planner")} />
    </div>
  )
}
