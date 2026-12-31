// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AbyssStar } from "@/components/AbyssStar"
import { Tip } from "@/components/Tip"
import { ABYSS_FIRST_FLOOR, CHAMBER_STARS } from "@/domain/abyssBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Section } from "./period"

const t = text.challengePage

type Props = {
  /** Each floor's stars by chamber, from the period's first floor up. */
  floors: number[][]
}

/** A period's stars chamber by chamber: a tile a floor, in it a row of stars a chamber. */
export function AbyssChambers({ floors }: Props) {
  return (
    <Section title={t.chambers} hint={t.chambersHint}>
      <ul className="grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-4">
        {floors.map((chambers, at) => {
          const floor = ABYSS_FIRST_FLOOR + at
          const won = chambers.reduce((sum, stars) => sum + stars, 0)
          const all = chambers.length * CHAMBER_STARS
          return (
            <li
              key={floor}
              className="glass-inset flex min-w-0 flex-col gap-2 soft-12 bg-surface-secondary px-3.5 py-2.5"
            >
              <p className="flex items-baseline justify-between gap-2">
                <span className="truncate font-semibold text-[13px]">{t.floor(floor)}</span>
                <span
                  className={cn(
                    "tabular flex-none text-[12px]",
                    won === all ? "text-(--gold-fg)" : "text-muted",
                  )}
                >
                  {won} / {all}
                </span>
              </p>
              <ul className="flex flex-col gap-1.5">
                {chambers.map((stars, i) => {
                  const chamber = text.challenges.floorChamber(floor, i + 1)
                  const label = t.chamberStars(chamber, stars, CHAMBER_STARS)
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a chamber's place is its identity
                    <li key={i} className="flex items-center justify-between gap-2">
                      <span aria-hidden className="tabular text-[12px] text-muted">
                        {chamber}
                      </span>
                      <Tip role="img" aria-label={label} content={label} className="flex gap-0.5">
                        {Array.from({ length: CHAMBER_STARS }, (_, star) => (
                          <AbyssStar
                            // biome-ignore lint/suspicious/noArrayIndexKey: told apart by place only
                            key={star}
                            className={cn("size-3.5", star >= stars && "text-muted opacity-30")}
                          />
                        ))}
                      </Tip>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
