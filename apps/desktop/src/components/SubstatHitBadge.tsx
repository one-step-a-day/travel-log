// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { text } from "@/i18n"
import { cn } from "@/lib/cn"

/**
 * How many upgrade rolls hit a substat, drawn as the report's small gold count
 * dot. Nothing when the record shows no hits.
 */
export function SubstatHitBadge({
  hits,
  className,
}: {
  hits: number | undefined
  className?: string
}) {
  if (!hits || hits <= 0) return null
  return (
    <span
      title={text.artifacts.upgradeHits(hits)}
      className={cn(
        "tabular inline-flex h-[15px] min-w-[15px] flex-none items-center justify-center rounded-full bg-(--gold-fg) px-1 text-[10px] font-bold leading-none text-(--on-warn)",
        className,
      )}
    >
      {hits}
    </span>
  )
}
