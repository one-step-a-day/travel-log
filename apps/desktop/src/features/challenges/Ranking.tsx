// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { CSSProperties } from "react"
import { Bar } from "@/components/Bar"
import { Face } from "@/components/Faces"
import { Tip } from "@/components/Tip"
import type { PickTotal } from "@/domain/abyssStats"
import { characterData } from "@/domain/names"
import { hueOf, Section } from "./period"

/** How many characters it lists. */
const RANKED = 8

type Props = {
  title: string
  hint: string
  /** The most fielded first. */
  totals: readonly PickTotal[]
  /** How a character's total is written, and in how many periods they were. */
  amount: (times: number) => string
  share: (periods: number) => string
}

/** The characters fielded most over all periods, each with a bar in their element's color. */
export function Ranking({ title, hint, totals, amount, share }: Props) {
  const most = totals[0]?.times ?? 0
  return (
    <Section title={title} hint={hint}>
      <ol className="flex flex-col gap-2.5">
        {totals.slice(0, RANKED).map(({ key, times, periods }) => {
          const { name, element } = characterData(key)
          return (
            <li
              key={key}
              style={{ "--hue": hueOf(element) } as CSSProperties}
              className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1"
            >
              {/* Hidden: the name beside it says the same. */}
              <span aria-hidden className="contents">
                <Face of={key} className="row-span-2 size-7 text-[12px]" />
              </span>
              <span className="flex min-w-0 items-baseline gap-2">
                <Tip whenCut content={name} className="min-w-0 truncate text-[13px]">
                  {name}
                </Tip>
                <span className="flex-none text-[11px] text-muted">{share(periods)}</span>
              </span>
              <b className="tabular font-semibold text-[13px]">{amount(times)}</b>
              <Bar
                value={most > 0 ? times / most : 0}
                color="var(--hue)"
                faint
                className="col-span-2 h-1"
              />
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
