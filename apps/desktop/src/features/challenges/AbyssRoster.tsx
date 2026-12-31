// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { CSSProperties } from "react"
import { Face } from "@/components/Faces"
import { Tip } from "@/components/Tip"
import type { PickTotal, Recorded } from "@/domain/abyssStats"
import type { Zone } from "@/domain/gameTime"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { hueOf, monthOf, Section } from "./period"

const t = text.challengePage
/** How many rows the line-ups have. */
const ROWS = 10
/** Every how many periods, counted back from the newest, one has its month below. */
const LABEL_EVERY = 6

type LineupProps = { book: readonly Recorded[]; totals: readonly PickTotal[]; zone: Zone }

/**
 * Who was among the most fielded in each period: a row a character, a column a period from the
 * oldest, a cell the darker the more often. For the eye and the pointer: the ranking and each
 * period's details say the numbers.
 */
export function AbyssLineups({ book, totals, zone }: LineupProps) {
  const rows = totals.slice(0, ROWS)
  const most = Math.max(1, ...book.flatMap(({ record }) => record.picked.map(pick => pick.times)))
  return (
    <Section title={t.lineups} hint={t.lineupsHint}>
      <div aria-hidden className="flex flex-col gap-[3px]">
        {rows.map(({ key }) => {
          const { name, element } = characterData(key)
          return (
            <div
              key={key}
              style={{ "--hue": hueOf(element) } as CSSProperties}
              className="flex items-center gap-2"
            >
              <span className="flex w-6 flex-none items-center gap-1.5 @[560px]/detail:w-[104px]">
                <Face of={key} className="size-5 text-[10px]" />
                <span className="hidden min-w-0 truncate text-[12px] @[560px]/detail:block">
                  {name}
                </span>
              </span>
              <span className="flex min-w-0 flex-1 gap-[3px]">
                {book.map(period => {
                  const times = period.record.picked
                    .filter(pick => pick.key === key)
                    .reduce((sum, pick) => sum + pick.times, 0)
                  return (
                    <Tip
                      key={period.id}
                      content={
                        times > 0
                          ? `${monthOf(period, zone)} · ${name} · ${t.times(times)}`
                          : undefined
                      }
                      style={
                        times > 0
                          ? {
                              background: `color-mix(in oklab, var(--hue) ${Math.round(30 + (70 * times) / most)}%, transparent)`,
                            }
                          : undefined
                      }
                      className="h-5 min-w-0 flex-1 rounded-[3px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"
                    />
                  )
                })}
              </span>
            </div>
          )
        })}
        <div className="flex gap-2">
          <span className="w-6 flex-none @[560px]/detail:w-[104px]" />
          <span className="flex h-4 min-w-0 flex-1 gap-[3px]">
            {book.map((period, i) => (
              <span key={period.id} className="relative min-w-0 flex-1">
                {(book.length - 1 - i) % LABEL_EVERY === 0 && (
                  <span
                    className={cn(
                      "tabular absolute top-0.5 whitespace-nowrap text-[10px] text-muted",
                      // Within the row: the newest ends with its cell, the others sit under theirs.
                      i === book.length - 1
                        ? "right-0"
                        : i === 0
                          ? "left-0"
                          : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {monthOf(period, zone)}
                  </span>
                )}
              </span>
            ))}
          </span>
        </div>
      </div>
      {totals.length > rows.length && (
        <p className="text-[12px] text-muted">{t.moreCharacters(totals.length - rows.length)}</p>
      )}
    </Section>
  )
}
