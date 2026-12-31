// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { materialData } from "@/domain/names"
import type { MaterialTotal } from "@/domain/plan"
import { WEAPON_EXP } from "@/domain/planner"
import { text } from "@/i18n"
import { freeText, tomorrowLine } from "./resinText"

const r = text.resinPlan

const total = (key: string, need: number, have: number): MaterialTotal => ({
  key,
  need,
  have,
  made: 0,
  converted: 0,
  spentElsewhere: 0,
  goals: [],
})
const totals = (...list: MaterialTotal[]) => new Map(list.map(each => [each.key, each]))

describe("what costs no resin", () => {
  it("counts the local specialties and enemy drops short, and nothing else", () => {
    const short = totals(
      total("EverflameSeed", 46, 10),
      total("DvalinsPlume", 18, 2),
      total("Cecilia", 168, 20),
      total("SlimeCondensate", 18, 3),
      total("Mora", 1e6, 0),
      total("TeachingsOfFreedom", 9, 0),
      total("SlimeSecretions", 30, 30),
    )
    expect(freeText(short)).toBe(
      [r.freeParts.specialty(1), r.freeParts.enemy(1)].join(text.tasks.detail.separator),
    )
  })

  it("counts weapon EXP, which is forged", () => {
    expect(freeText(totals(total(WEAPON_EXP, 1e5, 0)))).toBe(r.freeParts.weaponExp)
  })

  it("says nothing with nothing short", () => {
    expect(freeText(totals(total("Cecilia", 10, 10)))).toBeUndefined()
  })
})

describe("tomorrow's materials", () => {
  it("names tomorrow's materials", () => {
    expect(tomorrowLine([total("TeachingsOfFreedom", 9, 0)])).toBe(
      r.tomorrow(materialData("TeachingsOfFreedom").name),
    )
  })
})
