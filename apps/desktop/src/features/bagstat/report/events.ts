// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The report's 养成与活动 block: what changed between two exports beyond the
 * bag, and the challenge periods that ran in their span. One line per kind
 * that moved, and one muted line naming the kinds that did not, so the reader
 * sees only what happened. It reads the exports as they are stored, which is
 * what the report project's rules were checked on.
 */

import { type Theater, theaterOf } from "@/domain/account"
import { REGION_ORDER } from "@/domain/bagstat"
import { formatStat, mainStatValue } from "@/domain/builds"
import { CHINA, serverMonthDay } from "@/domain/gameTime"
import type { SlotKey } from "@/domain/good"
import { type Json, list, num, record, str } from "@/domain/json"
import { artifactIcon } from "@/domain/names"
import { QUEST_KINDS, type QuestInfo, type QuestKind } from "@/domain/quests"
import { rollHistory } from "@/domain/rolls"
import type { Text } from "@/i18n"
import { zh } from "@/i18n/zh"
import {
  type BattlePassSnapshot,
  type BattlePassTier,
  battlePassName,
  battlePassTier,
  parseBattlePass,
} from "./battlePass"
import { type ReportReference, reportReference } from "./reference"

const text: Text = zh

type Character = {
  key: string
  level: number | undefined
  constellation: number | undefined
  talent: { auto: number | undefined; skill: number | undefined; burst: number | undefined }
}
type Weapon = {
  key: string
  guid: string | undefined
  level: number | undefined
  refinement: number | undefined
}
type Artifact = {
  guid: string | undefined
  level: number
  setKey: string
  rarity: number
  slot: SlotKey | undefined
  main: string
  subs: { key: string; value: number }[]
  /** The export's record of each substat roll and the piece's roll count, when it has them. */
  rolls: string | undefined
  totalRolls: number | undefined
}
type Kind = { label: string; lines: string[]; detail?: string; keepAll?: boolean }
type AchievementRow = { title?: string; desc?: string }
type TalentInfo = { name?: string; icon?: string }
type CharacterInfo = {
  name: string
  rarity?: number
  icon?: string
  talents?: { auto?: TalentInfo; skill?: TalentInfo; burst?: TalentInfo }
  constellations?: readonly TalentInfo[]
}

// The report is always written in Chinese, whatever language the app is in, so
// its tables come from the Chinese generated data once it has been loaded.
const statName = (key: string) => text.game.stats[key] ?? key

type WeaponInfo = { name: string; rarity: number; icon?: string }
type CityInfo = { name: string; offerings: number[] }
type AreaInfo = { city: number; total: number; name: string }

let CHARACTERS: Record<string, CharacterInfo> = {}
let WEAPONS: Record<string, WeaponInfo> = {}
let ARTIFACT_SETS: Record<string, { name: string }> = {}
let ACHIEVEMENTS = new Map<string, AchievementRow>()
let CITIES: Record<string, CityInfo> = {}
let OFFERINGS: Record<string, string> = {}
let OFFERING_CITY: Record<string, string> = {}
let AREAS: Record<string, AreaInfo> = {}
let AREA_NAMES: Record<string, string> = {}
let ABYSS: Record<string, number> = {}
let THEATER: Record<string, number> = {}
let QUESTS: QuestInfo[] = []
/** Stygian seasons in the game's own order, for numbering one. */
let STYGIAN_ORDER: number[] = []
/** When each Spiral Abyss period opens and ends, on China's clock. */
let ABYSS_SPANS = new Map<number, PeriodSpan>()
/** When each Stygian season opens and ends, on China's clock. */
let STYGIAN_SPANS = new Map<number, PeriodSpan>()
/** The quests of 空月之歌 第八幕「真实之月」, whose completion swaps the Welkin Moon emblem. */
let REAL_MOON_QUESTS: number[] = []
let tablesRef: ReportReference | undefined

/** From a Stygian season's end to the next one's opening: 8 days and 6 hours. */
const STYGIAN_BREAK_MS = (8 * 24 + 6) * 3_600_000
/** The most stars a Spiral Abyss period offers. */
const ABYSS_MAX_STARS = 36
/** A period the table ends before it gives the next one. */
const PERIOD_FALLBACK_MS = 31 * 24 * 3_600_000

/** Points the tables at the Chinese data currently loaded; cheap when unchanged. */
function refreshTables() {
  const ref = reportReference()
  if (ref === tablesRef) return
  tablesRef = ref
  CHARACTERS = ref.names.characters
  WEAPONS = ref.names.weapons
  ARTIFACT_SETS = ref.names.artifactSets
  ACHIEVEMENTS = new Map<string, AchievementRow>(
    ref.collection.achievements.map(entry => [String(entry.id), entry]),
  )
  CITIES = ref.overview.cities
  OFFERINGS = ref.overview.offerings
  // The nation (city id) each offering belongs to: the city whose tile lists it.
  OFFERING_CITY = Object.fromEntries(
    Object.entries(CITIES).flatMap(([id, city]) => city.offerings.map(o => [String(o), id])),
  )
  AREAS = ref.overview.areas
  // The game's own name for each area, by area id; what the report shows them by.
  AREA_NAMES = Object.fromEntries(
    Object.entries(ref.overview.areas).map(([id, area]) => [id, area.name]),
  )
  ABYSS = ref.overview.abyss
  THEATER = ref.overview.theater
  const abyss = Object.entries(ABYSS)
    .map(([season, start]) => ({ season: Number(season), begin: start * 1000 }))
    .sort((x, y) => x.begin - y.begin)
  ABYSS_SPANS = new Map(
    abyss.map((entry, index) => [
      entry.season,
      {
        begin: entry.begin,
        end: abyss[index + 1]?.begin ?? entry.begin + PERIOD_FALLBACK_MS,
      },
    ]),
  )
  QUESTS = ref.collection.quests.flatMap(quest => {
    const kind = QUEST_KINDS.find(known => known === quest.kind)
    return kind ? [{ ...quest, kind } as QuestInfo] : []
  })
  STYGIAN_ORDER = Object.keys(ref.overview.stygian)
    .map(Number)
    .sort((x, y) => x - y)
  STYGIAN_SPANS = new Map(
    Object.entries(ref.overview.stygian).map(([season, entry]) => {
      const next = (entry.end + 1) * 1000
      return [
        Number(season),
        {
          begin: entry.begin * 1000,
          end: next - STYGIAN_BREAK_MS - 1000,
        },
      ]
    }),
  )
  REAL_MOON_QUESTS =
    QUESTS.find(quest => quest.series === "空月之歌" && quest.title === "真实之月")?.quests ?? []
}
refreshTables()

/** The number of the first Stygian season, for one the game's own table lacks. */
const STYGIAN_FIRST_SEASON = 5_269_000

/**
 * The emblem ahead of each offering's line in 探索, by the offering id the
 * export gives: the offering system's own glyph under report-assets/offering.
 * Nod-Krai's meeting points and its two other offerings share one emblem, and
 * Snezhnaya's meeting points another; the rest stand alone (3, the Lumenstone,
 * wears its gadget's icon).
 */
const OFFERING_EMBLEMS: Record<string, string> = {
  "1": "frostbearing",
  "2": "sakura",
  "3": "lumen",
  "4": "michiae",
  "5": "vanasara",
  "6": "amrita",
  "7": "lucine",
  "8": "silong",
  "9": "tona",
  "10": "gathering",
  "11": "gathering",
  "12": "gathering",
  "13": "gathering",
  "14": "gathering",
  "15": "gathering",
  "16": "mnemo",
  "17": "gathering",
  "18": "gathering",
  "19": "shadowrealm",
  "20": "gathering_snezhnaya",
  "21": "gathering_snezhnaya",
  "22": "gathering_snezhnaya",
  "23": "gathering_snezhnaya",
  "24": "gathering_snezhnaya",
}

