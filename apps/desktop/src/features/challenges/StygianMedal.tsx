// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { GameIcon } from "@/components/GameIcon"
import { STYGIAN_DIFFICULTIES, STYGIAN_MEDALS } from "@/domain/challenges"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

/** What a medal is called: its difficulty, and for the last one the Perilous Objective too. */
function medalName(medal: number) {
  return text.challengePage.stygian.medal(
    text.challenges.stygianDifficulty(Math.min(medal, STYGIAN_DIFFICULTIES)),
    medal === STYGIAN_MEDALS,
  )
}

type Props = { medal: number | undefined; className?: string }

/**
 * The game's medal, as its record screen shows it. Without one, an empty box of the same size:
 * the medals of a column then stay in line. `className` sets the size.
 */
export function StygianMedal({ medal, className }: Props) {
  if (medal === undefined) return <span aria-hidden className={cn("flex-none", className)} />
  return (
    <GameIcon
      icon={`UI_LeyLineChallenge_Medal_${medal}`}
      label={medalName(medal)}
      className={className}
    />
  )
}
