// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The parts of a Leyline export the pages show, read from the JSON
 * the backend hands over. Leyline leaves out whatever Capture did not see, so
 * every `gi_*` part is optional and a malformed field reads as missing.
 * Times are converted from unix seconds to milliseconds.
 */

import { type GameEvent, parseEvents, parseTasks, type Tasks } from "@/domain/accountTasks"
import {
  type Artifact,
  artifacts,
  type Character,
  type CharacterInfo,
  characterInfo,
  characters,
  materials,
  type Weapon,
  weapons,
} from "./good"
import { count, idMap, type Json, list, ms, num, record, size, str } from "./json"

export type { EventCounter, Fate, GameEvent, Tasks } from "@/domain/accountTasks"

export type Player = {
  uid?: number
  ar?: number
  wl?: number
  nickname?: string
  signature?: string
  profilePicture?: number
  profileFrame?: number
  nameCard?: number
  birthday?: { month: number; day: number }
}

export type AnecdoteEntry = { state: number; finishCount: number }

export type Anecdotes = {
  /** By the id the export has, which is a variant's own where the player met a variant. */
  entries: Map<number, AnecdoteEntry>
  /** The areas whose page the player has unlocked. */
  unlockedAreas: Set<number>
  reward?: { index: number; progress: number; target: number }
  lastWish?: number
}

export type Achievements = {
  /** Finished ones, with when where the game kept the time. */
  done: Map<number, number | undefined>
  /** Every unfinished one with its count; null when the export has no such list. */
  progress: Map<number, { current: number; total: number }> | null
  /** The count the game keeps running for finished ones, where it sent one. */
  counts?: Map<number, number>
}

export type Exploration = {
  /** City id to Statue of The Seven level. */
  statues: Map<number, number>
  reputation: Map<number, number>
  offerings: Map<number, number>
  /** Area id to raw exploration points; missing in co-op. */
  explore?: Map<number, number>
}

export type Theater = {
  season: number
  level?: number
  acts: number
  /**
   * The Stellas won, and the acts that won one, counted from 1. Both are missing when Capture
   * could not tell them: fewer than four acts passed, or the difficulty not made out.
   */
  stars?: number
  starredActs?: number[]
  /** The Stellas the chosen difficulty offers; missing when Capture did not make it out. */
  maxStars?: number
  /** Lunar Arcana held, by number (1-22) to copies; empty when none is held, missing when not read. */
  arcana?: ReadonlyMap<number, number>
  /**
   * Who the run was played with, and Lunar Mode's Arcana Challenges played in it. Only the game's
   * Past Performances screen tells them: the running season's state has neither.
   */
  cast?: RunCast
  challenges?: ArcanaChallenge[]
}

/** A run's cast by character key: the account's own characters, trial ones, a friend's. */
export type RunCast = { own: string[]; trial: string[]; supporting: string[] }

/** An Arcana Challenge: whether its Stella was won, and its team by character key. */
export type ArcanaChallenge = { won: boolean; team: string[] }
/** A figure of a fight or a period, with the character it is of, where the game leaves no doubt. */
export type Figure = { value: number; by?: string }
export type StygianFight = {
  time: number
  done: boolean
  /** The account's own characters, by key. */
  team: string[]
  /** Each of them as when the record was set, by key; missing where the game did not tell. */
  builds?: ReadonlyMap<string, { level?: number; constellation?: number }>
  strike?: Figure
  /** The highest total damage one character dealt. */
  damage?: Figure
}
/** The game keeps one record of each kind, solo and co-op, for a season. */
export type StygianRecord = {
  season: number
  difficulty: number
  at: number
  coop: boolean
  fights: StygianFight[]
}
/** The figures the game's Challenge Summary gives of a period, in its order. */
export const ABYSS_FIGURES = ["defeats", "strike", "damageTaken", "skills", "bursts"] as const
export type AbyssFigure = (typeof ABYSS_FIGURES)[number]
export type AbyssPeriod = {
  season: number
  floor: number
  chamber: number
  stars: number
  /** The characters fielded most, by key, with how often each was. */
  picked: { key: string; times: number }[]
  /**
   * Each with the character it is of, where known. One is missing where the game sent none, and
   * all are where Capture did not know the game version's layout.
   */
  figures: Partial<Record<AbyssFigure, Figure>>
}
export type Endgame = { theater?: Theater; stygian?: StygianRecord[]; abyss?: AbyssPeriod[] }

