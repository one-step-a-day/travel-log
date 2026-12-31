// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Star } from "lucide-react"
import type { ActState } from "@/domain/challenges"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Tip } from "./Tip"

const STARS: Record<ActState, string> = {
  starred: "fill-current text-(--gold-fg)",
  passed: "fill-current text-muted opacity-40",
  ahead: "text-muted opacity-60",
}

type Props = {
  acts: readonly ActState[]
  /** Lunar Mode's Arcana Challenges, whether each was won; none for the other difficulties. */
  arcana?: readonly boolean[]
  /** Each star's size. */
  className: string
}

/**
 * An Imaginarium Theater run act by act: a star each, gold where its Stella was won. Lunar Mode's
 * Arcana Challenges follow behind a line, as they are not acts.
 */
export function ActStars({ acts, arcana = [], className }: Props) {
  return (
    <span className="flex flex-wrap items-center gap-0.5">
      {acts.map((state, i) => (
        <ActStar
          // biome-ignore lint/suspicious/noArrayIndexKey: an act's place is its identity
          key={i}
          label={text.challenges.actStates[state](i + 1)}
          className={cn(className, STARS[state])}
        />
      ))}
      {arcana.length > 0 && (
        <span aria-hidden className="mx-1.5 h-3.5 w-px flex-none bg-(--muted) opacity-50" />
      )}
      {arcana.map((won, i) => (
        <ActStar
          // biome-ignore lint/suspicious/noArrayIndexKey: told apart by place only
          key={i}
          label={text.challenges.arcanaStates[won ? "starred" : "missed"]}
          className={cn(className, STARS[won ? "starred" : "ahead"])}
        />
      ))}
    </span>
  )
}

function ActStar({ label, className }: { label: string; className: string }) {
  return (
    <Tip role="img" aria-label={label} content={label} className="flex">
      <Star aria-hidden strokeWidth={1.5} className={className} />
    </Tip>
  )
}