const shown = (value: number | undefined) => (value === undefined ? "" : String(value))

function characters(raw: Json | undefined): Character[] {
  return (list(raw?.characters) ?? []).flatMap(item => {
    const entry = record(item)
    const key = str(entry?.key)
    if (!entry || !key) return []
    const talent = record(entry.talent)
    return [
      {
        key,
        level: num(entry.level),
        constellation: num(entry.constellation),
        talent: { auto: num(talent?.auto), skill: num(talent?.skill), burst: num(talent?.burst) },
      },
    ]
  })
}

function weapons(raw: Json | undefined): Weapon[] {
  return (list(raw?.weapons) ?? []).flatMap(item => {
    const entry = record(item)
    const key = str(entry?.key)
    if (!entry || !key) return []
    return [
      {
        key,
        guid: str(entry.gi_guid),
        level: num(entry.level),
        refinement: num(entry.refinement),
      },
    ]
  })
}

const ARTIFACT_SLOTS: readonly SlotKey[] = ["flower", "plume", "sands", "goblet", "circlet"]

function artifacts(raw: Json | undefined): Artifact[] {
  return (list(raw?.artifacts) ?? []).flatMap(item => {
    const entry = record(item)
    const setKey = str(entry?.setKey)
    if (!entry || !setKey) return []
    const slot = str(entry.slotKey)
    return [
      {
        guid: str(entry.gi_guid),
        level: num(entry.level) ?? 0,
        setKey,
        rarity: num(entry.rarity) ?? 5,
        slot: ARTIFACT_SLOTS.find(known => known === slot),
        main: str(entry.mainStatKey) ?? "",
        subs: (list(entry.substats) ?? []).flatMap(sub => {
          const fields = record(sub)
          const key = str(fields?.key)
          const value = num(fields?.value)
          return key !== undefined && value !== undefined ? [{ key, value }] : []
        }),
        rolls: str(entry.gi_rolls),
        totalRolls: num(entry.totalRolls),
      },
    ]
  })
}

/** Pieces that reached level twenty since the start. */
function freshMaxArtifacts(start: Json | undefined, end: Json | undefined): Artifact[] {
  const before = new Map(artifacts(start).map(artifact => [artifact.guid, artifact]))
  return [...artifacts(end)]
    .filter(artifact => artifact.level === 20)
    .filter(artifact => {
      const was = before.get(artifact.guid)
      return was === undefined || was.level < 20
    })
}

/** What one character gained; empty when nothing changed. */
function characterChange(before: Character | undefined, now: Character): string {
  const e = text.bagstat.report.events
  const talents = [
    ["auto", e.auto],
    ["skill", e.skill],
    ["burst", e.burst],
  ] as const
  if (!before) {
    const parts = [e.new]
    if (now.level) parts.push(e.level("1", shown(now.level)))
    const levels = talents.map(([field]) => now.talent[field] ?? 1)
    if (Math.max(...levels) > 1) {
      const [auto, skill, burst] = levels
      parts.push(e.talentsNew(shown(auto), shown(skill), shown(burst)))
    }
    return parts.join(" · ")
  }
  const parts: string[] = []
  if (before.level !== now.level) parts.push(e.level(shown(before.level), shown(now.level)))
  if (before.constellation !== now.constellation) {
    parts.push(e.constellation(shown(before.constellation), shown(now.constellation)))
  }
  const moved = talents
    .filter(([field]) => before.talent[field] !== now.talent[field])
    .map(([field, label]) => e.talent(label, shown(before.talent[field]), shown(now.talent[field])))
  if (moved.length > 0) parts.push(moved.join(" · "))
  return parts.join(" · ")
}

type CharacterChange = { key: string; name: string; summary: string; constellation: number }

/** The characters that moved, each with what moved, in the export's order. */
function changedCharacters(start: Json | undefined, end: Json | undefined): CharacterChange[] {
  const before = new Map(characters(start).map(character => [character.key, character]))
  const out: CharacterChange[] = []
  for (const now of characters(end)) {
    const summary = characterChange(before.get(now.key), now)
    if (!summary) continue
    out.push({
      key: now.key,
      name: CHARACTERS[now.key]?.name ?? now.key,
      summary,
      constellation: now.constellation ?? 0,
    })
  }
  return out
}

/** Whether a snapshot carries a list field; a partial capture can leave it out. */
function hasList(raw: Json | undefined, key: string): boolean {
  return list(record(raw)?.[key]) !== undefined
}

/** Whether both snapshots carry the list field a comparison needs. */
function bothLists(start: Json | undefined, end: Json | undefined, key: string): boolean {
  return hasList(start, key) && hasList(end, key)
}

function characterLines(start: Json | undefined, end: Json | undefined): string[] {
  if (!bothLists(start, end, "characters")) return []
  return changedCharacters(start, end).map(character => `${character.name} ${character.summary}`)
}

/** A placeholder name without the bar that separates it from the icon key. */
const iconName = (value: string) => value.replaceAll("|", " ")

/** A rarity drawn as its stars, gold for five and purple for four. */
function rarityStars(rarity: number | undefined): string {
  if (rarity === undefined || rarity <= 0) return ""
  return `<span class="rar r${rarity}">${"★".repeat(Math.min(rarity, 6))}</span>`
}

/**
 * The expandable panel behind the character line: each changed character
 * with its avatar, combat skills and constellations; passives are left out
 * as they never change, and a constellation not yet unlocked stays dimmed.
 */
function characterDetail(start: Json | undefined, end: Json | undefined): string | undefined {
  const e = text.bagstat.report.events
  if (!bothLists(start, end, "characters")) return undefined
  const changed = changedCharacters(start, end)
  if (changed.length === 0) return undefined
  const icon = (prefix: string, item: TalentInfo | undefined, dim = false) => {
    if (!item?.icon) return ""
    const label = iconName(item.name ? `${prefix}·${item.name}` : prefix)
    return `<span class="ch-i${dim ? " off" : ""}">{{ICON:${label}|${item.icon}}}</span>`
  }
  const group = (tag: string, icons: string[]) =>
    icons.some(Boolean)
      ? `<span class="ch-grp"><span class="ch-tag">${escaped(tag)}</span>${icons.join("")}</span>`
      : ""
  const cards = changed.map(character => {
    const info = CHARACTERS[character.key]
    const talents = info?.talents
    const skills = [
      icon(e.auto, talents?.auto),
      icon(e.skill, talents?.skill),
      icon(e.burst, talents?.burst),
    ]
    const constellations = (info?.constellations ?? []).map((constellation, index) =>
      icon(e.constellationTag, constellation, index >= character.constellation),
    )
    const avatar = info?.icon
      ? `<span class="ch-ava">{{ICON:${iconName(character.name)}|${info.icon}}}</span>`
      : ""
    const icons = group(e.skillTag, skills) + group(e.constellationTag, constellations)
    return (
      `<div class="ch">${avatar}<div class="ch-meta">` +
      `<div class="ch-name">${escaped(character.name)}${rarityStars(info?.rarity)}</div>` +
      `<div class="ch-sub">${escaped(character.summary)}</div>` +
      (icons ? `<div class="ch-icons">${icons}</div>` : "") +
      `</div></div>`
    )
  })
  return (
    `<div class="ev-d" hidden><div class="ev-d-h">${escaped(e.characterDetail(changed.length))}</div>` +
    `<div class="ch-list">${cards.join("")}</div></div>`
  )
}