export type Collections = {
  outfits?: number
  gliders?: number
  tcgCards?: number
  hangouts?: { claimed: number; total: number }
  /** Each hangout act's endings, by chapter id. */
  hangoutEndings?: ReadonlyMap<number, { claimed: number; total: number }>
  livingBeings?: number
  /** Finished main quests by id; missing when the export has no list. */
  quests?: ReadonlySet<number>
  /** Main quests accepted and not finished. */
  activeQuests?: ReadonlySet<number>
  /** Furnishing ids whose blueprint is learned; missing when the export has no list, as below. */
  blueprintIds?: ReadonlySet<number>
  /** Crafting bench formulas learned, by id. */
  formulas?: ReadonlySet<number>
  /** Furnishing set (suite) ids learned. */
  furnishingSets?: ReadonlySet<number>
  /** The companions' rewards collected, by realm event id. */
  companionRewards?: ReadonlySet<number>
  /** The spincrystals placed in the realm, by item id. */
  spincrystals?: ReadonlySet<number>
  /** Each recipe learned, by id, and its proficiency; 0 until first cooked. */
  recipeLevels?: ReadonlyMap<number, number>
  /** The archive's food, potions and other items had, by codex id. */
  codex?: ReadonlySet<number>
}

/** A party set up in the game, its characters by key; any Traveler is "Traveler". */
export type GameParty = { slot: number; name: string; characters: string[] }

export type Account = {
  player?: Player
  /** Characters at friendship 10. */
  maxFriendship?: number
  achievements?: Achievements
  anecdotes?: Anecdotes
  tasks?: Tasks
  /** The events running at login. */
  events?: GameEvent[]
  exploration?: Exploration
  endgame?: Endgame
  collections?: Collections
  /** The parties set up in the game, by slot; missing when not read. */
  parties?: GameParty[]
  /** The slot of the one in use. */
  currentParty?: number
  characters: Character[]
  weapons: Weapon[]
  artifacts: Artifact[]
  /** Counts by material key, currencies included; empty when the file has none. */
  materials: Map<string, number>
  /** By character key. */
  characterInfo: Map<string, CharacterInfo>
  /** Which twin the Traveler is, by character id; only Moongazer's own sync writes it. */
  traveler?: number
  /** The bag's furnishings, count by id; only Moongazer's own sync writes them. */
  furnishings?: Map<number, number>
  /** The running Spiral Abyss period's stars by chamber; only Moongazer's own sync writes them. */
  abyssChambers?: AbyssChambers
  /**
   * The Imaginarium Theater's seasons as the game's Past Performances screen told them, each by
   * its best run; only Moongazer's own sync writes them.
   */
  theaterPast?: Theater[]
}

/**
 * The stars of the Spiral Abyss period that began at `start`: a floor a row from floor 9 up, a
 * chamber a number from 0 to 3.
 */
export type AbyssChambers = { start: number; floors: number[][] }

function player(value: unknown): Player | undefined {
  const raw = record(value)
  if (!raw) return undefined
  const picture = record(raw.profilePicture)
  const birthday = record(raw.birthday)
  const month = num(birthday?.month)
  const day = num(birthday?.day)
  return {
    uid: num(raw.uid),
    ar: num(raw.ar),
    // World level 0 is left out like any zero; AR and the UID never are 0.
    wl: count(raw.wl),
    nickname: str(raw.nickname),
    signature: str(raw.signature),
    profilePicture: num(picture?.id),
    profileFrame: num(picture?.frameId),
    nameCard: num(raw.nameCard),
    birthday: month !== undefined && day !== undefined ? { month, day } : undefined,
  }
}

