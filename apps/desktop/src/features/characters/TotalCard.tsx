// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronRight, Gem } from "lucide-react"
import { GameIcon } from "@/components/GameIcon"
import { GradeTag } from "@/components/GradeTag"
import { SetEffectTooltip } from "@/components/SetEffectTooltip"
import { Tip } from "@/components/Tip"
import { type ArtifactMarks, TOP_SCORE } from "@/domain/artifactMark"
import type { Cause } from "@/domain/artifactMarkCharacters"
import type { Artifact } from "@/domain/good"
import { artifactIcon, lookup, statName } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { navigate } from "@/lib/route"
import { useGearViewStore } from "@/stores/gearViewStore"
import { setCounts } from "./artifacts"

const t = text.characterDetail

const setName = (setKey: string) => lookup("artifactSets", setKey).name

function causeName(cause: Cause) {
  if (typeof cause === "string") return t.markCauses[cause]
  if ("stat" in cause) return statName(cause.stat)
  return "set" in cause ? setName(cause.set) : lookup("weapons", cause.weapon).name
}

type Props = { characterKey: string; pieces: Artifact[]; marks: ArtifactMarks }

/** The score of all the pieces, how they compare, and what the score goes by. */
export function TotalCard({ characterKey, pieces, marks }: Props) {
  const { applied, generic, custom } = marks.rules
  return (
    <section
      aria-label={t.markTitle}
      className="glass flex min-w-0 flex-col justify-between gap-1.5 soft-14 border border-border bg-surface px-3 py-2.5 text-[12px]"
    >
      <div className="flex items-center gap-1.5 text-muted">
        <Gem aria-hidden size={14} className="flex-none" />
        {t.markTitle}
        <button
          type="button"
          onClick={() => {
            useGearViewStore.getState().showSolo(characterKey)
            navigate("gear")
          }}
          className="ml-auto flex cursor-pointer items-center gap-0.5 rounded-[6px] text-(--accent-text) hover:underline"
        >
          {t.openGear}
          <ChevronRight aria-hidden size={14} />
        </button>
      </div>
      <span className="flex items-center gap-2 font-semibold text-[22px] leading-6">
        <span className="tabular">{marks.total.toFixed(1)}</span>
        <GradeTag grade={marks.grade} />
      </span>
      <Columns pieces={pieces} marks={marks} />
      <div className="text-muted">
        <p className="tabular">
          {t.markAverage((marks.total / 5).toFixed(1))}
          {applied.length > 0 && ` · ${t.markApplied(applied.map(causeName))}`}
        </p>
        {generic && <p className="text-(--warn)">{t.markGeneric}</p>}
        {custom && <p className="text-(--accent-text)">{t.customWeights}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5 empty:hidden">
        {setCounts(pieces).map(({ setKey, count }) => (
          <SetEffectTooltip
            key={setKey}
            setKey={setKey}
            equipped={count}
            className="h-6 min-w-0 max-w-full items-center gap-1.5 rounded-[6px] border border-border px-1.5"
          >
            <span aria-hidden className="contents">
              <GameIcon
                icon={artifactIcon(setKey, "flower")}
                label={setName(setKey)}
                className="size-4.5 text-[10px]"
              />
            </span>
            <span className="truncate">{setName(setKey)}</span>
            <span className="tabular flex-none text-muted">{t.pieces(count)}</span>
          </SetEffectTooltip>
        ))}
      </div>
    </section>
  )
}

/** Each piece's score as a column over its icon, the lowest one marked where they differ. */
function Columns({ pieces, marks }: Pick<Props, "pieces" | "marks">) {
  const scores = marks.pieces.map(({ score }) => score)
  const lowest = Math.min(...scores)
  const isEven = lowest === Math.max(...scores)
  return (
    <ul className="flex justify-between px-1">
      {pieces.map(({ slotKey, setKey }) => {
        const score = marks.pieces.find(mark => mark.slotKey === slotKey)?.score ?? 0
        const said = `${text.game.slots[slotKey]} ${score.toFixed(1)}`
        return (
          <Tip key={slotKey} as="li" content={said} className="flex flex-col items-center gap-1">
            <span className="sr-only">{said}</span>
            <span aria-hidden className="flex h-7 items-end">
              <span
                className={cn(
                  "w-2 rounded-[2px]",
                  score === lowest && !isEven ? "bg-(--warn)" : "bg-accent",
                )}
                style={{ height: `${Math.max(Math.min(score / TOP_SCORE, 1) * 100, 4)}%` }}
              />
            </span>
            <span aria-hidden className="contents">
              <GameIcon
                icon={artifactIcon(setKey, slotKey)}
                label={text.game.slots[slotKey]}
                className="size-4.5 text-[10px]"
              />
            </span>
          </Tip>
        )
      })}
    </ul>
  )
}