/** Friendship that reached ten, and friendship that rose without reaching it. */
function friendshipLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const before = record(start?.gi_characters)
  const after = record(end?.gi_characters)
  // A snapshot without friendship values says nothing about friendship; treating
  // them as zero would list every full-friendship character as newly full.
  if (!before || !after) return []
  const full: string[] = []
  const up: string[] = []
  for (const [key, value] of Object.entries(after)) {
    const was = record(before[key])
    const now = num(record(value)?.friendship) ?? 0
    const then = num(was?.friendship) ?? 0
    const name = CHARACTERS[key]?.name ?? key
    if (now >= 10 && !(was && then >= 10)) full.push(name)
    else if (was && then < 10 && then !== now)
      up.push(e.friendshipUp(name, shown(then), shown(now)))
  }
  return [...(full.length > 0 ? [e.friendshipFull(full.join("、"))] : []), ...up]
}

function weaponChanged(before: Weapon | undefined, now: Weapon): boolean {
  return !before || before.level !== now.level || before.refinement !== now.refinement
}

/** What one weapon gained; empty when nothing changed. */
function weaponChange(before: Weapon | undefined, now: Weapon): string {
  const e = text.bagstat.report.events
  if (!before) {
    const parts = [e.new]
    const level = now.level ?? 0
    if (level > 1) parts.push(e.level("1", shown(level)))
    else if (level === 1) parts.push(e.levelNow("1"))
    const refinement = now.refinement ?? 0
    if (refinement > 1) parts.push(e.refinement(shown(refinement)))
    return parts.join(" · ")
  }
  const parts: string[] = []
  if (before.level !== now.level) parts.push(e.level(shown(before.level), shown(now.level)))
  if (before.refinement !== now.refinement) {
    parts.push(e.refinementChange(shown(before.refinement), shown(now.refinement)))
  }
  return parts.join(" · ")
}

type WeaponChange = { key: string; name: string; summary: string; count: number }

/**
 * The weapons of note (four stars and up) that moved, in the export's order;
 * copies of one weapon that changed the same way merge into one entry with
 * their count.
 */
function changedWeapons(start: Json | undefined, end: Json | undefined): WeaponChange[] {
  const before = new Map(weapons(start).map(weapon => [weapon.guid, weapon]))
  const out: WeaponChange[] = []
  const seen = new Map<string, WeaponChange>()
  for (const now of weapons(end)) {
    const entry = WEAPONS[now.key]
    if ((entry?.rarity ?? 0) <= 3) continue
    const was = before.get(now.guid)
    if (!weaponChanged(was, now)) continue
    const summary = weaponChange(was, now)
    if (!summary) continue
    const id = `${now.key}\u0000${summary}`
    const found = seen.get(id)
    if (found) {
      found.count += 1
    } else {
      const change: WeaponChange = {
        key: now.key,
        name: entry?.name ?? now.key,
        summary,
        count: 1,
      }
      seen.set(id, change)
      out.push(change)
    }
  }
  return out
}

function weaponLines(start: Json | undefined, end: Json | undefined): string[] {
  if (!bothLists(start, end, "weapons")) return []
  return changedWeapons(start, end).map(
    weapon => `${weapon.name} ${weapon.summary}${weapon.count > 1 ? ` ×${weapon.count}` : ""}`,
  )
}

/** The expandable panel behind the weapon line: each changed weapon with its icon. */
function weaponDetail(start: Json | undefined, end: Json | undefined): string | undefined {
  const e = text.bagstat.report.events
  if (!bothLists(start, end, "weapons")) return undefined
  const changed = changedWeapons(start, end)
  if (changed.length === 0) return undefined
  const total = changed.reduce((sum, weapon) => sum + weapon.count, 0)
  const cards = changed.map(weapon => {
    const iconKey = WEAPONS[weapon.key]?.icon ?? ""
    const count = weapon.count > 1 ? `<em>×${weapon.count}</em>` : ""
    return (
      `<div class="ad">` +
      (iconKey ? `<span class="ad-ico">{{ICON:${iconName(weapon.name)}|${iconKey}}}</span>` : "") +
      `<div class="ad-meta"><div class="ad-name">${escaped(weapon.name)}` +
      `${rarityStars(WEAPONS[weapon.key]?.rarity)}${count}</div>` +
      `<div class="ad-main">${escaped(weapon.summary)}</div></div></div>`
    )
  })
  return (
    `<div class="ev-d" hidden><div class="ev-d-h">${escaped(e.weaponDetail(total))}</div>` +
    `<div class="ad-list">${cards.join("")}</div></div>`
  )
}

/** Pieces that reached level twenty since the start, by the sets they belong to. */
function artifactLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  if (!bothLists(start, end, "artifacts")) return []
  const fresh = freshMaxArtifacts(start, end)
  if (fresh.length === 0) return []
  const counts = new Map<string, number>()
  for (const artifact of fresh) {
    const name = ARTIFACT_SETS[artifact.setKey]?.name ?? artifact.setKey
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const top = [...counts].sort((x, y) => y[1] - x[1]).slice(0, 3)
  return [e.newMaxArtifacts(fresh.length, top.map(([name, n]) => e.setCount(name, n)).join("、"))]
}

/** A main stat with its value at the piece's rarity and level, when the tables know it. */
function mainStatText(rarity: number, key: string, level: number): string {
  const name = statName(key)
  const value = mainStatValue(rarity, key, level)
  return value === undefined ? name : `${name} ${formatStat(key, value)}`
}

/** The piece's name as its icon is cached and read out: the set and the slot. */
const artifactIconName = (setName: string, slotName: string) =>
  (slotName ? `${setName}·${slotName}` : setName).replaceAll("|", " ")

/**
 * The expandable panel behind the artifact line: every newly maxed piece with
 * its icon, set and slot, main stat and substats.
 */
function artifactDetail(start: Json | undefined, end: Json | undefined): string | undefined {
  const e = text.bagstat.report.events
  if (!bothLists(start, end, "artifacts")) return undefined
  const fresh = freshMaxArtifacts(start, end)
  if (fresh.length === 0) return undefined
  const slots = text.game.slots
  const ordered = [...fresh].sort((x, y) => {
    const sx = ARTIFACT_SETS[x.setKey]?.name ?? x.setKey
    const sy = ARTIFACT_SETS[y.setKey]?.name ?? y.setKey
    if (sx !== sy) return sx < sy ? -1 : 1
    const ix = x.slot === undefined ? ARTIFACT_SLOTS.length : ARTIFACT_SLOTS.indexOf(x.slot)
    const iy = y.slot === undefined ? ARTIFACT_SLOTS.length : ARTIFACT_SLOTS.indexOf(y.slot)
    return ix - iy
  })
  const cards = ordered.map(artifact => {
    const setName = ARTIFACT_SETS[artifact.setKey]?.name ?? artifact.setKey
    const slotName = artifact.slot === undefined ? "" : (slots[artifact.slot] ?? artifact.slot)
    const iconKey =
      artifact.slot === undefined ? "" : (artifactIcon(artifact.setKey, artifact.slot) ?? "")
    const main =
      artifact.main === "" ? "" : mainStatText(artifact.rarity, artifact.main, artifact.level)
    // The piece's total rolls: the export's own count, or the record's sum
    // where it sent none.
    const history = rollHistory({
      rolls: artifact.rolls,
      substats: artifact.subs,
      level: artifact.level,
      rarity: artifact.rarity,
    })
    const totalRolls = artifact.totalRolls ?? history?.reduce((sum, list) => sum + list.length, 0)
    const subText = (sub: { key: string; value: number }) =>
      `${statName(sub.key)} +${formatStat(sub.key, sub.value)}`
    // A substat's hits are the upgrade rolls after the one that brought it in
    // (a starting substat, or the new one a piece gains at level 4): each hit
    // substat stands in a capsule with its hit count, the rest stay plain.
    const subs = history
      ? artifact.subs
          .map((sub, i) => {
            const hits = Math.max(0, (history[i]?.length ?? 0) - 1)
            const text = escaped(subText(sub))
            return hits > 0
              ? `<span class="ad-hit" title="${escaped(e.artifactHit(hits))}">${text}<b>${hits}</b></span>`
              : `<span class="ad-subt">${text}</span>`
          })
          .join("")
      : escaped(artifact.subs.map(subText).join(" · "))
    const rollsTag =
      totalRolls === undefined
        ? ""
        : `<span class="ad-rolls">${escaped(e.artifactRolls(totalRolls))}</span>`
    return (
      `<div class="ad"><span class="ad-ico">{{ICON:${artifactIconName(setName, slotName)}|${iconKey}}}</span>` +
      `<div class="ad-meta"><div class="ad-name">${escaped(setName)}${slotName ? `<em>${escaped(slotName)}</em>` : ""}${rollsTag}</div>` +
      (main ? `<div class="ad-main">${escaped(main)}</div>` : "") +
      (subs ? `<div class="ad-sub">${subs}</div>` : "") +
      `</div></div>`
    )
  })
  return (
    `<div class="ev-d" hidden><div class="ev-d-h">${escaped(e.artifactDetail(fresh.length))}</div>` +
    `<div class="ad-list">${cards.join("")}</div></div>`
  )
}