/**
 * The highest Adeptal Energy among the realm layouts: each layout's mansion and outdoor blocks
 * together. Realm Currency comes at the rate of the highest, not of the layout in use.
 */
function bestComfort(value: unknown): number | undefined {
  let best: number | undefined
  for (const layout of Object.values(record(record(value)?.comfort) ?? {})) {
    const raw = record(layout)
    if (!raw) continue
    const blocks = list(raw.blocks) ?? []
    const total = blocks.reduce((sum: number, block) => sum + count(block), count(raw.mansion))
    best = Math.max(best ?? 0, total)
  }
  return best
}

function anecdotes(value: unknown): Anecdotes | undefined {
  const raw = record(value)
  if (!raw) return undefined
  const entries = new Map<number, AnecdoteEntry>()
  for (const [key, entry] of Object.entries(record(raw.anecdotes) ?? {})) {
    const id = Number(key)
    const fields = record(entry)
    if (!Number.isInteger(id) || !fields) continue
    entries.set(id, { state: count(fields.state), finishCount: count(fields.finishCount) })
  }
  const unlocked = (list(raw.unlockedAreas) ?? []).map(num)
  const reward = record(raw.reward)
  return {
    entries,
    unlockedAreas: new Set(unlocked.filter((id): id is number => id !== undefined)),
    reward: reward && {
      index: count(reward.index),
      progress: count(reward.progress),
      target: count(reward.target),
    },
    lastWish: ms(record(raw.wish)?.lastWishTime),
  }
}

function achievements(raw: Json): Achievements | undefined {
  const ids = list(raw.gi_achievements)
  if (!ids) return undefined
  const times = record(raw.gi_achievement_times)
  const done = new Map<number, number | undefined>()
  for (const id of ids) {
    if (typeof id === "number") done.set(id, ms(times?.[String(id)]))
  }
  const unfinished = record(raw.gi_achievement_progress)
  let progress: Achievements["progress"] = null
  if (unfinished) {
    progress = new Map()
    for (const [key, entry] of Object.entries(unfinished)) {
      const id = Number(key)
      const fields = record(entry)
      if (!Number.isInteger(id) || !fields) continue
      progress.set(id, { current: count(fields.progress), total: count(fields.total) })
    }
  }
  const kept = record(raw.gi_achievement_counts)
  const counts = new Map<number, number>()
  for (const [key, value] of Object.entries(kept ?? {})) {
    const id = Number(key)
    if (Number.isInteger(id) && typeof value === "number") counts.set(id, value)
  }
  return { done, progress, counts }
}

function exploration(value: unknown): Exploration | undefined {
  const raw = record(value)
  if (!raw) return undefined
  const statues = new Map<number, number>()
  for (const [key, entry] of Object.entries(record(raw.statues) ?? {})) {
    const level = num(record(entry)?.level)
    if (level !== undefined) statues.set(Number(key), level)
  }
  return {
    statues,
    reputation: idMap(raw.reputation),
    offerings: idMap(raw.offerings),
    explore: record(raw.explore) ? idMap(raw.explore) : undefined,
  }
}

function strings(value: unknown) {
  return list(value)?.filter(item => typeof item === "string") ?? []
}

function figure(value: unknown): Figure | undefined {
  const raw = record(value)
  const amount = num(raw?.value)
  return amount === undefined ? undefined : { value: amount, by: str(raw?.by) }
}

/**
 * The Imaginarium Theater's season state as an export's `gi_endgame.theater` has it, or a season
 * of its `mg_theater`, which has the cast as well.
 */
export function theaterOf(value: unknown): Theater | undefined {
  const theater = record(value)
  const season = num(theater?.season)
  if (!theater || season === undefined) return undefined
  const cast = list(theater.cast)
  return {
    season,
    level: num(theater.level),
    acts: count(theater.acts),
    stars: num(theater.stars),
    maxStars: num(theater.maxStars),
    starredActs: list(theater.starredActs)?.flatMap(act => num(act) ?? []),
    arcana: record(theater.arcana) ? idMap(theater.arcana) : undefined,
    cast: cast && {
      own: strings(cast),
      trial: strings(theater.trial),
      supporting: strings(theater.supporting),
    },
    challenges:
      cast &&
      (list(theater.challenges) ?? []).flatMap(challenge => {
        const raw = record(challenge)
        return raw ? [{ won: raw.won === true, team: strings(raw.team) }] : []
      }),
  }
}

