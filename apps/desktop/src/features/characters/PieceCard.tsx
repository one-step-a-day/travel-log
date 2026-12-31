// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Lock, Star } from "lucide-react"
import { GameIcon } from "@/components/GameIcon"
import { GradedScore } from "@/components/GradeTag"
import { PieceMenu } from "@/components/PieceMenu"
import { iconTone } from "@/components/RarityChip"
import { SetEffectTooltip } from "@/components/SetEffectTooltip"
import { Tip } from "@/components/Tip"
import type { PieceMark } from "@/domain/artifactMark"
import { formatStat, mainStatValue } from "@/domain/builds"
import type { Artifact } from "@/domain/good"
import { artifactIcon, lookup, statName } from "@/domain/names"
import { rollHistory, substatHits } from "@/domain/rolls"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { countText, type Rolls, scoredRolls } from "./rolls"
import { SubstatRow } from "./SubstatRow"
import { SwapTag } from "./SwapTag"

const t = text.characterDetail

type Props = {
  artifact: Artifact
  /** How many of the character's pieces are of its set. */
  equipped: number
  mark: PieceMark | undefined
  /** Its rolls and how many of them count; none without a mark. */
  rolls: Rolls | undefined
  canSwap: boolean
  /** How much more changing it does. */
  by: string | undefined
}

/** One of the pieces worn. The set's name is left to the icon's tip. */
export function PieceCard({ artifact, equipped, mark, rolls, canSwap, by }: Props) {
  const { setKey, slotKey, substats, unactivatedSubstats } = artifact
  const history = rollHistory(artifact)
  const hits = substatHits(artifact)
  return (
    <PieceMenu
      artifact={artifact}
      className={cn(
        "glass flex min-w-0 flex-col gap-2 soft-14 border border-border bg-surface px-3 py-2.5",
        canSwap && "border-(--ok)/55",
      )}
    >
      {canSwap && (
        // Over the border: solid, for the line not to show through it.
        <span className="-top-2.5 absolute right-2.5 flex rounded-full bg-background">
          <SwapTag by={by} isNamed className="border border-(--ok)/55" />
        </span>
      )}
      <div className="flex items-center gap-2">
        <SetEffectTooltip setKey={setKey} equipped={equipped}>
          <GameIcon
            icon={artifactIcon(setKey, slotKey)}
            label={lookup("artifactSets", setKey).name}
            className={cn("size-8 rounded-[6px] text-[13px]", iconTone(artifact.rarity))}
          />
        </SetEffectTooltip>
        <MainStat artifact={artifact} isOff={mark?.mainFits === false} />
      </div>
      <div className="@container flex flex-1 flex-col justify-evenly text-[12px]">
        {substats.map((substat, index) => (
          <SubstatRow
            key={substat.key}
            substat={substat}
            rolls={scoredRolls(mark?.substats[index])}
            history={history?.[index]}
            hits={hits?.[index]}
          />
        ))}
        {unactivatedSubstats.map(substat => (
          <SubstatRow key={`pending-${substat.key}`} substat={substat} pending />
        ))}
      </div>
      {mark && rolls && (
        <div className="flex items-center justify-between gap-2 border-(--separator) border-t pt-2">
          <Tip content={t.rollsNote} className="tabular text-[11px] text-muted">
            {t.rollsShort}{" "}
            <span className="font-semibold text-foreground">{rolls.effective.toFixed(1)}</span>
            {` / ${countText(rolls)}`}
          </Tip>
          <GradedScore score={mark.score} grade={mark.grade} />
        </div>
      )}
    </PieceMenu>
  )
}

/** The main stat, over the slot and what the piece is marked with. */
function MainStat({ artifact, isOff }: { artifact: Artifact; isOff: boolean }) {
  const { slotKey, mainStatKey, rarity, level, astralMark, lock } = artifact
  const value = mainStatValue(rarity, mainStatKey, level)
  const name = statName(mainStatKey)
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
      <Tip
        content={isOff ? `${name} · ${t.markOff}` : name}
        whenCut={!isOff}
        className={cn("truncate font-semibold text-[13px]", isOff && "text-(--warn)")}
      >
        {name}
        {isOff && <span className="sr-only">{` · ${t.markOff}`}</span>}
      </Tip>
      <span className="tabular text-right font-semibold text-[15px] leading-5">
        {value === undefined ? text.number.missing : formatStat(mainStatKey, value)}
      </span>
      <span className="truncate text-[11px] text-muted">{text.game.slots[slotKey]}</span>
      <span className="flex items-center justify-end gap-1 text-[11px] text-muted">
        {astralMark && (
          <Tip content={t.astralMark} className="flex text-(--gold-fg)">
            <Star role="img" aria-label={t.astralMark} fill="currentColor" className="size-3" />
          </Tip>
        )}
        {lock && (
          <Tip content={t.locked} className="flex">
            <Lock role="img" aria-label={t.locked} className="size-3" />
          </Tip>
        )}
        <span className="tabular">{t.artifactLevel(level)}</span>
      </span>
    </div>
  )
}