type PeriodSpan = { begin: number; end: number }
type TimeSpan = { from: number; to: number }

/** The time between the two exports, or missing when either does not tell it. */
function timeSpan(start: Json | undefined, end: Json | undefined): TimeSpan | undefined {
  const from = num(start?.timestamp)
  const to = num(end?.timestamp)
  return from !== undefined && to !== undefined && to > from ? { from, to } : undefined
}

/** Whether a period was running at some point of the span. */
function overlaps(span: PeriodSpan | undefined, range: TimeSpan): span is PeriodSpan {
  return span !== undefined && span.begin <= range.to && span.end > range.from
}

/** Whether the first rank lexicographically beats the second. */
function rankBefore(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    if (x !== y) return x > y
  }
  return false
}

/** Which period of the Abyss a start time is; the date alone when the table lacks it. */
function abyssPeriod(start: number | undefined): string | null {
  const e = text.bagstat.report.events
  if (start === undefined) return null
  for (const [period, at] of Object.entries(ABYSS)) {
    if (at === start) return e.period(period)
  }
  return e.periodFrom(serverMonthDay(start * 1000, CHINA))
}

type AbyssRecord = {
  season?: number
  begin: number
  end: number
  stars: number
  maxStars: number
}

/** Each Abyss period running in the span, with the best stars known for it. */
function abyssSpanLines(start: Json | undefined, end: Json | undefined, range: TimeSpan): string[] {
  const e = text.bagstat.report.events
  const found = new Map<string, AbyssRecord>()
  const add = (
    key: string,
    season: number | undefined,
    span: PeriodSpan,
    stars: number,
    maxStars: number,
  ) => {
    const held = found.get(key)
    if (!held) {
      found.set(key, { season, begin: span.begin, end: span.end, stars, maxStars })
      return
    }
    held.stars = Math.max(held.stars, stars)
    held.maxStars = Math.max(held.maxStars, maxStars)
  }
  for (const raw of [start, end]) {
    for (const item of list(record(record(raw?.gi_endgame)?.abyss)?.periods) ?? []) {
      const entry = record(item)
      const season = num(entry?.season)
      if (!entry || season === undefined) continue
      const span = ABYSS_SPANS.get(season)
      if (!span) continue
      add(`season:${season}`, season, span, num(entry.stars) ?? 0, ABYSS_MAX_STARS)
    }
    const tasks = record(record(raw?.gi_tasks)?.abyss)
    const tasksStart = num(tasks?.start)
    if (!tasks || tasksStart === undefined) continue
    const season = Object.entries(ABYSS).find(([, at]) => at === tasksStart)?.[0]
    const seasonId = season === undefined ? undefined : Number(season)
    const tableSpan = seasonId === undefined ? undefined : ABYSS_SPANS.get(seasonId)
    const tasksEnd = num(tasks?.end)
    const span = tableSpan ?? {
      begin: tasksStart * 1000,
      end: tasksEnd === undefined ? tasksStart * 1000 + PERIOD_FALLBACK_MS : (tasksEnd + 1) * 1000,
    }
    add(
      seasonId === undefined ? `start:${tasksStart}` : `season:${seasonId}`,
      seasonId,
      span,
      num(tasks.stars) ?? 0,
      num(tasks.maxStars) ?? ABYSS_MAX_STARS,
    )
  }
  return [...found.values()]
    .filter(entry => entry.stars > 0 && overlaps(entry, range))
    .sort((a, b) => a.begin - b.begin)
    .map(entry => {
      const label =
        (entry.season === undefined ? null : e.period(shown(entry.season))) ??
        abyssPeriod(entry.begin / 1000) ??
        e.thisPeriod
      return `${label} · ${e.stars(shown(entry.stars), shown(entry.maxStars))}`
    })
}

function abyssLines(start: Json | undefined, end: Json | undefined): string[] {
  const range = timeSpan(start, end)
  if (range) return abyssSpanLines(start, end, range)
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_tasks)?.abyss)
  const now = record(record(end?.gi_tasks)?.abyss)
  // A snapshot without the Abyss record says nothing about it; missing must
  // not read as zero stars and show up as a new clear.
  if (!was || !now) return []
  if (was.stars === now.stars && was.start === now.start) return []
  const period = abyssPeriod(num(now.start))
  return [`${period ?? e.thisPeriod} · ${e.stars(shown(num(now.stars)), shown(num(now.maxStars)))}`]
}

/** A Theater season's label: its number and the day it opened. */
function theaterSeasonPeriod(season: number): string | null {
  const e = text.bagstat.report.events
  // The table stores each season's end; a season opens when the one before it ends.
  const opened = THEATER[String(season - 1)]
  return opened === undefined
    ? e.period(shown(season))
    : e.periodOpen(shown(season), serverMonthDay(opened * 1000, CHINA))
}

function theaterPeriod(theater: Json): string | null {
  const season = num(theater.season)
  return season === undefined ? null : theaterSeasonPeriod(season)
}

/** When a Theater season runs, on China's clock; missing when the table lacks it. */
function theaterSpan(season: number): PeriodSpan | undefined {
  const end = THEATER[String(season)]
  if (end === undefined) return undefined
  const opened = THEATER[String(season - 1)]
  return { begin: opened === undefined ? 0 : opened * 1000, end: end * 1000 }
}

/** How a Theater run ranks against another of its season: acts, difficulty, then Stellas. */
function theaterRank(record: Theater): number[] {
  return [record.acts, record.level ?? 0, record.stars ?? -1, record.maxStars ?? -1]
}

/** Each Theater season running in the span, with its best run. */
function theaterSpanLines(
  start: Json | undefined,
  end: Json | undefined,
  range: TimeSpan,
): string[] {
  const e = text.bagstat.report.events
  const runs = new Map<number, Theater>()
  const add = (run: Theater | undefined) => {
    if (!run || run.acts <= 0) return
    const held = runs.get(run.season)
    if (!held || rankBefore(theaterRank(run), theaterRank(held))) runs.set(run.season, run)
  }
  for (const raw of [start, end]) {
    add(theaterOf(record(raw?.gi_endgame)?.theater))
    for (const item of list(record(raw?.mg_theater)?.seasons) ?? []) add(theaterOf(item))
  }
  return [...runs]
    .flatMap(([season, run]) => {
      const span = theaterSpan(season)
      if (!overlaps(span, range)) return []
      const parts = [
        theaterSeasonPeriod(season) ?? e.period(shown(season)),
        e.acts(shown(run.acts)),
      ]
      if (run.stars !== undefined && run.maxStars !== undefined) {
        parts.push(e.theaterStars(shown(run.stars), shown(run.maxStars)))
      } else if (run.maxStars !== undefined) {
        parts.push(e.fullStars(shown(run.maxStars)))
      }
      return [{ begin: span.begin, line: parts.join(" · ") }]
    })
    .sort((a, b) => a.begin - b.begin)
    .map(entry => entry.line)
}

