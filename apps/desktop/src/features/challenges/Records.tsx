// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronRight } from "lucide-react"
import { Face } from "@/components/Faces"
import { lookup } from "@/domain/names"
import { text } from "@/i18n"
import { formatAmount } from "@/lib/format"
import { Section } from "./period"

type HeldRecord = {
  /** The figure's name. */
  label: string
  value: number
  /** The key of the character it is of. */
  by?: string
  /** The id of the period it was set in, and what that period is called. */
  id: number
  when: string
}

type Props = { records: readonly HeldRecord[]; onPick: (id: number) => void }

/** The highest of each figure over all periods: how much, whose and when; pressing one shows its period. */
export function Records({ records, onPick }: Props) {
  return (
    <Section title={text.challengePage.records}>
      <ul className="-mx-2.5 flex flex-col">
        {records.map(({ label, value, by, id, when }) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => onPick(id)}
              className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-[8px] px-2.5 py-1.5 text-left transition-colors duration-200 ease-[ease] hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-(--focus) motion-reduce:transition-none"
            >
              <span className="truncate text-[12px] text-muted">{label}</span>
              <span className="tabular flex min-w-0 items-center justify-end gap-0.5 text-[12px] text-(--accent-text)">
                <span className="min-w-0 truncate">{when}</span>
                <ChevronRight aria-hidden className="size-3.5 flex-none" />
              </span>
              <b className="tabular font-semibold text-[16px] leading-[1.4]">
                {formatAmount(value)}
              </b>
              {by && (
                <span className="flex min-w-0 items-center justify-end gap-1.5 text-[12px]">
                  <span className="min-w-0 truncate">{lookup("characters", by).name}</span>
                  {/* Hidden: the name beside it says the same. */}
                  <span aria-hidden className="contents">
                    <Face of={by} className="size-[22px] text-[11px]" />
                  </span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
