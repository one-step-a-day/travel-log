// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button, Popover } from "@heroui/react"
import { SlidersHorizontal } from "lucide-react"
import type { ReactNode } from "react"
import { LabeledSelect } from "@/components/LabeledSelect"
import { Segmented } from "@/components/Segmented"
import { Switch } from "@/components/Switch"
import { Tip } from "@/components/Tip"
import { REST_USES, type ResinPrefs } from "@/domain/resinDay"
import { BURST_MODES } from "@/domain/resinPlan"
import { text } from "@/i18n"

const r = text.resinPlan
const s = r.settings
const HALVES = ["plan", "all"] as const

type Props = { prefs: ResinPrefs; onChange: (prefs: Partial<ResinPrefs>) => void }

/** The resin card's settings: which resin counts, which weekly bosses, and what the rest goes to. */
export function ResinSettings({ prefs, onChange }: Props) {
  return (
    <Popover>
      <Tip content={s.title} className="flex">
        <Button
          variant="ghost"
          isIconOnly
          aria-label={s.title}
          className="btn-s min-w-0 flex-none text-muted hover:text-foreground"
        >
          <SlidersHorizontal aria-hidden size={16} />
        </Button>
      </Tip>
      <Popover.Content
        placement="bottom end"
        offset={6}
        className="pop w-[440px] max-w-[calc(100vw-32px)] overflow-y-auto"
      >
        <Popover.Dialog aria-label={s.title} className="pop-pad gap-3 p-4 text-[13px] outline-none">
          <h3 className="font-semibold text-[14px]">{s.title}</h3>
          <Section title={s.condensed.title}>
            <Row name={s.condensed.name} note={s.condensed.note}>
              <Switch
                checked={prefs.condensed}
                label={s.condensed.name}
                onChange={condensed => onChange({ condensed })}
              />
            </Row>
          </Section>
          <Section title={s.weekly.title}>
            <Row name={s.weekly.which}>
              <Segmented
                size="s"
                label={s.weekly.which}
                value={prefs.allHalves ? "all" : "plan"}
                options={HALVES.map(value => ({ value, label: s.weekly.halves[value] }))}
                onPick={value => onChange({ allHalves: value === "all" })}
              />
            </Row>
            <Row name={s.weekly.fullPrice} note={s.weekly.fullPriceNote}>
              <Switch
                checked={prefs.fullPrice}
                label={s.weekly.fullPrice}
                onChange={fullPrice => onChange({ fullPrice })}
              />
            </Row>
          </Section>
          <Section title={s.other.title}>
            <Row name={s.other.rest} note={s.other.restNote}>
              <LabeledSelect
                size="s"
                label={s.other.rest}
                mark={false}
                value={prefs.rest}
                options={REST_USES.map(value => ({ value, label: s.other.uses[value] }))}
                onChange={value => {
                  const rest = REST_USES.find(use => use === value)
                  if (rest) onChange({ rest })
                }}
              />
            </Row>
            <Row name={r.burst.title}>
              <Segmented
                size="s"
                label={r.burst.title}
                value={prefs.burst}
                options={BURST_MODES.map(value => ({ value, label: r.burst.modes[value] }))}
                onPick={burst => onChange({ burst })}
              />
            </Row>
          </Section>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="font-normal text-[12px] text-muted">{title}</h4>
      <div className="divide-y divide-(--separator)">{children}</div>
    </section>
  )
}

type RowProps = { name: string; note?: string; children: ReactNode }

function Row({ name, note, children }: RowProps) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5">
      <span className="flex min-w-0 flex-col">
        {name}
        {note && <span className="text-[11px] text-muted">{note}</span>}
      </span>
      {children}
    </div>
  )
}