function theaterLines(start: Json | undefined, end: Json | undefined): string[] {
  const range = timeSpan(start, end)
  if (range) return theaterSpanLines(start, end, range)
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_endgame)?.theater)
  const now = record(record(end?.gi_endgame)?.theater)
  if (!was || !now) return []
  const fields = ["season", "acts", "difficulty", "level", "maxStars"]
  if (fields.every(field => was[field] === now[field])) return []
  const parts = [theaterPeriod(now) ?? e.thisPeriod]
  const acts = num(now.acts)
  if (acts) parts.push(e.acts(shown(acts)))
  const maxStars = num(now.maxStars)
  if (maxStars) parts.push(e.fullStars(shown(maxStars)))
  return [parts.join(" · ")]
}

/** Which season of the Stygian fights a record is: its place in the game's own table. */
function stygianPeriod(season: number | undefined): string | null {
  if (season === undefined) return null
  const index = STYGIAN_ORDER.indexOf(season)
  return index >= 0 ? String(index + 1) : String(season - STYGIAN_FIRST_SEASON)
}

/** The Stygian records an export lists, or missing when it predates their capture. */
function stygianRecords(raw: Json | undefined): Json[] | undefined {
  const records = list(record(record(raw?.gi_endgame)?.stygian)?.records)
  return records?.flatMap(item => {
    const entry = record(item)
    return entry ? [entry] : []
  })
}

/** The same season and mode is one record the game replaces as the player improves it. */
function stygianKey(entry: Json): string {
  const season = num(entry.season)
  return `${season === undefined ? "" : shown(season)}:${entry.coop === true ? "coop" : "solo"}`
}

/** What makes a record a different clear: its difficulty, when it was set and its fights. */
function stygianStamp(entry: Json): string {
  const fights = (list(entry.fights) ?? []).map(fight => {
    const row = record(fight)
    return [num(row?.time) ?? 0, row?.done === true ? 1 : 0]
  })
  return `${num(entry.difficulty) ?? 0}:${num(entry.at) ?? 0}:${JSON.stringify(fights)}`
}

/**
 * How a Stygian record ranks against another of its season: every fight won,
 * difficulty, the game's medal, fights won, total time and when it was set.
 */
function stygianRank(entry: Json): number[] {
  const fights = (list(entry.fights) ?? []).flatMap(item => {
    const fight = record(item)
    return fight ? [fight] : []
  })
  const won = fights.filter(fight => fight.done === true)
  const allWon = fights.length > 0 && won.length === fights.length
  const difficulty = num(entry.difficulty) ?? 0
  const coop = entry.coop === true
  const time = won.reduce((sum, fight) => sum + (num(fight.time) ?? 0), 0)
  const medal =
    allWon && difficulty >= 1 && difficulty <= 6
      ? difficulty + (difficulty === 6 && !coop && time <= 180 ? 1 : 0)
      : 0
  return [allWon ? 1 : 0, difficulty, medal, won.length, -time, num(entry.at) ?? 0]
}

/** Each Stygian season running in the span, with its best solo or co-op record. */
function stygianSpanLines(
  start: Json | undefined,
  end: Json | undefined,
  range: TimeSpan,
): string[] {
  const e = text.bagstat.report.events
  const seasons = new Map<number, Json[]>()
  for (const raw of [start, end]) {
    for (const entry of stygianRecords(raw) ?? []) {
      const season = num(entry.season)
      if (season === undefined) continue
      seasons.set(season, [...(seasons.get(season) ?? []), entry])
    }
  }
  const out: { begin: number; line: string }[] = []
  for (const [season, records] of seasons) {
    const span = STYGIAN_SPANS.get(season)
    let begin: number
    if (span) {
      if (!overlaps(span, range)) continue
      begin = span.begin
    } else {
      // A season past the table is placed by when its records were set.
      const times = records.flatMap(entry => {
        const at = num(entry.at)
        return at !== undefined && at * 1000 >= range.from && at * 1000 <= range.to
          ? [at * 1000]
          : []
      })
      if (times.length === 0) continue
      begin = Math.min(...times)
    }
    const best = records.reduce<Json | undefined>((held, entry) => {
      if (held === undefined) return entry
      return rankBefore(stygianRank(entry), stygianRank(held)) ? entry : held
    }, undefined)
    if (best === undefined) continue
    const difficulty = num(best.difficulty)
    const seconds = (list(best.fights) ?? []).reduce(
      (sum, fight) => sum + (num(record(fight)?.time) ?? 0),
      0,
    )
    const parts = [
      e.period(stygianPeriod(season) ?? shown(season)),
      ...(difficulty === undefined ? [] : [e.stygianDifficulty(shown(difficulty))]),
      e.stygianSeconds(seconds),
    ]
    out.push({ begin, line: parts.join(" · ") })
  }
  return out.sort((a, b) => a.begin - b.begin).map(entry => entry.line)
}

/**
 * The Stygian fights cleared or improved since the start, as one line: the
 * hardest of them, the latest of those. The records are whole seasons, so a
 * line each would say the same thing over and over. A start snapshot without
 * the list predates its capture, so only records set after its export time
 * are known to be new.
 */
function stygianLines(start: Json | undefined, end: Json | undefined): string[] {
  const range = timeSpan(start, end)
  if (range) return stygianSpanLines(start, end, range)
  const e = text.bagstat.report.events
  const wasList = stygianRecords(start)
  const nowList = stygianRecords(end)
  // Without the end's record list there is nothing to say about clears.
  if (!nowList) return []
  const was = new Map((wasList ?? []).map(entry => [stygianKey(entry), entry]))
  const startAt = num(start?.timestamp)
  const cleared = wasList
    ? nowList.filter(entry => {
        const before = was.get(stygianKey(entry))
        return before === undefined || stygianStamp(before) !== stygianStamp(entry)
      })
    : nowList.filter(entry => {
        const at = num(entry.at)
        return at !== undefined && startAt !== undefined && at * 1000 > startAt
      })
  const best = cleared.reduce<Json | undefined>((best, entry) => {
    if (best === undefined) return entry
    const hard = num(entry.difficulty) ?? 0
    const bestHard = num(best.difficulty) ?? 0
    if (hard > bestHard) return entry
    if (hard === bestHard && (num(entry.at) ?? 0) >= (num(best.at) ?? 0)) return entry
    return best
  }, undefined)
  if (best === undefined) return []
  const season = num(best.season)
  const period = stygianPeriod(season)
  const difficulty = num(best.difficulty)
  const seconds = (list(best.fights) ?? []).reduce(
    (sum, fight) => sum + (num(record(fight)?.time) ?? 0),
    0,
  )
  const parts = [
    period === null ? e.thisPeriod : e.period(period),
    ...(difficulty === undefined ? [] : [e.stygianDifficulty(shown(difficulty))]),
    e.stygianSeconds(seconds),
  ]
  // A season the start already held was fought again, not cleared for the first time.
  if (!wasList?.some(entry => num(entry.season) === season)) parts.push(e.stygianFirst)
  return [parts.join(" · ")]
}

