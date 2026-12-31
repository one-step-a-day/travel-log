// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { EmptyLine } from "@/components/EmptyState"
import type { ArtifactMarks } from "@/domain/artifactMark"
import { upgradesLeft } from "@/domain/artifactValue"
import type { Artifact, Weapon } from "@/domain/good"
import { maxedWeapon } from "@/domain/stats"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useGearViewStore } from "@/stores/gearViewStore"
import { bySlot } from "./artifacts"
import { DetailCard } from "./DetailCard"
import { PieceCard } from "./PieceCard"
import { RollsCard } from "./RollsCard"
import { rollRows, sumRolls } from "./rolls"
import { SharesCard } from "./SharesCard"
import { TotalCard } from "./TotalCard"
import { type Suggested, swapsOf } from "./useSuggested"

type Props = {
  characterKey: string
  weapon: Weapon | undefined
  artifacts: Artifact[]
  marks: ArtifactMarks | undefined
  suggested: Suggested | undefined
}

/** The artifacts tab: the pieces and their score, beside what their stats do and add up to. */
export function ArtifactsView({ characterKey, weapon, artifacts, marks, suggested }: Props) {
  const pieces = bySlot(artifacts)
  const swaps = swapsOf(suggested)
  const expected = useGearViewStore(s => s.expected)
  const isBelowMax =
    pieces.some(piece => upgradesLeft(piece) > 0) ||
    (weapon !== undefined && maxedWeapon(weapon) !== weapon)
  if (pieces.length === 0) {
    return (
      <DetailCard title={text.characterDetail.artifacts}>
        <EmptyLine className="p-0">{text.characters.noArtifacts}</EmptyLine>
      </DetailCard>
    )
  }
  return (
    <div
      className={cn(
        "grid gap-2.5 min-[1200px]:min-h-(--pane)",
        marks && "min-[1000px]:grid-cols-[minmax(0,1fr)_clamp(272px,34%,320px)]",
      )}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {pieces.map(piece => (
          <PieceCard
            key={piece.slotKey}
            artifact={piece}
            equipped={pieces.filter(p => p.setKey === piece.setKey).length}
            mark={marks?.pieces.find(mark => mark.slotKey === piece.slotKey)}
            rolls={marks && sumRolls(rollRows(characterKey, marks, [piece]))}
            canSwap={swaps.has(piece.slotKey)}
            by={swaps.get(piece.slotKey)}
          />
        ))}
        {marks && <TotalCard characterKey={characterKey} pieces={pieces} marks={marks} />}
      </div>
      {marks && (
        <div className="flex min-w-0 flex-col gap-2.5">
          <SharesCard
            characterKey={characterKey}
            solo={suggested?.solo}
            isCustom={!!marks.rules.custom}
            isExpected={expected && isBelowMax}
          />
          <RollsCard rows={rollRows(characterKey, marks, pieces)} />
        </div>
      )}
    </div>
  )
}
