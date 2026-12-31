// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { familyOptions } from "@/domain/customCharacter"
import { weaponFamilyOptions } from "@/domain/customWeapon"
import { materialData } from "@/domain/names"
import { type MaterialTotal, SPECIALTY_GROUP, summaryGroup } from "@/domain/plan"
import { WEAPON_EXP } from "@/domain/planner"
import { text } from "@/i18n"

const r = text.resinPlan

const ENEMY = new Set(
  [familyOptions("common"), weaponFamilyOptions("elite"), weaponFamilyOptions("common")].flat(2),
)

/** What costs no resin: local specialties, enemy drops and weapon EXP (forged), those short. */
export function freeText(totals: ReadonlyMap<string, MaterialTotal>) {
  const short = [...totals.values()].filter(total => total.have < total.need).map(t => t.key)
  const specialty = short.filter(key => summaryGroup(key) === SPECIALTY_GROUP).length
  const enemy = short.filter(key => ENEMY.has(key)).length
  const parts = [
    specialty > 0 && r.freeParts.specialty(specialty),
    enemy > 0 && r.freeParts.enemy(enemy),
    short.includes(WEAPON_EXP) && r.freeParts.weaponExp,
  ].filter(part => part !== false)
  return parts.length > 0 ? parts.join(text.tasks.detail.separator) : undefined
}

/** What opens tomorrow, by the materials' names. */
export function tomorrowLine(totals: readonly MaterialTotal[]) {
  const names = totals.map(total => materialData(total.key).name)
  return r.tomorrow(names.join(text.planner.listSeparator))
}