/** Whether an export carries exploration points; a partial capture can leave them out. */
export function hasExplorationPoints(raw: unknown): boolean {
  const explore = record(record(record(raw)?.gi_exploration)?.explore)
  return explore !== undefined && Object.keys(explore).length > 0
}

/**
 * Fills an export's missing exploration points from another export, keeping
 * all of its own fields, so a partial snapshot does not hide area changes.
 */
export function withExplorationFrom(raw: unknown, fallback: unknown): unknown {
  if (hasExplorationPoints(raw) || !hasExplorationPoints(fallback)) return raw
  const base = record(raw)
  const fallbackEx = record(record(fallback)?.gi_exploration)
  if (!base || !fallbackEx) return raw
  const ownEx = record(base.gi_exploration) ?? {}
  // Only the area exploration points are borrowed from the fallback snapshot;
  // its offerings and reputation belong to its own time and must not leak in.
  return { ...base, gi_exploration: { ...ownEx, explore: fallbackEx.explore } }
}

/** The exploration points the export reports, by area id. */
function explorePoints(raw: Json | undefined): Map<number, number> {
  const points = new Map<number, number>()
  for (const [key, value] of Object.entries(record(record(raw?.gi_exploration)?.explore) ?? {})) {
    const id = Number(key)
    const n = num(value)
    if (Number.isInteger(id) && n !== undefined) points.set(id, n)
  }
  return points
}

/**
 * How far each named area is explored: its points, capped at what the area
 * holds, over what it holds, with the nation it belongs to. Only the areas
 * the game's own names cover, so it is empty without those names, which
 * leaves the report on the cities.
 */
function areaExploration(
  raw: Json | undefined,
  areaNames: Readonly<Record<string, string>>,
): Map<string, { city: number; value: number }> {
  const points = explorePoints(raw)
  const out = new Map<string, { city: number; value: number }>()
  for (const [id, area] of Object.entries(AREAS)) {
    const p = points.get(Number(id))
    const name = areaNames[id]
    if (p === undefined || area.total <= 0 || name === undefined) continue
    out.set(name, { city: area.city, value: Math.min(p, area.total) / area.total })
  }
  return out
}

/** How far each city is explored: its areas' points, capped, over all it holds. */
function cityExploration(raw: Json | undefined): Map<string, number | null> {
  const points = explorePoints(raw)
  const out = new Map<string, number | null>()
  for (const [id, city] of Object.entries(CITIES)) {
    let done = 0
    let total = 0
    let seen = false
    for (const [areaId, area] of Object.entries(AREAS)) {
      if (area.city !== Number(id)) continue
      const p = points.get(Number(areaId))
      if (p !== undefined) seen = true
      done += Math.min(p ?? 0, area.total)
      total += area.total
    }
    out.set(city.name, seen && total > 0 ? done / total : null)
  }
  return out
}

const percent = (value: number) => (value >= 0.9999 ? "100%" : `${(value * 100).toFixed(1)}%`)

/** One nation's changed exploration: a big capsule with the nation's own sigil beside it. */
function explorationGroup(city: string, lines: string[]): string {
  const region = REGION_ORDER[Number(city) - 1]
  const name = CITIES[city]?.name ?? city
  const sigil = region === undefined ? "" : `{{EVSIG:${region}|${name}}}`
  const tags = lines.map(line => `<span class="ev-t">${escaped(line)}</span>`).join("")
  return `<span class="ev-og">${sigil}<span class="ev-ogc">${tags}</span></span>`
}

/**
 * The 探索 row: the areas whose share moved and the offerings (供奉) whose
 * level did, each offering behind its own emblem. They are gathered nation by
 * nation into big capsules beside each nation's sigil (nations in city order;
 * within one, the areas first, then the offerings, each in its own order); a
 * line of no known nation stays a tag of its own.
 */
function exploreLines(
  start: Json | undefined,
  end: Json | undefined,
  areaNames: Readonly<Record<string, string>>,
): string[] {
  const e = text.bagstat.report.events
  const nations = new Map<string, string[]>()
  const loose: string[] = []
  const add = (city: string | undefined, line: string) => {
    if (city === undefined || CITIES[city] === undefined) {
      loose.push(line)
      return
    }
    nations.set(city, [...(nations.get(city) ?? []), line])
  }
  // The areas when both ends name them, the cities when either does not:
  // coarser, but never a silent "nothing changed".
  const wasArea = areaExploration(start, areaNames)
  const nowArea = areaExploration(end, areaNames)
  if (wasArea.size > 0 && nowArea.size > 0) {
    for (const [name, now] of nowArea) {
      const before = wasArea.get(name)
      if (before === undefined || Math.abs(now.value - before.value) < 1e-9) continue
      add(String(now.city), e.exploreLine(name, percent(before.value), percent(now.value)))
    }
  } else {
    const wasCity = cityExploration(start)
    const nowCity = cityExploration(end)
    for (const [id, city] of Object.entries(CITIES)) {
      const before = wasCity.get(city.name)
      const now = nowCity.get(city.name)
      if (before === undefined || before === null || now === undefined || now === null) continue
      if (Math.abs(now - before) < 1e-9) continue
      add(id, e.exploreLine(city.name, percent(before), percent(now)))
    }
  }
  // The offerings are explored through their regions, so their level-ups
  // belong to 探索 too, after the areas' shares of their nation.
  const wasOfferings = record(record(start?.gi_exploration)?.offerings) ?? {}
  const nowOfferings = record(record(end?.gi_exploration)?.offerings) ?? {}
  for (const [key, value] of Object.entries(nowOfferings)) {
    if (!Object.hasOwn(wasOfferings, key) || wasOfferings[key] === value) continue
    // An offering's level never falls: a lower reading is a capture slip, not a change.
    const before = num(wasOfferings[key])
    const after = num(value)
    if (before !== undefined && after !== undefined && after < before) continue
    const name = OFFERINGS[key] ?? key
    // Ahead of each line stands the offering's own emblem; one the emblems do
    // not cover keeps its text alone.
    const emblem = OFFERING_EMBLEMS[key]
    const icon = emblem === undefined ? "" : `{{EVOFF:${emblem}|${name}}}`
    add(
      OFFERING_CITY[key],
      icon + e.offeringLine(name, shown(num(wasOfferings[key])), shown(num(value))),
    )
  }
  const groups = [...nations]
    .sort(([x], [y]) => Number(x) - Number(y))
    .map(([city, lines]) => explorationGroup(city, lines))
  return [...groups, ...loose]
}

function reputationLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_exploration)?.reputation) ?? {}
  const now = record(record(end?.gi_exploration)?.reputation) ?? {}
  const lines: string[] = []
  for (const [key, value] of Object.entries(now)) {
    if (!Object.hasOwn(was, key) || was[key] === value) continue
    // A reputation level never falls either: capture sometimes misreads another
    // message as a city's reputation, and such a lower reading is no change.
    const before = num(was[key])
    const after = num(value)
    if (before !== undefined && after !== undefined && after < before) continue
    const city = CITIES[key]?.name ?? key
    // Ahead of each line stands that city's own emblem; a city the emblems do not
    // cover (the reputation table holds the classic five) keeps its text alone.
    const region = /^\d+$/.test(key) ? REGION_ORDER[Number(key) - 1] : undefined
    const sigil = region === undefined ? "" : `{{EVSIG:${region}|${city}}}`
    lines.push(sigil + e.reputationLine(city, shown(num(was[key])), shown(num(value))))
  }
  return lines
}

function achievementLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = list(start?.gi_achievements)
  const now = list(end?.gi_achievements)
  // A snapshot without its achievement list cannot say how many were new.
  if (!was || !now) return []
  return was.length === now.length ? [] : [e.achievements(was.length, now.length)]
}

