// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ArtifactMarks } from "@/domain/artifactMark"
import type { Artifact, Character, Weapon } from "@/domain/good"
import { characterStats, type Gains } from "@/domain/stats"
import type { GearProps } from "@/stores/useSolo"
import { bySlot } from "./artifacts"
import { OverviewLinks } from "./OverviewLinks"
import { OverviewTiles } from "./OverviewTiles"
import { PanelCard } from "./PanelCard"
import { type Suggested, swapsOf } from "./useSuggested"
import { WornCard } from "./WornCard"

type Props = Pick<GearProps, "account" | "gear"> & {
  uid: number | undefined
  character: Character
  weapon: Weapon | undefined
  artifacts: Artifact[]
  marks: ArtifactMarks | undefined
  /** What quests gave the Traveler. */
  gains: Gains | undefined
  suggested: Suggested | undefined
}

/**
 * The overview: what the character's gear comes to, the panel, the artifacts, and the ways to the
 * character elsewhere. Beside the art it reaches down to the art's end.
 */
export function OverviewView(props: Props) {
  const { account, gear, uid, character, weapon, artifacts, marks, gains, suggested } = props
  const { key } = character
  const stats = characterStats(character, weapon, artifacts, gains)
  const pieces = bySlot(artifacts)
  return (
    <div className="flex flex-col gap-2.5 min-[1200px]:min-h-(--pane)">
      <OverviewTiles
        characterKey={key}
        pieces={pieces}
        marks={marks}
        recharge={stats?.enerRech_}
        suggested={suggested}
      />
      <div className="grid flex-1 gap-2.5 min-[1000px]:grid-cols-[236px_minmax(0,1fr)] min-[1000px]:grid-rows-[1fr_auto] min-[1200px]:grid-cols-[224px_minmax(0,1fr)] min-[1400px]:grid-cols-[264px_minmax(0,1fr)]">
        <PanelCard characterKey={key} stats={stats} weapon={weapon} />
        <WornCard
          characterKey={key}
          pieces={pieces}
          marks={marks}
          swaps={swapsOf(suggested)}
          className="min-[1200px]:row-span-2"
        />
        <OverviewLinks
          account={account}
          gear={gear}
          uid={uid}
          characterKey={key}
          className="min-[1000px]:max-[1199px]:col-span-2 min-[1000px]:max-[1199px]:flex-row min-[1000px]:max-[1199px]:*:flex-1"
        />
      </div>
    </div>
  )
}
