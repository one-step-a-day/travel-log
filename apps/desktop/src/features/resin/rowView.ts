// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Flame, Gem, type LucideIcon, Swords } from "lucide-react"
import { type FarmNeed, seriesOf } from "@/domain/farm"
import { materialData } from "@/domain/names"
import type { Goal } from "@/domain/plan"
import { CHARACTER_EXP, tierOf } from "@/domain/planner"
import type { ResinRow } from "@/domain/resinDay"
import { cellLabel, lineView } from "@/features/planner/MaterialCell"
import { text } from "@/i18n"

const r = text.resinPlan
const COMBINE = 3

/** A row's words and pictures. */
export type RowView = {
  tag: string
  /** Whether the tag stands out: it is open only on some days, or for some days. */
  timely: boolean
  name: string
  /** The material it is for; a row for none has an icon instead. */
  material?: ReturnType<typeof lineView>
  icon?: LucideIcon
  /** Who it is for; no one in particular for Mora and EXP, which every goal takes. */
  goals: readonly Goal[]
  short?: string
  /** In the short's place, for a row the plan does not ask for. */
  note?: string
  /** Every material of the row with how many are short, when it is more than what it shows. */
  tip?: string
}

const TAGS = {
  weeklyBoss: r.tags.weeklyBoss,
  book: r.tags.book,
  weapon: r.tags.weapon,
  worldBoss: r.tags.boss,
  gem: r.tags.boss,
  exp: r.tags.blossom,
  mora: r.tags.blossom,
}

/** What is short of a domain series, in its highest tier short. */
function shortInTop(totals: FarmNeed["totals"], top: string) {
  const short = totals.reduce(
    (sum, { key, need, have }) => sum + (need - have) / COMBINE ** (tierOf(top) - tierOf(key)),
    0,
  )
  // A third three times over is not quite one.
  return Math.ceil(Number(short.toFixed(6)))
}

function needView({ kind, totals, goals }: FarmNeed): RowView {
  const key = totals.map(total => total.key).reduce((a, b) => (tierOf(b) > tierOf(a) ? b : a))
  const material = lineView(key)
  const many = kind === "exp" || kind === "mora"
  const series = kind === "book" || kind === "weapon"
  const name = series
    ? r.series(
        seriesOf(key).map(tier => materialData(tier).name),
        material.name,
      )
    : kind === "weeklyBoss"
      ? totals.map(total => materialData(total.key).name).join(text.planner.listSeparator)
      : material.name
  const short = kind === "weeklyBoss" ? totals.reduce((n, t) => n + t.need - t.have, 0) : undefined
  return {
    tag: TAGS[kind],
    timely: series,
    name,
    material,
    goals: many ? [] : goals,
    short: r.short(material.count(short ?? shortInTop(totals, key), true)),
    tip: series
      ? totals
          .map(t => `${materialData(t.key).name} ${cellLabel(t.key, t.have, t.need)}`)
          .join("\n")
      : undefined,
  }
}

/** A row as shown; the burst's time left is the card's to add. */
export function rowView({ kind, need, rest }: ResinRow): RowView {
  if (need) return needView(need)
  const restOf = (view: Pick<RowView, "name" | "icon" | "material">): RowView => ({
    ...view,
    tag: r.tags.rest,
    timely: false,
    goals: [],
    note: r.rest.note,
  })
  if (rest && (kind === "mora" || kind === "exp")) {
    return restOf({
      name: r.blossomParts[kind],
      material: lineView(kind === "mora" ? "Mora" : CHARACTER_EXP),
    })
  }
  if (kind === "burst" || kind === "prestige") {
    const mode = kind === "burst" ? "all" : "prestige"
    return {
      tag: r.burst.title,
      timely: true,
      name: r.burst.modes[mode],
      icon: Flame,
      goals: [],
      note: r.burst.notes[mode],
      tip: r.burst[mode],
    }
  }
  if (kind === "anyBoss") {
    return {
      tag: r.tags.weeklyBoss,
      timely: false,
      name: r.anyBoss.name,
      icon: Swords,
      goals: [],
      note: r.anyBoss.note,
    }
  }
  return restOf({ name: r.rest.artifacts, icon: Gem })
}