/** The achievements the end lists that the start did not, oldest first. */
function newAchievements(start: Json | undefined, end: Json | undefined): number[] {
  const beforeList = list(start?.gi_achievements)
  const addedList = list(end?.gi_achievements)
  if (!beforeList || !addedList) return []
  const before = new Set(beforeList.flatMap(item => num(item) ?? []))
  const added = addedList.flatMap(item => {
    const id = num(item)
    return id !== undefined && !before.has(id) ? [id] : []
  })
  const times = record(end?.gi_achievement_times) ?? {}
  return added.sort((x, y) => (num(times[String(x)]) ?? 0) - (num(times[String(y)]) ?? 0) || x - y)
}

/** The expandable panel behind the achievement line: every new achievement with its summary. */
function achievementDetail(start: Json | undefined, end: Json | undefined): string | undefined {
  const e = text.bagstat.report.events
  const ids = newAchievements(start, end)
  if (ids.length === 0) return undefined
  const items = ids.map(id => {
    const row = ACHIEVEMENTS.get(String(id))
    const title = row?.title ?? `#${id}`
    const desc = row?.desc ?? ""
    return (
      `<div class="ac"><b>${escaped(title)}</b>` +
      (desc ? `<span>${escaped(desc)}</span>` : "") +
      `</div>`
    )
  })
  return (
    `<div class="ev-d" hidden><div class="ev-d-h">${escaped(e.achievementDetail(ids.length))}</div>` +
    `<div class="ac-grid">${items.join("")}</div></div>`
  )
}

type QuestExport = {
  finished: ReadonlySet<number>
  hangoutEndings: ReadonlyMap<number, { claimed: number; total: number }>
}

/** The finished main quests and the claimed hangout endings an export lists. */
function questExport(raw: Json | undefined): QuestExport | undefined {
  const collections = record(raw?.gi_collections)
  const finished = list(record(collections?.quests)?.finished)
  if (!finished) return undefined
  const hangoutEndings = new Map<number, { claimed: number; total: number }>()
  for (const [id, chapter] of Object.entries(record(collections?.hangouts) ?? {})) {
    if (!/^\d+$/.test(id)) continue
    const endings = Object.values(record(record(chapter)?.endings) ?? {})
    hangoutEndings.set(Number(id), {
      claimed: endings.filter(ending => ending === "claimed").length,
      total: endings.length,
    })
  }
  return { finished: new Set(finished.flatMap(item => num(item) ?? [])), hangoutEndings }
}

/** How far a quest entry is: main quests finished of all, or a hangout's endings claimed. */
function questCount(
  info: QuestInfo,
  raw: QuestExport,
): { done: number; total: number } | undefined {
  if (info.kind === "hangout") {
    const endings = info.hangout === undefined ? undefined : raw.hangoutEndings.get(info.hangout)
    return endings && { done: endings.claimed, total: endings.total }
  }
  if (info.quests.length === 0) return undefined
  return { done: info.quests.filter(id => raw.finished.has(id)).length, total: info.quests.length }
}

/** A hangout's name carries its act, as the quests page lists it; the others are their title. */
const questName = (info: QuestInfo) =>
  info.kind === "hangout" && info.act ? `${info.act} ${info.title}` : info.title

type QuestChange = {
  kind: QuestKind
  name: string
  complete: boolean
  done: number
  total: number
  desc?: string
}

/** Quests that moved since the start: done once complete, otherwise how far they got. */
function questChanges(start: Json | undefined, end: Json | undefined): QuestChange[] | undefined {
  const was = questExport(start)
  const now = questExport(end)
  if (!was || !now) return undefined
  const out: QuestChange[] = []
  for (const info of QUESTS) {
    const before = questCount(info, was)
    const after = questCount(info, now)
    if (!before || !after || after.done <= before.done) continue
    out.push({
      kind: info.kind,
      name: questName(info),
      complete: after.total > 0 && after.done === after.total,
      done: after.done,
      total: after.total,
      ...(info.desc ? { desc: info.desc } : {}),
    })
  }
  return out
}

/**
 * The quests finished since the start, by kind: an act or a world quest once
 * all its main quests are done, a hangout once all its endings are claimed.
 * One that moved without finishing yet says how far it got.
 */
function questLines(changes: QuestChange[] | undefined): string[] {
  const e = text.bagstat.report.events
  if (!changes) return []
  const lines: string[] = []
  for (const kind of QUEST_KINDS) {
    const items = changes
      .filter(change => change.kind === kind)
      .map(change =>
        change.complete
          ? change.name
          : e.questProgress(change.name, shown(change.done), shown(change.total)),
      )
    if (items.length > 0) lines.push(e.questLine(e.questKinds[kind], items.join("、")))
  }
  return lines
}

/** The expandable panel behind the quest line: each quest with its kind and summary. */
function questDetail(changes: QuestChange[] | undefined): string | undefined {
  const e = text.bagstat.report.events
  if (!changes || changes.length === 0) return undefined
  const items = changes.map(change => {
    const title = change.complete
      ? change.name
      : e.questProgress(change.name, shown(change.done), shown(change.total))
    return (
      `<div class="qd"><span class="qd-k">${escaped(e.questKinds[change.kind])}</span>` +
      `<b>${escaped(title)}</b>` +
      (change.desc ? `<span class="qd-d">${escaped(change.desc)}</span>` : "") +
      `</div>`
    )
  })
  return (
    `<div class="ev-d" hidden><div class="ev-d-h">${escaped(e.questDetail(changes.length))}</div>` +
    `<div class="qd-list">${items.join("")}</div></div>`
  )
}

const escaped = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

/** How many tags of one row show before the rest fold behind one button. */
const FOLD_AFTER = 6

function welkinDays(raw: Json | undefined): number | undefined {
  return num(record(record(raw?.gi_tasks)?.welkin)?.days)
}

/** Whether the snapshot is on Columbina's Welkin Moon card: 真实之月 done and Columbina owned. */
function welkinColumbina(raw: Json | undefined): boolean {
  if (!raw || REAL_MOON_QUESTS.length === 0) return false
  const owned = record(raw.gi_characters)
  if (!owned || owned.Columbina === undefined) return false
  const collections = record(raw.gi_collections)
  const finished = new Set(list(record(collections?.quests)?.finished) ?? [])
  return REAL_MOON_QUESTS.every(id => finished.has(id))
}

/** Days claimed between the two snapshots: days lost, adding back 30-day renewals. */
function welkinClaims(start: Json | undefined, end: Json | undefined): number | undefined {
  const then = welkinDays(start)
  const now = welkinDays(end)
  if (then === undefined || now === undefined) return undefined
  const renewed = now > then ? Math.ceil((now - then) / 30) : 0
  return Math.max(0, then - now + renewed * 30)
}

/** How many Blessing of the Welkin Moon rewards were claimed in the span. */
function welkinTag(start: Json | undefined, end: Json | undefined): string {
  const e = text.bagstat.report.events
  const claims = welkinClaims(start, end)
  if (claims === undefined) {
    return `<span class="ev-meta ev-wk off">${escaped(e.welkinMissing)}</span>`
  }
  const icon = welkinColumbina(end) ? "{{WKICON:columbina}}" : "{{WKICON}}"
  return `<span class="ev-meta ev-wk${claims > 0 ? " chg" : ""}">${icon}${escaped(e.welkinClaims(String(claims)))}</span>`
}

function tierIcon(tier: BattlePassTier): string {
  const e = text.bagstat.report.events
  return `{{BPICON:${tier}|${escaped(e.battlePassTiers[tier])}}}`
}

