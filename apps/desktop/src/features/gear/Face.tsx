// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ElementIcon } from "@/components/ElementIcon"
import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import type { Artifact } from "@/domain/good"
import { artifactIcon, characterData, lookup } from "@/domain/names"
import { cn } from "@/lib/cn"

type FaceProps = {
  characterKey: string
  className?: string
  /** The size of a round badge with the character's element, over the top left edge; none without. */
  element?: string
}

/** A character's round icon. */
export function Face({ characterKey, className, element: badge }: FaceProps) {
  const { name, icon, element } = characterData(characterKey)
  const marked = badge !== undefined && element !== undefined
  return (
    <span aria-hidden className={marked ? "relative flex flex-none" : "contents"}>
      <GameIcon
        icon={icon}
        label={name}
        className={cn(
          "flex-none rounded-full border border-border bg-surface-secondary",
          className,
        )}
      />
      {marked && (
        <span
          className={cn(
            "absolute -top-1 -left-1 flex items-center justify-center rounded-full bg-overlay",
            badge,
          )}
        >
          <ElementIcon element={element} className="size-[calc(100%-2px)] text-[8px]" />
        </span>
      )}
    </span>
  )
}

/** An artifact's icon on its rarity's color. */
export function PieceIcon({ artifact, className }: { artifact: Artifact; className?: string }) {
  const { setKey, slotKey, rarity } = artifact
  return (
    <span aria-hidden className="contents">
      <GameIcon
        icon={artifactIcon(setKey, slotKey)}
        label={lookup("artifactSets", setKey).name}
        className={cn("flex-none rounded-[12px] text-[16px]", iconTone(rarity), className)}
      />
    </span>
  )
}
