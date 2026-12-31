// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { EmptyLine } from "@/components/EmptyState"
import { GameIcon } from "@/components/GameIcon"
import { GradedScore } from "@/components/GradeTag"
import { iconTone } from "@/components/RarityChip"
import { SetEffectTooltip } from "@/components/SetEffectTooltip"
import { SubstatHitBadge } from "@/components/SubstatHitBadge"
import { Tip } from "@/components/Tip"
import type { ArtifactMarks, PieceMark } from "@/domain/artifactMark"
import { formatStat, mainStatValue } from "@/domain/builds"
import type { Artifact, SlotKey, Substat } from "@/domain/good"
import { artifactIcon, lookup, statName, statShort } from "@/domain/names"
import { rollHistory, substatHits } from "@/domain/rolls"
import { lang, text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"
import { EffectiveRolls } from "./EffectiveRolls"
import { rollRows } from "./rolls"
import { SwapTag } from "./SwapTag"

const t = text.characterDetail

/**
 * A row's columns, and its score with the change beside it once there is room. English main stats
 * ("Dendro 46.6%") need a wider column, so there the change stays above the score for longer.
 */
const [COLUMNS, SCORE] =
  lang === "en"
    ? [
        "grid-cols-[40px_90px_minmax(0,1fr)_auto] min-[1400px]:grid-cols-[44px_90px_minmax(0,1fr)_auto]",
        "@min-[540px]:w-auto @min-[540px]:min-w-[150px] @min-[540px]:flex-nowrap",
      ]
    : [
        "grid-cols-[40px_74px_minmax(0,1fr)_auto] min-[1200px]:grid-cols-[40px_70px_minmax(0,1fr)_auto] min-[1400px]:grid-cols-[44px_84px_minmax(0,1fr)_auto]",
        "@min-[440px]:w-auto @min-[440px]:min-w-[132px] @min-[440px]:flex-nowrap @min-[500px]:min-w-[150px]",
      ]

type Props = {
  characterKey: string
  /** In slot order. */
  pieces: Artifact[]
  marks: ArtifactMarks | undefined
  /** The slots whose piece the optimizer would change, and how much more each change does. */
  swaps: ReadonlyMap<SlotKey, string | undefined>
  className?: string
}

/** The overview's artifacts, a row each, over what their rolls come to. */
export function WornCard({ characterKey, pieces, marks, swaps, className }: Props) {
  return (
    <DetailCard
      title={t.artifacts}
      aside={pieces.some(({ slotKey }) => swaps.has(slotKey)) && <SwapTag />}
      className={cn("min-w-0", className)}
    >
      {pieces.length === 0 ? (
        <EmptyLine className="p-0">{text.characters.noArtifacts}</EmptyLine>
      ) : (
        <>
          <ul className="flex flex-1 flex-col">
            {pieces.map(piece => (
              <Row
                key={piece.slotKey}
                artifact={piece}
                equipped={pieces.filter(p => p.setKey === piece.setKey).length}
                mark={marks?.pieces.find(mark => mark.slotKey === piece.slotKey)}
                canSwap={swaps.has(piece.slotKey)}
                by={swaps.get(piece.slotKey)}
              />
            ))}
          </ul>
          {marks && <EffectiveRolls rows={rollRows(characterKey, marks, pieces)} />}
        </>
      )}
    </DetailCard>
  )
}

type RowProps = {
  artifact: Artifact
  /** How many of the pieces are of its set. */
  equipped: number
  mark: PieceMark | undefined
  canSwap: boolean
  by: string | undefined
}

function Row({ artifact, equipped, mark, canSwap, by }: RowProps) {
  const { setKey, slotKey, mainStatKey, rarity, level } = artifact
  const value = mainStatValue(rarity, mainStatKey, level)
  const history = rollHistory(artifact)
  const hits = substatHits(artifact)
  const isOff = mark?.mainFits === false
  return (
    <li
      className={cn(
        "@container grid min-h-[46px] flex-1 items-center gap-x-2.5 border-(--separator) border-t px-0.5 py-0.5 first:border-t-0 min-[1400px]:gap-x-3.5",
        COLUMNS,
      )}
    >
      <SetEffectTooltip
        setKey={setKey}
        equipped={equipped}
        className="relative overflow-hidden rounded-[8px]"
      >
        <GameIcon
          icon={artifactIcon(setKey, slotKey)}
          label={lookup("artifactSets", setKey).name}
          className={cn("size-10 text-[14px]", iconTone(rarity))}
        />
        <span className="tabular absolute inset-x-0 bottom-0 bg-(--art-ground)/72 text-center font-semibold text-[10px] text-white leading-[14px]">
          {t.artifactLevel(level)}
        </span>
      </SetEffectTooltip>
      <span className="flex min-w-0 flex-col">
        <Tip
          content={isOff ? `${statName(mainStatKey)} · ${t.markOff}` : statName(mainStatKey)}
          className={cn("flex gap-1 font-semibold text-[13px]", isOff && "text-(--warn)")}
        >
          <span className="truncate">{statShort(mainStatKey, true)}</span>
          <span className="tabular flex-none">
            {value === undefined ? text.number.missing : formatStat(mainStatKey, value)}
          </span>
        </Tip>
        <span className="truncate text-[12px] text-muted">{text.game.slots[slotKey]}</span>
      </span>
      <ul className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-px text-[12px]">
        {artifact.substats.map((substat, index) => (
          <SubstatItem
            key={substat.key}
            substat={substat}
            rolls={history?.[index]?.length ?? Math.round(mark?.substats[index]?.rolls ?? 0)}
            counts={(mark?.substats[index]?.points ?? 0) > 0}
            hits={hits?.[index]}
          />
        ))}
        {artifact.unactivatedSubstats.map(substat => (
          <SubstatItem key={`pending-${substat.key}`} substat={substat} pending />
        ))}
      </ul>
      <span className={cn("flex w-20 flex-wrap items-center justify-end gap-x-2 gap-y-px", SCORE)}>
        {canSwap && <SwapTag by={by} />}
        {mark && <GradedScore score={mark.score} grade={mark.grade} />}
      </span>
    </li>
  )
}

type SubstatProps = {
  substat: Substat
  rolls?: number
  /** Whether it is worth something to the character. */
  counts?: boolean
  /** Not activated yet. */
  pending?: boolean
  /** How many upgrade rolls hit it. */
  hits?: number
}

/** A substat with a tick for each roll, bright where it counts. */
function SubstatItem({ substat: { key, value }, rolls = 0, counts, pending, hits }: SubstatProps) {
  return (
    <Tip
      as="li"
      content={pending ? text.artifacts.unactivated : !counts && t.markNone}
      className={cn(
        "flex min-w-0 items-center gap-1 leading-[18px]",
        !counts && "text-muted",
        pending && "underline decoration-dashed underline-offset-[3px]",
      )}
    >
      <span className="min-w-0 truncate text-muted">{statShort(key, true)}</span>
      <span className="tabular flex-none">{formatStat(key, value)}</span>
      {!pending && <SubstatHitBadge hits={hits} />}
      {rolls > 0 && (
        <span aria-hidden className="hidden flex-none gap-px @min-[440px]:flex">
          {Array.from({ length: rolls }, (_, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: ticks are all alike
              key={i}
              className={cn(
                "h-2 w-[3px] rounded-[1px]",
                counts ? "bg-(--accent-text)" : "bg-(--field-border) [.dark_&]:bg-surface-tertiary",
              )}
            />
          ))}
        </span>
      )}
    </Tip>
  )
}
