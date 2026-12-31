// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { StygianEnemy } from "@/domain/overviewData"
import { cn } from "@/lib/cn"
import { GameIcon } from "./GameIcon"

/** An enemy's icon; square, to tell it from the round faces beside it. `className` sets its size. */
export function EnemyIcon({ enemy, className }: { enemy: StygianEnemy; className?: string }) {
  return (
    <GameIcon
      icon={enemy.icon}
      label={enemy.name}
      className={cn(
        "size-6 rounded-[6px] border border-(--field-border) bg-(--accent-soft) text-[11px]",
        className,
      )}
    />
  )
}
