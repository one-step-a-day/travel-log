// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The report's 养成与活动 block: what changed between two exports beyond the
 * bag. One line per kind that moved, and one muted line naming the kinds that
 * did not, so the reader sees only what happened. It reads the exports as
 * they are stored, which is what the report project's rules were checked on.
 */

import { REGION_ORDER } from "@/domain/bagstat"
import { names, overview } from "@/domain/gameData"
import { type Json, list, num, record, str } from "@/domain/json"
import { STYGIAN_SEASONS } from "@/domain/overviewData"
import { QUEST_KINDS, QUESTS, type QuestInfo, type QuestKind } from "@/domain/quests"
import { text } from "@/i18n"
import { monthDay } from "./format"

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
type Artifact = { guid: string | undefined; level: number; setKey: string }
type Kind = { label: string; lines: string[] }

// The generated tables are typed by the keys they hold; the exports name
// their items by key, which is only known at run time.
const CHARACTERS: Record<string, { name: string }> = names.characters
const WEAPONS: Record<string, { name: string; rarity: number }> = names.weapons
const ARTIFACT_SETS: Record<string, { name: string }> = names.artifactSets
const CITIES: Record<string, { name: string }> = overview.cities
const AREAS: Record<string, { city: number; total: number }> = overview.areas
/** The game's own name for each area, by area id; what the report shows them by. */
const AREA_NAMES: Record<string, string> = overview.areaNames
const ABYSS: Record<string, number> = overview.abyss
const THEATER: Record<string, number> = overview.theater

/** The number of the first Stygian season, for one the game's own table lacks. */
const STYGIAN_FIRST_SEASON = 5_269_000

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

function artifacts(raw: Json | undefined): Artifact[] {
  return (list(raw?.artifacts) ?? []).flatMap(item => {
    const entry = record(item)
    const setKey = str(entry?.setKey)
    if (!entry || !setKey) return []
    return [{ guid: str(entry.gi_guid), level: num(entry.level) ?? 0, setKey }]
  })
}

/** One character's line: what it gained, or nothing when it did not change. */
function characterLine(name: string, before: Character | undefined, now: Character): string {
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
    return `${name} ${parts.join(" · ")}`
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
  return parts.length > 0 ? `${name} ${parts.join(" · ")}` : ""
}

function characterLines(start: Json | undefined, end: Json | undefined): string[] {
  const before = new Map(characters(start).map(character => [character.key, character]))
  const lines: string[] = []
  for (const now of characters(end)) {
    const line = characterLine(CHARACTERS[now.key]?.name ?? now.key, before.get(now.key), now)
    if (line) lines.push(line)
  }
  return lines
}

/** Friendship that reached ten, and friendship that rose without reaching it. */
function friendshipLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const before = record(start?.gi_characters) ?? {}
  const after = record(end?.gi_characters) ?? {}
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

/** One weapon's line; a weapon of three stars or fewer is feed and stays out. */
function weaponLine(name: string, before: Weapon | undefined, now: Weapon): string {
  const e = text.bagstat.report.events
  if (!before) {
    const parts = [e.new]
    const level = now.level ?? 0
    if (level > 1) parts.push(e.level("1", shown(level)))
    else if (level === 1) parts.push(e.levelNow("1"))
    const refinement = now.refinement ?? 0
    if (refinement > 1) parts.push(e.refinement(shown(refinement)))
    return `${name} ${parts.join(" · ")}`
  }
  const parts: string[] = []
  if (before.level !== now.level) parts.push(e.level(shown(before.level), shown(now.level)))
  if (before.refinement !== now.refinement) {
    parts.push(e.refinementChange(shown(before.refinement), shown(now.refinement)))
  }
  return parts.length > 0 ? `${name} ${parts.join(" · ")}` : ""
}

function weaponLines(start: Json | undefined, end: Json | undefined): string[] {
  const before = new Map(weapons(start).map(weapon => [weapon.guid, weapon]))
  const lines: string[] = []
  for (const now of weapons(end)) {
    const entry = WEAPONS[now.key]
    if ((entry?.rarity ?? 0) <= 3) continue
    const was = before.get(now.guid)
    if (!weaponChanged(was, now)) continue
    const line = weaponLine(entry?.name ?? now.key, was, now)
    if (line) lines.push(line)
  }
  return lines
}

