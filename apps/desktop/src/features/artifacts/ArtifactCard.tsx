// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Lock, Snowflake, Star } from "lucide-react"
import { TickBox } from "@/components/CheckboxField"
import { GameIcon, initial } from "@/components/GameIcon"
import { GradedScore } from "@/components/GradeTag"
import { iconTone } from "@/components/RarityChip"
import { SetEffectTooltip } from "@/components/SetEffectTooltip"
import { SubstatHitBadge } from "@/components/SubstatHitBadge"
import { tagClass } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { gradeOf } from "@/domain/artifactMark"
import { upgradesLeft } from "@/domain/artifactValue"
import { formatStat, mainStatValue } from "@/domain/builds"
import type { Artifact, Substat } from "@/domain/good"
import { artifactIcon, statName, statShort } from "@/domain/names"
import { substatHits } from "@/domain/rolls"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import type { ArtifactRow } from "./order"

const t = text.artifacts

/** The card's part while pieces are being picked: a click anywhere picks it. */
export type CardPick = { picked: boolean; label: string; onToggle: () => void }

type Props = {
  row: ArtifactRow
  pick?: CardPick
  /** Shown but not pickable while picking. */
  faded?: boolean
}

/**
 * One artifact in four lines: main stat and level, the substats in two, then its set and what it
 * scores for the character wearing it. Plain markup but for the tips, which are a span until
 * they open: a page can hold a great many.
 */
export function ArtifactCard({ row, pick, faded }: Props) {
  const { artifact, setName, mark } = row
  const hits = substatHits(artifact)
  return (
    // Cards out of view skip layout and paint: with every card loaded, showing
    // the page again took close to a second without it.
    <article
      aria-label={`${setName} · ${text.game.slots[artifact.slotKey]}`}
      className={cn(
        "glass relative h-[106px] min-w-0 soft-12 border border-border bg-surface [contain-intrinsic-size:auto_106px] [content-visibility:auto]",
        pick?.picked && "border-accent",
      )}
    >
      <div
        inert={pick !== undefined}
        // Here: an ancestor of glass may not be translucent.
        className={cn("flex h-full items-center gap-3 px-3", faded && "opacity-45")}
      >
        <Icon row={row} pick={pick} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <MainStat artifact={artifact} />
          <ul className="grid h-9 grid-cols-2 content-start gap-x-2.5 gap-y-0.5 whitespace-nowrap text-[12px] leading-[17px]">
            {artifact.substats.map((substat, index) => (
              <SubstatItem
                key={substat.key}
                substat={substat}
                unscored={mark?.substats[index]?.points === 0}
                hits={hits?.[index]}
              />
            ))}
            {artifact.unactivatedSubstats.map(substat => (
              <SubstatItem key={`pending-${substat.key}`} substat={substat} pending />
            ))}
          </ul>
          <div className="flex h-5 items-center justify-between gap-2">
            <h2 className="min-w-0 text-[12px] text-muted">
              <SetEffectTooltip setKey={artifact.setKey} className="block truncate">
                {setName}
              </SetEffectTooltip>
            </h2>
            {mark && <GradedScore score={mark.score} grade={gradeOf(mark.score)} />}
          </div>
        </div>
      </div>
      {pick && (
        <input
          type="checkbox"
          checked={pick.picked}
          onChange={pick.onToggle}
          aria-label={pick.label}
          className="absolute inset-0 size-full cursor-pointer appearance-none rounded-[inherit] [corner-shape:inherit] focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2"
        />
      )}
    </article>
  )
}

/** The piece on its rarity's color, with whoever wears it on the corner. */
function Icon({ row: { artifact, wielder }, pick }: Pick<Props, "row" | "pick">) {
  const { setKey, slotKey, rarity } = artifact
  return (
    <span className="relative flex-none">
      {/* Hidden: the card's name says the same. */}
      <span aria-hidden className="contents">
        <GameIcon
          icon={artifactIcon(setKey, slotKey)}
          label={text.game.slots[slotKey]}
          className={cn("size-14 rounded-[12px] text-[20px]", iconTone(rarity))}
        />
      </span>
      {wielder && (
        <GameIcon
          icon={wielder.icon}
          label={t.wielder(wielder.name)}
          placeholder={initial(wielder.name)}
          className="-right-1.5 -bottom-[5px] absolute size-[26px] rounded-full bg-overlay text-[11px] text-foreground ring-2 ring-(--overlay)"
        />
      )}
      {pick && (
        <TickBox
          checked={pick.picked}
          className={cn("-top-1 -left-1 absolute", !pick.picked && "bg-overlay")}
        />
      )}
    </span>
  )
}

const MARK = "size-3.5"

/** The first line: the main stat, the level, and what else the piece is marked with. */
function MainStat({ artifact }: { artifact: Artifact }) {
  const { mainStatKey, level, rarity, totalRolls } = artifact
  const value = mainStatValue(rarity, mainStatKey, level)
  return (
    <div className="flex h-5 min-w-0 items-center gap-1.5 whitespace-nowrap">
      <span className="flex min-w-0 items-baseline gap-[5px]">
        <Tip whenCut content={statName(mainStatKey)} className="truncate text-[12px] text-muted">
          {statShort(mainStatKey, true)}
        </Tip>
        <span className="tabular font-semibold text-[15px] leading-5">
          {value === undefined ? text.number.missing : formatStat(mainStatKey, value)}
        </span>
      </span>
      <Tip
        content={totalRolls !== undefined && t.rolls(totalRolls)}
        className={cn(
          tagClass({ tone: upgradesLeft(artifact) === 0 ? "gold" : "default" }),
          "tabular px-[5px] font-semibold",
        )}
      >
        {t.level(level)}
      </Tip>
      {artifact.elixirCrafted && (
        <Tip content={t.elixir} className="flex flex-none text-(--accent-text)">
          <Snowflake role="img" aria-label={t.elixir} className={MARK} />
        </Tip>
      )}
      <span className="ml-auto flex flex-none items-center gap-[5px]">
        {artifact.astralMark && (
          <Tip content={t.astralMark} className="flex text-(--gold-fg)">
            <Star role="img" aria-label={t.astralMark} fill="currentColor" className={MARK} />
          </Tip>
        )}
        {artifact.lock && (
          <Tip content={t.locked} className="flex text-muted">
            <Lock role="img" aria-label={t.locked} className={MARK} />
          </Tip>
        )}
      </span>
    </div>
  )
}

type SubstatProps = {
  substat: Substat
  /** Worth nothing to the character wearing the piece. */
  unscored?: boolean
  /** Not activated yet. */
  pending?: boolean
  /** How many upgrade rolls hit this substat. */
  hits?: number
}

function SubstatItem({ substat: { key, value }, unscored, pending, hits }: SubstatProps) {
  return (
    <Tip
      as="li"
      content={pending && t.unactivated}
      className={cn(
        "flex min-w-0 justify-between gap-1",
        (unscored || pending) && "text-muted",
        pending && "underline decoration-dashed underline-offset-[3px]",
      )}
    >
      <span className="truncate">
        {statShort(key, true)}
        {pending && <span className="sr-only">{t.pending}</span>}
      </span>
      <span className="tabular flex flex-none items-center gap-1">
        {formatStat(key, value)}
        {!pending && (
          <span className="flex w-[15px] flex-none justify-center">
            <SubstatHitBadge hits={hits} />
          </span>
        )}
      </span>
    </Tip>
  )
}
