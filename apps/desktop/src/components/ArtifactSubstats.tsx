// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { SubstatHitBadge } from "@/components/SubstatHitBadge"
import { formatStat } from "@/domain/builds"
import type { Artifact } from "@/domain/good"
import { statName, statShort } from "@/domain/names"
import { substatHits } from "@/domain/rolls"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

/** A piece's substats two a line, those not active yet in gray; `short` names them briefly. */
export function ArtifactSubstats({
  artifact,
  short = false,
}: {
  artifact: Artifact
  short?: boolean
}) {
  const hits = substatHits(artifact)
  const lines = [
    ...artifact.substats.map((substat, index) => ({
      substat,
      pending: false,
      hits: hits?.[index],
    })),
    ...artifact.unactivatedSubstats.map(substat => ({ substat, pending: true, hits: undefined })),
  ]
  return (
    <span className="grid w-full grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
      {lines.map(({ substat, pending, hits: count }) => (
        <span
          key={`${pending}-${substat.key}`}
          className={cn("flex min-w-0 justify-between gap-2", pending && "text-muted")}
        >
          <span className="min-w-0 truncate">
            {short ? statShort(substat.key, true) : statName(substat.key)}
            {pending && text.artifacts.pending}
          </span>
          <span className="tabular flex flex-none items-center gap-1">
            {formatStat(substat.key, substat.value)}
            <span className="flex w-[15px] flex-none justify-center">
              <SubstatHitBadge hits={count} />
            </span>
          </span>
        </span>
      ))}
    </span>
  )
}