/** Pieces that reached level twenty since the start, by the sets they belong to. */
function artifactLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const before = new Map(artifacts(start).map(artifact => [artifact.guid, artifact]))
  const fresh = [...artifacts(end)]
    .filter(artifact => artifact.level === 20)
    .filter(artifact => {
      const was = before.get(artifact.guid)
      return was === undefined || was.level < 20
    })
  if (fresh.length === 0) return []
  const counts = new Map<string, number>()
  for (const artifact of fresh) {
    const name = ARTIFACT_SETS[artifact.setKey]?.name ?? artifact.setKey
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const top = [...counts].sort((x, y) => y[1] - x[1]).slice(0, 3)
  return [e.newMaxArtifacts(fresh.length, top.map(([name, n]) => e.setCount(name, n)).join("、"))]
}

/** Which period of the Abyss a start time is; the date alone when the table lacks it. */
function abyssPeriod(start: number | undefined): string | null {
  const e = text.bagstat.report.events
  if (start === undefined) return null
  for (const [period, at] of Object.entries(ABYSS)) {
    if (at === start) return e.period(period)
  }
  return e.periodFrom(monthDay(new Date(start * 1000)))
}

function abyssLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_tasks)?.abyss)
  const now = record(record(end?.gi_tasks)?.abyss)
  if (was?.stars === now?.stars && was?.start === now?.start) return []
  const period = abyssPeriod(num(now?.start))
  return [
    `${period ?? e.thisPeriod} · ${e.stars(shown(num(now?.stars)), shown(num(now?.maxStars)))}`,
  ]
}

function theaterPeriod(theater: Json): string | null {
  const e = text.bagstat.report.events
  const season = num(theater.season)
  if (season === undefined) return null
  const at = THEATER[String(season)]
  return at === undefined
    ? e.period(shown(season))
    : e.periodOpen(shown(season), monthDay(new Date(at * 1000)))
}

function theaterLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_endgame)?.theater) ?? {}
  const now = record(record(end?.gi_endgame)?.theater) ?? {}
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
  const index = STYGIAN_SEASONS.findIndex(s => s.season === season)
  return index >= 0 ? String(index + 1) : String(season - STYGIAN_FIRST_SEASON)
}

/**
 * The Stygian fights cleared since the start, as one line: the hardest of
 * them, the latest of those. The records are whole seasons, so a line each
 * would say the same thing over and over.
 */
function stygianLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = list(record(record(start?.gi_endgame)?.stygian)?.records) ?? []
  const now = list(record(record(end?.gi_endgame)?.stygian)?.records) ?? []
  if (now.length <= was.length) return []
  const cleared = now.slice(was.length).flatMap(item => {
    const entry = record(item)
    return entry ? [entry] : []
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
  if (!was.some(item => num(record(item)?.season) === season)) parts.push(e.stygianFirst)
  return [parts.join(" · ")]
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
 * How far each area is explored: its points, capped at what the area holds,
 * over what it holds. Only the areas the game's own names cover, so it is
 * empty without those names, which leaves the report on the cities.
 */
function areaExploration(
  raw: Json | undefined,
  areaNames: Readonly<Record<string, string>>,
): Map<string, number> {
  const points = explorePoints(raw)
  const out = new Map<string, number>()
  for (const [id, area] of Object.entries(AREAS)) {
    const p = points.get(Number(id))
    const name = areaNames[id]
    if (p === undefined || area.total <= 0 || name === undefined) continue
    out.set(name, Math.min(p, area.total) / area.total)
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

function exploreLines(
  start: Json | undefined,
  end: Json | undefined,
  areaNames: Readonly<Record<string, string>>,
): string[] {
  const e = text.bagstat.report.events
  // The areas when both ends name them, the cities when either does not:
  // coarser, but never a silent "nothing changed".
  let was: Map<string, number | null> = areaExploration(start, areaNames)
  let now: Map<string, number | null> = areaExploration(end, areaNames)
  if (was.size === 0 || now.size === 0) {
    was = cityExploration(start)
    now = cityExploration(end)
  }
  const lines: string[] = []
  for (const [name, value] of now) {
    const before = was.get(name)
    if (before === undefined || before === null || value === null) continue
    if (Math.abs(value - before) < 1e-9) continue
    lines.push(e.exploreLine(name, percent(before), percent(value)))
  }
  return lines
}

function reputationLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = record(record(start?.gi_exploration)?.reputation) ?? {}
  const now = record(record(end?.gi_exploration)?.reputation) ?? {}
  const lines: string[] = []
  for (const [key, value] of Object.entries(now)) {
    if (!Object.hasOwn(was, key) || was[key] === value) continue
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
  const was = list(start?.gi_achievements)?.length ?? 0
  const now = list(end?.gi_achievements)?.length ?? 0
  return was === now ? [] : [e.achievements(was, now)]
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

/**
 * The quests finished since the start, by kind: an act or a world quest once
 * all its main quests are done, a hangout once all its endings are claimed.
 * One that moved without finishing yet says how far it got.
 */
function questLines(start: Json | undefined, end: Json | undefined): string[] {
  const e = text.bagstat.report.events
  const was = questExport(start)
  const now = questExport(end)
  if (!was || !now) return []
  const done = new Map<QuestKind, string[]>()
  const moving = new Map<QuestKind, string[]>()
  const push = (map: Map<QuestKind, string[]>, kind: QuestKind, value: string) =>
    map.set(kind, [...(map.get(kind) ?? []), value])
  for (const info of QUESTS) {
    const before = questCount(info, was)
    const after = questCount(info, now)
    if (!before || !after || after.done <= before.done) continue
    if (after.total > 0 && after.done === after.total) {
      push(done, info.kind, questName(info))
    } else {
      push(
        moving,
        info.kind,
        e.questProgress(questName(info), shown(after.done), shown(after.total)),
      )
    }
  }
  const lines: string[] = []
  for (const kind of QUEST_KINDS) {
    const items = [...(done.get(kind) ?? []), ...(moving.get(kind) ?? [])]
    if (items.length > 0) lines.push(e.questLine(e.questKinds[kind], items.join("、")))
  }
  return lines
}

const escaped = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

/**
 * The block's markup: a line per kind that changed, then one muted line for
 * the kinds that did not, or a single line when nothing did. `areaNames` are
 * the game's own names for the areas, by area id; without them exploration
 * falls back to the cities.
 */
export function eventsBlock(
  startRaw: unknown,
  endRaw: unknown,
  areaNames: Readonly<Record<string, string>> = AREA_NAMES,
): string {
  const t = text.bagstat.report
  const e = t.events
  const start = record(startRaw)
  const end = record(endRaw)
  const kinds: Kind[] = [
    { label: e.character, lines: characterLines(start, end) },
    { label: e.friendship, lines: friendshipLines(start, end) },
    { label: e.weapon, lines: weaponLines(start, end) },
    { label: e.artifact, lines: artifactLines(start, end) },
    { label: e.abyss, lines: abyssLines(start, end) },
    { label: e.theater, lines: theaterLines(start, end) },
    { label: e.stygian, lines: stygianLines(start, end) },
    { label: e.explore, lines: exploreLines(start, end, areaNames) },
    { label: e.reputation, lines: reputationLines(start, end) },
    { label: e.achievement, lines: achievementLines(start, end) },
    { label: e.quest, lines: questLines(start, end) },
  ]
  const hit = kinds.filter(kind => kind.lines.length > 0)
  const idle = kinds.filter(kind => kind.lines.length === 0).map(kind => kind.label)
  const rows = hit.map(
    kind =>
      `<div class="ev-r">{{EVI:${kind.label}}}` +
      `<span class="ev-k">${kind.label}</span><span class="ev-v">${kind.lines
        .map(escaped)
        .join("；")}</span></div>`,
  )
  if (hit.length === 0) {
    rows.push(`<div class="ev-r off"><span class="ev-v">${e.nothing}</span></div>`)
  } else if (idle.length > 0) {
    rows.push(`<div class="ev-r off"><span class="ev-v">${e.idle(idle.join(" · "))}</span></div>`)
  }
  return `<div class="dcol"><div class="dh"><b class="ev-h">{{ADV}}${t.growth}</b></div><div class="evts">${rows.join("")}</div></div>`
}
