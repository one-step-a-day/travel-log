// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** Battle Pass capture fields carried in a raw snapshot as `mg_battle_pass`. */
export type BattlePassSnapshot = {
  scheduleId: number
  level: number
  point: number
  beginTime: number
  endTime: number
  unlockStatus: number
  extraPaid: boolean
}

export type BattlePassTier = "free" | "paid" | "extra"

/** The game's Chinese title for each Battle Pass schedule id. */
export const BATTLE_PASS_NAMES: Readonly<Record<number, string>> = {
  1100: "熄星纪行",
  1200: "踏雪纪行",
  1300: "明霄纪行",
  1400: "风花纪行",
  1500: "绕尘纪行",
  1600: "水色纪行",
  2000: "鸣神纪行",
  2100: "逐月纪行",
  2200: "栖地纪行",
  2300: "雪影纪行",
  2400: "海歌纪行",
  2500: "影向纪行",
  2600: "华彩纪行",
  2700: "虞渊纪行",
  2800: "海蓝纪行",
  3000: "深林纪行",
  3100: "归风纪行",
  3200: "往世纪行",
  3300: "灵津纪行",
  3400: "合韵纪行",
  3500: "意巧纪行",
  3600: "荣冕纪行",
  3700: "秘典纪行",
  3800: "溢彩纪行",
  4000: "源水纪行",
  4100: "沉星纪行",
  4200: "旋舞纪行",
  4300: "千灵纪行",
  4400: "彩鹞纪行",
  4500: "魔萃纪行",
  4600: "邦摇纪行",
  4700: "衍演纪行",
  4800: "拟像纪行",
  5000: "源火纪行",
  5100: "神诞纪行",
  5200: "灵织纪行",
  5300: "炽魂纪行",
  5400: "绮梦纪行",
  5500: "荣花纪行",
  5600: "舞剧纪行",
  5700: "推想纪行",
  5800: "悠悠纪行",
  6000: "冰月纪行",
  6100: "故墟纪行",
  6200: "炽雪纪行",
  6300: "奔霄纪行",
  6400: "北风纪行",
  6500: "逢归纪行",
  6600: "赠绮纪行",
  6700: "映夏纪行",
  7000: "霜游纪行",
  7100: "溯月纪行",
  7200: "灵圣纪行",
  7300: "留馈纪行",
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

export function parseBattlePass(raw: unknown): BattlePassSnapshot | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const value = raw as Record<string, unknown>
  const scheduleId = finiteNumber(value.scheduleId)
  const level = finiteNumber(value.level)
  if (scheduleId === undefined || level === undefined) return null
  return {
    scheduleId,
    level,
    point: finiteNumber(value.point) ?? 0,
    beginTime: finiteNumber(value.beginTime) ?? 0,
    endTime: finiteNumber(value.endTime) ?? 0,
    unlockStatus: finiteNumber(value.unlockStatus) ?? 0,
    extraPaid: value.extraPaid === true,
  }
}

export function battlePassTier(pass: BattlePassSnapshot): BattlePassTier {
  if (pass.unlockStatus < 2) return "free"
  return pass.extraPaid ? "extra" : "paid"
}

export function battlePassName(scheduleId: number): string {
  return BATTLE_PASS_NAMES[scheduleId] ?? `第 ${Math.max(1, Math.round(scheduleId / 100))} 期纪行`
}