/** One side of a Battle Pass comparison: tier emblem, season name and level. */
function battlePassSide(pass: BattlePassSnapshot): string {
  return (
    `${tierIcon(battlePassTier(pass))}` +
    `<span>${escaped(battlePassName(pass.scheduleId))} Lv.${pass.level}</span>`
  )
}

/** The Battle Pass level and tier at each end; seasons are never mixed. */
function battlePassTag(start: Json | undefined, end: Json | undefined): string {
  const e = text.bagstat.report.events
  const then = parseBattlePass(start?.mg_battle_pass)
  const now = parseBattlePass(end?.mg_battle_pass)
  if (!then && !now) {
    return `<span class="ev-meta ev-bp off">${escaped(e.battlePassMissing)}</span>`
  }
  if (then && now && then.scheduleId === now.scheduleId) {
    const tierThen = battlePassTier(then)
    const tierNow = battlePassTier(now)
    const tierChanged = tierThen !== tierNow
    const levelChanged = then.level !== now.level
    const icons = tierChanged
      ? `${tierIcon(tierThen)}<span class="ev-bp-arrow">→</span>${tierIcon(tierNow)}`
      : tierIcon(tierNow)
    const level = levelChanged
      ? e.battlePassLevel(String(then.level), String(now.level))
      : e.battlePassLevelNow(String(now.level))
    return (
      `<span class="ev-meta ev-bp${tierChanged || levelChanged ? " chg" : ""}">` +
      `${icons}<span>${escaped(battlePassName(now.scheduleId))} ${escaped(level)}</span></span>`
    )
  }
  if (then && now) {
    return (
      `<span class="ev-meta ev-bp chg">${battlePassSide(then)}` +
      `<span class="ev-bp-arrow">→</span>${battlePassSide(now)}</span>`
    )
  }
  const only = now ?? then
  if (!only) return ""
  return `<span class="ev-meta ev-bp">${battlePassSide(only)}</span>`
}

/** The account's Adventure Rank beside the growth heading; a change reads like the rows below. */
function adventureRankTag(start: Json | undefined, end: Json | undefined): string {
  const e = text.bagstat.report.events
  const then = num(record(start?.gi_player)?.ar)
  const now = num(record(end?.gi_player)?.ar)
  if (now === undefined) return ""
  const moved = then !== undefined && then !== now
  const label = moved ? e.adventureRankUp(shown(then), shown(now)) : e.adventureRank(shown(now))
  return `<span class="ev-ar${moved ? " chg" : ""}">{{ARICON}}${escaped(label)}</span>`
}

/**
 * The block's markup: a line per kind that changed, then one muted line for
 * the kinds that did not, or a single line when nothing did. The three
 * challenge rows instead list every period running in the exports' span with
 * its best record, all kept visible. `areaNames` are the game's own names for
 * the areas, by area id; without them exploration falls back to the cities.
 * `expanded`: every fold opened and every detail panel shown from the start,
 * for a page and pictures read rather than clicked.
 */
export function eventsBlock(
  startRaw: unknown,
  endRaw: unknown,
  areaNames?: Readonly<Record<string, string>>,
  expanded = false,
): string {
  refreshTables()
  const areas = areaNames ?? AREA_NAMES
  const t = text.bagstat.report
  const e = t.events
  const start = record(startRaw)
  const end = record(endRaw)
  const quests = questChanges(start, end)
  const kinds: Kind[] = [
    {
      label: e.character,
      lines: characterLines(start, end),
      detail: characterDetail(start, end),
    },
    { label: e.friendship, lines: friendshipLines(start, end) },
    { label: e.weapon, lines: weaponLines(start, end), detail: weaponDetail(start, end) },
    {
      label: e.artifact,
      lines: artifactLines(start, end),
      detail: artifactDetail(start, end),
    },
    { label: e.abyss, lines: abyssLines(start, end), keepAll: true },
    { label: e.theater, lines: theaterLines(start, end), keepAll: true },
    { label: e.stygian, lines: stygianLines(start, end), keepAll: true },
    { label: e.explore, lines: exploreLines(start, end, areas) },
    { label: e.reputation, lines: reputationLines(start, end) },
    {
      label: e.achievement,
      lines: achievementLines(start, end),
      detail: achievementDetail(start, end),
    },
    { label: e.quest, lines: questLines(quests), detail: questDetail(quests) },
  ]
  const hit = kinds.filter(kind => kind.lines.length > 0)
  const idle = kinds.filter(kind => kind.lines.length === 0).map(kind => kind.label)
  const moreButton =
    `<button class="ev-more" type="button" aria-expanded="${expanded ? "true" : "false"}" data-more="${e.detailMore}" data-close="${e.detailClose}"` +
    ` onclick="var d=this.closest('.ev-r').nextElementSibling;if(!d||!d.classList.contains('ev-d'))return;` +
    `var c=d.hasAttribute('hidden');if(c){d.removeAttribute('hidden');this.textContent=this.dataset.close}` +
    `else{d.setAttribute('hidden','');this.textContent=this.dataset.more}this.setAttribute('aria-expanded',c?'true':'false')">` +
    `${expanded ? e.detailClose : e.detailMore}</button>`
  const rows: string[] = []
  for (const kind of hit) {
    const folded = !expanded && !kind.keepAll && kind.lines.length > FOLD_AFTER
    const foldButton =
      `<button class="ev-fold" type="button" aria-expanded="false"` +
      ` data-more="${e.foldMore(kind.lines.length - FOLD_AFTER)}" data-less="${e.foldLess}"` +
      ` onclick="var r=this.closest('.ev-v');var c=r.classList.toggle('ev-cut');` +
      `this.textContent=c?this.dataset.more:this.dataset.less;this.setAttribute('aria-expanded',c?'false':'true')">` +
      `${e.foldMore(kind.lines.length - FOLD_AFTER)}</button>`
    // One change reads as a sentence; several become separate tags that wrap
    // as whole units, and past the fold the rest wait behind one button, so a
    // long row stays scanable. A line that starts as markup (an offering
    // group) is already a capsule of its own and is kept as it is.
    const tagged = (line: string, i: number) => {
      const cut = !expanded && !kind.keepAll && i >= FOLD_AFTER ? " ev-x" : ""
      return line.startsWith("<")
        ? cut
          ? `<span class="ev-x">${line}</span>`
          : line
        : `<span class="ev-t${cut}">${escaped(line)}</span>`
    }
    // A detail panel stands open from the start when the block is asked expanded.
    const detail =
      kind.detail && expanded
        ? kind.detail.replace('<div class="ev-d" hidden>', '<div class="ev-d">')
        : kind.detail
    const first = kind.lines[0] ?? ""
    const body =
      kind.lines.length > 1
        ? `<span class="ev-v ev-tags${folded ? " ev-cut" : ""}">${kind.lines
            .map(tagged)
            .join("")}${folded ? foldButton : ""}${detail ? moreButton : ""}</span>`
        : `<span class="ev-v">${first.startsWith("<") ? first : escaped(first)}${detail ? moreButton : ""}</span>`
    rows.push(
      `<div class="ev-r">{{EVI:${kind.label}}}<span class="ev-k">${kind.label}</span>${body}</div>`,
    )
    if (detail) rows.push(detail)
  }
  if (hit.length === 0) {
    rows.push(`<div class="ev-r off"><span class="ev-v">${e.nothing}</span></div>`)
  } else if (idle.length > 0) {
    rows.push(`<div class="ev-r off"><span class="ev-v">${e.idle(idle.join(" · "))}</span></div>`)
  }
  return `<div class="dcol"><div class="dh"><b class="ev-h">{{ADV}}${t.growth}</b>${adventureRankTag(start, end)}${welkinTag(start, end)}${battlePassTag(start, end)}</div><div class="evts">${rows.join("")}</div></div>`
}