/**
 * The account's own characters of a fight as the record holds them: the one player a solo run
 * lists, and of a co-op run's only the one at the account's position `own`.
 */
function stygianBuilds(
  players: unknown,
  coop: boolean,
  own: number | undefined,
): StygianFight["builds"] {
  const teams = (list(players) ?? []).map(record)
  const mine = coop
    ? own !== undefined && teams.find(t => t?.p === own)
    : teams.length === 1 && teams[0]
  if (!mine) return undefined
  const builds = new Map<string, { level?: number; constellation?: number }>()
  for (const item of list(mine.team) ?? []) {
    const member = record(item)
    const key = str(member?.key)
    if (member && key !== undefined) {
      builds.set(key, { level: num(member.level), constellation: num(member.constellation) })
    }
  }
  return builds
}

function endgame(value: unknown): Endgame | undefined {
  const raw = record(value)
  if (!raw) return undefined
  return {
    theater: theaterOf(raw.theater),
    stygian: list(record(raw.stygian)?.records)?.flatMap(item => {
      const entry = record(item)
      const season = num(entry?.season)
      const at = ms(entry?.at)
      if (!entry || season === undefined || at === undefined) return []
      const coop = entry.coop === true
      const own = num((list(entry.players) ?? []).map(record).find(p => p?.self === true)?.p)
      const fights = (list(entry.fights) ?? []).map((item): StygianFight => {
        const fight = record(item)
        const team = strings(fight?.team)
        // A co-op fight's figures are the whole party's: only one of the account's own is kept.
        const mine = (read: Figure | undefined) =>
          !coop || (read?.by !== undefined && team.includes(read.by)) ? read : undefined
        return {
          time: count(fight?.time),
          done: fight?.done === true,
          team,
          builds: stygianBuilds(fight?.players, coop, own),
          strike: mine(figure(fight?.strike)),
          damage: mine(figure(fight?.damage)),
        }
      })
      return [{ season, difficulty: count(entry.difficulty), at, coop, fights }]
    }),
    abyss: list(record(raw.abyss)?.periods)?.flatMap(item => {
      const entry = record(item)
      const season = num(entry?.season)
      if (!entry || season === undefined) return []
      const picked = (list(entry.picked) ?? []).flatMap(pick => {
        const key = str(record(pick)?.key)
        return key === undefined ? [] : [{ key, times: count(record(pick)?.times) }]
      })
      const figures: AbyssPeriod["figures"] = {}
      for (const name of ABYSS_FIGURES) {
        const read = figure(entry[name])
        if (read) figures[name] = read
      }
      const { floor, chamber, stars } = entry
      return [
        {
          season,
          floor: count(floor),
          chamber: count(chamber),
          stars: count(stars),
          picked,
          figures,
        },
      ]
    }),
  }
}

