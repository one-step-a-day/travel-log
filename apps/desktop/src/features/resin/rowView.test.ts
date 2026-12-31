// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import type { FarmNeed } from "@/domain/farm"
import { materialData } from "@/domain/names"
import type { ResinRow } from "@/domain/resinDay"
import { text } from "@/i18n"
import { rowView } from "./rowView"

const r = text.resinPlan

function row(kind: FarmNeed["kind"], short: Record<string, number>): ResinRow {
  const totals = Object.entries(short).map(([key, need]) => ({
    key,
    need,
    have: 0,
    made: 0,
    converted: 0,
    spentElsewhere: 0,
    goals: [],
  }))
  const need = { id: totals[0]?.key ?? "", kind, totals, goals: [], runs: 1 }
  return { id: need.id, kind, need, claims: 1, condensed: 0, resin: 20 }
}
const bare = (id: string, kind: ResinRow["kind"], rest?: boolean): ResinRow => ({
  id,
  kind,
  rest,
  claims: 1,
  condensed: 0,
  resin: 20,
})

describe("a row of the resin card", () => {
  it("counts a domain series' short in its highest tier short, rounded up", () => {
    const books = { TeachingsOfFreedom: 9, GuideToFreedom: 3, PhilosophiesOfFreedom: 2 }
    const view = rowView(row("book", books))
    expect(view.short).toBe(r.short("4"))
    expect(view.material?.name).toBe(materialData("PhilosophiesOfFreedom").name)
    expect(view.tip?.split("\n")).toHaveLength(3)
    expect(rowView(row("book", { TeachingsOfFreedom: 1, GuideToFreedom: 1 })).short).toBe(
      r.short("2"),
    )
  })

  it("names a series by what its tiers share", () => {
    const shared = rowView(row("weapon", { TileOfDecarabiansTower: 1 })).name
    expect(shared).toBe("\u9ad8\u5854\u5b64\u738b")
    // One tier's name has a character more in common than the series.
    expect(rowView(row("weapon", { GrainOfAerosiderite: 1 })).name).toBe("\u6f06\u9ed1\u9668\u94c1")
  })

  it("names every drop short of a weekly boss, and adds them up", () => {
    const view = rowView(row("weeklyBoss", { DvalinsPlume: 2, DvalinsClaw: 3 }))
    expect(view.name).toContain(materialData("DvalinsPlume").name)
    expect(view.name).toContain(materialData("DvalinsClaw").name)
    expect(view.short).toBe(r.short("5"))
  })

  it("says why a row the plan does not ask for is there", () => {
    expect(rowView(bare("anyBoss", "anyBoss")).note).toBe(r.anyBoss.note)
    expect(rowView(bare("rest", "mora", true))).toMatchObject({
      tag: r.tags.rest,
      name: r.blossomParts.mora,
      note: r.rest.note,
    })
    expect(rowView(bare("prestige", "prestige")).tip).toBe(r.burst.prestige)
  })
})
