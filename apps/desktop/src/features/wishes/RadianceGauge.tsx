// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { CSSProperties } from "react"
import { RADIANCE_MAX, radianceRate } from "@/domain/wishOdds"
import { text } from "@/i18n"
import { radianceChance, radianceCount, type readRadiance } from "./archivePresentation"
import "./radiance.css"

const t = text.wishes.archive
/** The counter's values the scale under the steps names: none below the sixth step, then each step's own. */
const SCALE = [0, 6, 7, 8, 9]
const FIGURE = "font-semibold text-[14px] tabular"

type Props = {
  /** For each step, the chance the counter has got that far. */
  reach: readonly number[]
  /** Makes it a slider: its name, the counter it stands at and that in words, and where a picked one goes, the same one too. */
  pick?: { label: string; value: number; valueText: string; onChange: (count: number) => void }
}

/**
 * Capturing Radiance's counter as nine steps, those from the sixth on, where
 * a 50/50 can be won outright, each in its own color. A step the counter may
 * or may not have reached is striped.
 */
export function RadianceGauge({ reach, pick }: Props) {
  return (
    <span className="rad-gauge" aria-hidden={!pick || undefined}>
      {reach.map((share, step) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: the steps never move
          key={step}
          data-on={share >= 1 || undefined}
          data-open={(share > 0 && share < 1) || undefined}
          style={{ "--share": share } as CSSProperties}
        />
      ))}
      {pick && (
        <input
          type="range"
          min={0}
          max={RADIANCE_MAX}
          value={pick.value}
          aria-label={pick.label}
          aria-valuetext={pick.valueText}
          onChange={event => pick.onChange(event.currentTarget.valueAsNumber)}
          // A press on the value it stands at changes nothing, and is a pick all the same.
          onClick={event => pick.onChange(event.currentTarget.valueAsNumber)}
        />
      )}
    </span>
  )
}

type MeterProps = {
  value: ReturnType<typeof readRadiance>
  /** Makes the steps a slider that sets the counter. */
  onPick?: (count: number) => void
}

/**
 * The counter in full: its value and the chance it gives the next 50/50, over
 * the steps and the scale of what each of the last four gives.
 */
export function RadianceMeter({ value, onPick }: MeterProps) {
  const count = radianceCount(value)
  const chance = radianceChance(value)
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[11px] text-muted">
        <span>
          {t.counter} <b className={`${FIGURE} text-foreground`}>{count}</b>
        </span>
        <span>
          {t.trigger} <b className={`${FIGURE} text-(--fate-fg)`}>{chance}</b>
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <RadianceGauge
          reach={value.reach}
          pick={
            onPick && {
              label: t.counter,
              value: value.counter,
              valueText: `${count} · ${chance}`,
              onChange: onPick,
            }
          }
        />
        <div aria-hidden className="rad-scale">
          {SCALE.map(step => (
            <span
              key={step}
              data-now={(value.exact && radianceRate(step) === value.trigger) || undefined}
            >
              {radianceChance({ trigger: radianceRate(step), exact: true })}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