function collections(raw: Json): Collections | undefined {
  const items = record(raw.gi_collections)
  const wardrobe = record(raw.gi_wardrobe)
  if (!items && !wardrobe) return undefined
  let hangouts: Collections["hangouts"]
  const hangoutEndings = new Map<number, { claimed: number; total: number }>()
  for (const [id, chapter] of Object.entries(record(items?.hangouts) ?? {})) {
    hangouts ??= { claimed: 0, total: 0 }
    const endings = { claimed: 0, total: 0 }
    for (const ending of Object.values(record(record(chapter)?.endings) ?? {})) {
      endings.total++
      if (ending === "claimed") endings.claimed++
    }
    hangouts.total += endings.total
    hangouts.claimed += endings.claimed
    if (/^\d+$/.test(id)) hangoutEndings.set(Number(id), endings)
  }
  const quests = record(items?.quests)
  const finished = list(quests?.finished)
  return {
    blueprintIds: ids(items?.blueprints),
    formulas: ids(record(items?.crafting)?.crafting),
    furnishingSets: ids(items?.furnishingSets),
    companionRewards: ids(items?.companionRewards),
    spincrystals: ids(items?.spincrystals),
    outfits: size(record(wardrobe?.outfits)?.owned),
    gliders: size(record(wardrobe?.gliders)?.owned),
    tcgCards: size(record(items?.tcg)?.cards),
    hangouts,
    hangoutEndings: hangouts && hangoutEndings,
    livingBeings: size(record(items?.archive)?.livingBeings),
    quests: finished && ids(finished),
    activeQuests: finished && (ids(quests?.active) ?? new Set()),
    recipeLevels: levels(items?.recipes),
    codex: ids(record(items?.archive)?.materials),
  }
}

/** A record of numbers by numeric key; undefined when it is not a record. */
function levels(value: unknown): Map<number, number> | undefined {
  const items = record(value)
  if (!items) return undefined
  const found = new Map<number, number>()
  for (const [key, level] of Object.entries(items)) {
    if (typeof level === "number" && /^\d+$/.test(key)) found.set(Number(key), level)
  }
  return found
}

/** The numbers of a list; undefined when it is not a list. */
function ids(value: unknown): Set<number> | undefined {
  const items = list(value)
  return items && new Set(items.filter((id): id is number => typeof id === "number"))
}

function parties(value: unknown): GameParty[] | undefined {
  const raw = record(value)
  if (!raw) return undefined
  return Object.entries(raw)
    .flatMap(([key, entry]): GameParty[] => {
      const fields = record(entry)
      if (!fields || !/^\d+$/.test(key)) return []
      const name = str(fields.name)?.trim() ?? ""
      return [{ slot: Number(key), name, characters: strings(fields.characters) }]
    })
    .sort((a, b) => a.slot - b.slot)
}

export function parseAccount(value: unknown): Account {
  const raw = record(value) ?? {}
  const wardrobe = record(raw.gi_wardrobe)
  const info = characterInfo(raw.gi_characters)
  return {
    player: player(raw.gi_player),
    maxFriendship: record(raw.gi_characters)
      ? [...info.values()].filter(c => c.friendship === 10).length
      : undefined,
    achievements: achievements(raw),
    anecdotes: anecdotes(raw.gi_anecdotes),
    tasks: parseTasks(raw.gi_tasks, num(record(raw.gi_player)?.resin), bestComfort(raw.gi_teapot)),
    events: parseEvents(raw.gi_events),
    exploration: exploration(raw.gi_exploration),
    endgame: endgame(raw.gi_endgame),
    collections: collections(raw),
    parties: parties(wardrobe?.teams),
    currentParty: num(wardrobe?.currentTeam),
    characters: characters(raw.characters),
    weapons: weapons(raw.weapons),
    artifacts: artifacts(raw.artifacts),
    materials: materials(raw.materials),
    characterInfo: info,
    traveler: num(raw.mg_traveler),
    furnishings: record(raw.mg_furnishings) && idMap(raw.mg_furnishings),
    abyssChambers: abyssChambersOf(raw.mg_abyss),
    theaterPast: list(record(raw.mg_theater)?.seasons)?.flatMap(run => theaterOf(run) ?? []),
  }
}

/** Four floors of three chambers, each with its stars, or none: a part of them says nothing. */
export function abyssChambersOf(value: unknown): AbyssChambers | undefined {
  const raw = record(value)
  const start = ms(raw?.start)
  const floors = list(raw?.floors)?.map(floor =>
    (list(floor) ?? []).flatMap(stars => {
      const n = num(stars)
      return n !== undefined && Number.isInteger(n) && n >= 0 && n <= 3 ? [n] : []
    }),
  )
  if (start === undefined || floors?.length !== 4) return undefined
  return floors.every(floor => floor.length === 3) ? { start, floors } : undefined
}
