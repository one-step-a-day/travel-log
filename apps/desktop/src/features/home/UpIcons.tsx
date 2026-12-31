// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { lookup } from "@/domain/names"
import { itemOf } from "@/domain/wishes"
import { cn } from "@/lib/cn"

/** A chronicled wish's five-stars past this many are left out. */
const MAX = 6

/** A wish's five-stars with a higher rate, as small icons. */
export function UpIcons({ fives }: { fives: readonly number[] }) {
  return (
    <span className="flex flex-none items-center gap-1">
      {fives.slice(0, MAX).map(id => {
        const item = itemOf(id)
        const { name, icon } = item
          ? lookup(item.kind, item.key)
          : { name: String(id), icon: undefined }
        return (
          <GameIcon
            key={id}
            icon={icon}
            label={name}
            className={cn(iconTone(5), "size-[22px] rounded-[6px] text-[10px]")}
          />
        )
      })}
    </span>
  )
}
