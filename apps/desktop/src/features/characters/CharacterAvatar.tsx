// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ElementIcon } from "@/components/ElementIcon"
import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { characterData } from "@/domain/names"
import { cn } from "@/lib/cn"

/** On the list's cards and in the detail page's column. */
const SIZES = { card: "size-[60px] text-[20px]", rail: "size-11 text-[16px]" } as const

type Props = { characterKey: string; size: keyof typeof SIZES; className?: string }

/** A character's icon on the rarity's color, with the element in the bottom right corner. */
export function CharacterAvatar({ characterKey, size, className }: Props) {
  const data = characterData(characterKey)
  return (
    <span className={cn("relative flex-none", className)}>
      <GameIcon
        icon={data.icon}
        label={data.name}
        className={cn("rounded-[10px]", SIZES[size], iconTone(data.rarity))}
      />
      {data.element && (
        // An even number of pixels larger than the icon, which so lies on whole pixels.
        <span className="-right-[7px] -bottom-[7px] absolute flex size-6 items-center justify-center rounded-full bg-overlay">
          <ElementIcon element={data.element} className="size-5 text-[10px]" />
        </span>
      )}
    </span>
  )
}
