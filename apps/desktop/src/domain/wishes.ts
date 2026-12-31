// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * An account's wish history worked out: each banner's pity, the 50/50s won
 * and lost, Capturing Radiance's count, and how each past event banner went.
 * Records are stored oldest first; a record's place in the pity counts comes
 * from that order (the game's ids grow with each wish).
 */

import { names } from "@/domain/gameData"
import {
  LONG_RUN,
  LONG_RUN_HELD,
  RADIANCE_MAX,
  RADIANCE_START,
  radianceAfterLoss,
  radianceAfterWin,
  radianceRate,
} from "@/domain/wishOdds"
import { type Banner, wishTable } from "@/domain/wishTable"

export type WishRecord = {
  /** The game's record id, as text: it does not fit a number. */
  id: string
  gachaType: number
  /** 0 when the source named none. */
  itemId: number
  /** By the item id; 0 for an item the data does not know. */
  rank: number
  /** Unix milliseconds. */
  time: number
  /** As the source wrote it, kept only for a record without an item id. */
  name: string
  /** Seen as it was made, without an official record yet; the id is the page's own. */
  live?: true
  /**
   * Who said whether it was won by Capturing Radiance, over the counter: the
   * game, of its wish (one or ten items), that it was (`game`) or was not
   * (`gameNot`), or the user, that it was or was not.
   */
  radiance?: "game" | "gameNot" | "marked" | "unmarked"
}

const DAY = 86_400_000
/** An account's wishes seen as they were made that wait for their official records. */
export type WaitingWishes = { count: number; oldest: number }
/** Waiting this long, the user is told to update the records, and again at the second. */
export const WAITING_STALE = 7 * DAY
export const WAITING_LAST_CALL = 150 * DAY
/** The game's history goes back about six months: what is older gets no record any more. */
export const HISTORY_KEPT = 180 * DAY

export const POOLS = ["character", "weapon", "chronicled", "standard", "novice"] as const
export type PoolKey = (typeof POOLS)[number]

/** The banner type each pool's records carry; the character event's second banner is 400. */
const POOL_OF: Record<number, PoolKey> = {
  301: "character",
  400: "character",
  302: "weapon",
  500: "chronicled",
  200: "standard",
  100: "novice",
}

/** Wishes to a guaranteed five-star; the novice wish ends after 20. */
export const HARD_PITY: Record<PoolKey, number> = {
  character: 90,
  weapon: 80,
  chronicled: 90,
  standard: 90,
  novice: 20,
}

/** Capturing Radiance starts with 5.0 (2024-08-28): records before it do not count. */
export const RADIANCE_FROM = Date.UTC(2024, 7, 27, 22)

/** What a five-star of an event banner was: a 50/50 won, the featured one after a lost 50/50, a 50/50 lost, or won by Capturing Radiance. */
export type Tag = "won" | "guaranteed" | "lost" | "radiance"

/**
 * What a 50/50's five-star shows of Capturing Radiance: lost; featured, with
 * nobody's word on how; or featured and said to be won by it or not.
 */
type Seen = "lost" | "up" | "radiant" | "plain"
type Move = { from: number; to: number; weight: number; radiant: boolean }

const COUNTS = Array.from({ length: RADIANCE_MAX + 1 }, (_, count) => count)

/** Where a 50/50 seen as `seen` takes the counter from each value, and how likely (wishOdds.ts). */
function movesOf(seen: Seen): Move[] {
  const moves: Move[] = []
  for (const from of COUNTS) {
    const rate = radianceRate(from)
    const half = (1 - rate) / 2
    if (seen === "lost") {
      moves.push({ from, to: radianceAfterLoss(from), weight: half, radiant: false })
    }
    if (seen === "up" || seen === "plain") {
      moves.push({ from, to: radianceAfterWin(from), weight: half, radiant: false })
    }
    if (seen === "up" || seen === "radiant") {
      moves.push({ from, to: RADIANCE_START, weight: rate, radiant: true })
    }
  }
  return moves
}

const shares = (list: number[]) => {
  const sum = list.reduce((a, b) => a + b, 0)
  return list.map(value => value / sum)
}

/**
 * What is known before a character event's first record: the chance of each
 * counter value with a 50/50 next (`fifty`), and beside it with a guarantee
 * already held (`held`).
 */
type Start = { fifty: readonly number[]; held: readonly number[] }

/**
 * A guarantee held at the start, met by a featured five-star: the counter stays.
 * Weighed against a 50/50 from the same value.
 */
const heldMoves = ({ fifty, held }: Start): Move[] =>
  COUNTS.flatMap(count => {
    const share = held[count] ?? 0
    if (share === 0) return []
    return [{ from: count, to: count, weight: share / (fifty[count] ?? 0), radiant: false }]
  })

/**
 * Follows Capturing Radiance's counter through the 50/50s since 5.0, oldest
 * first, from `start`; a featured first five-star may have come of a guarantee
 * held then, and been no 50/50. The records do not hold the counter, and a
 * 50/50 won with it at 6 to 8 was won by Capturing Radiance or was not, which
 * leave it at different values: so every value is followed with its chance.
 * Gives each value's chance after the last 50/50, and for each one seen as "up"
 * the chance it was won by Capturing Radiance, the 50/50s after it counted in
 * (a path that runs into a record it cannot give is out). A record or a word
 * the counter rules out altogether stands, and moves the counter as it would.
 * `since` is the 50/50 the counter was last known before: what is open before
 * it no longer moves the counter; past the last one when the counter is known
 * now, and the first when it never was (`startOpen`).
 */
function followRadiance(seen: readonly Seen[], start: Start) {
  // With no five-star yet, the counter may stand under a guarantee or without one.
  let odds: readonly number[] =
    seen.length > 0
      ? start.fifty
      : shares(COUNTS.map(count => (start.fifty[count] ?? 0) + (start.held[count] ?? 0)))
  const steps = seen.map((kind, index) => {
    const before = odds
    const at = (count: number) => before[count] ?? 0
    let moves = movesOf(kind)
    if (index === 0 && (kind === "up" || kind === "plain")) moves = [...moves, ...heldMoves(start)]
    if (!moves.some(move => at(move.from) * move.weight > 0)) {
      moves = moves.map(move => ({ ...move, weight: 1 }))
    }
    const next = COUNTS.map(() => 0)
    for (const move of moves) next[move.to] = (next[move.to] ?? 0) + at(move.from) * move.weight
    odds = shares(next)
    return { before, moves }
  })
  // How well each value before a 50/50 fits the records from it on.
  let fit = COUNTS.map(() => 1)
  const chances = seen.map(() => 0)
  for (const [index, { before, moves }] of [...steps.entries()].reverse()) {
    let radiant = 0
    let all = 0
    const back = COUNTS.map(() => 0)
    for (const move of moves) {
      const weight = move.weight * (fit[move.to] ?? 0)
      back[move.from] = (back[move.from] ?? 0) + weight
      all += (before[move.from] ?? 0) * weight
      if (move.radiant) radiant += (before[move.from] ?? 0) * weight
    }
    chances[index] = radiant / all
    fit = shares(back)
  }
  const known = (list: readonly number[]) => list.filter(share => share > 0).length === 1
  const last = known(odds) ? seen.length : steps.findLastIndex(step => known(step.before))
  return { odds, chances, since: Math.max(0, last), startOpen: last < 0 }
}

/**
 * Where a character event's records start: the counter at 3 and no guarantee
 * where they reach back before 5.0, or there are none; else unknown, so each as
 * often as in the long run.
 */
function startOf(first: WishRecord | undefined): Start {
  if (first && first.time >= RADIANCE_FROM) return { fifty: LONG_RUN, held: LONG_RUN_HELD }
  return {
    fifty: COUNTS.map(count => Number(count === RADIANCE_START)),
    held: COUNTS.map(() => 0),
  }
}

/** How a five-star counts for Capturing Radiance's counter; not at all off the character banner, before 5.0, or guaranteed. */
function seenOf(pull: Pull): Seen | undefined {
  if (pull.pool !== "character" || pull.time < RADIANCE_FROM) return undefined
  if (pull.tag === undefined || pull.tag === "guaranteed") return undefined
  if (pull.tag === "lost") return "lost"
  if (pull.radiance === "game" || pull.radiance === "marked") return "radiant"
  return pull.radiance === "unmarked" || pull.radiance === "gameNot" ? "plain" : "up"
}

/** What an item id is, as a GOOD key: undefined for one the data does not know. */
export function itemOf(
  itemId: number,
): { kind: "characters" | "weapons"; key: string } | undefined {
  const item = wishTable().items[itemId]
  if (item === undefined) return undefined
  return { kind: item.startsWith("c:") ? "characters" : "weapons", key: item.slice(2) }
}

/** The item id of a character or weapon by its GOOD key; undefined for one no record can name. */
export function itemIdOf(kind: "characters" | "weapons", key: string) {
  const item = `${kind === "characters" ? "c" : "w"}:${key}`
  const id = Object.entries(wishTable().items).find(([, value]) => value === item)?.[0]
  return id === undefined ? undefined : Number(id)
}

export const isStandard = (itemId: number) => wishTable().standard.includes(itemId)

const RARITIES: Record<"characters" | "weapons", Record<string, { rarity?: number }>> = names

/**
 * An item's star rank by its id. One newer than this version's names has the rank it is featured
 * at, so that the pity counts still hold; 0 for one never featured either.
 */
export function rankOf(itemId: number) {
  const item = itemOf(itemId)
  const rank = item && RARITIES[item.kind][item.key]?.rarity
  if (rank !== undefined) return rank
  const { banners } = wishTable()
  if (banners.some(banner => banner.up5.includes(itemId))) return 5
  return banners.some(banner => banner.up4.includes(itemId)) ? 4 : 0
}

/** Orders record ids, which are numbers too large for a JS number. */
export function compareIds(a: string, b: string) {
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)
}

export function poolOf(gachaType: number): PoolKey | undefined {
  return POOL_OF[gachaType]
}

/**
 * The event banner a record was wished on, by its type and time. A character
 * event five-star featured on the other banner of its time was wished there:
 * some exports write both banners' records as 301.
 */
export function bannerOf(record: WishRecord): Banner | undefined {
  const at = wishTable().banners.filter(
    banner => banner.from <= record.time && record.time <= banner.to,
  )
  const own = at.find(banner => banner.type === record.gachaType)
  if (poolOf(record.gachaType) !== "character" || record.rank !== 5) return own
  if (own?.up5.includes(record.itemId)) return own
  const other = at.find(
    banner => poolOf(banner.type) === "character" && banner.up5.includes(record.itemId),
  )
  return other ?? own
}

/**
 * The ids of records typed 301 that were wished on the character event's
 * second banner (400): a five-star featured only there, and the rest of its
 * wish, whose records share its time. The others cannot be told apart. One seen
 * as it was made has its banner from the game.
 */
export function misfiledIds(records: readonly WishRecord[]): string[] {
  const times = new Set(
    records
      .filter(r => !r.live && r.gachaType === 301 && r.rank === 5 && bannerOf(r)?.type === 400)
      .map(r => r.time),
  )
  return records.filter(r => !r.live && r.gachaType === 301 && times.has(r.time)).map(r => r.id)
}

/** A record in its pool, with its place in the pity counts. */
export type Pull = WishRecord & {
  pool: PoolKey
  /** For a four- or five-star: the wishes since the pool's previous one of its rank, itself included. */
  pity: number
  /** For a four-star: the wishes since the pool's previous five-star, itself included. */
  run?: number
  /** A 50/50 won that may or may not have been won by Capturing Radiance is tagged the likelier of the two. */
  tag?: Tag
  /** For such a one: the chance it was won by Capturing Radiance, above 0 and below 1. */
  maybe?: number
}

export type PoolSummary = {
  key: PoolKey
  total: number
  first?: number
  last?: number
  /** Wishes since the last five-star (the novice wish: wishes made). */
  pity: number
  pity4: number
  /** The next five-star is the featured one: the last was not. */
  guaranteed: boolean
  /** Capturing Radiance's counter (character event only): its likeliest value, and the chance of each, 0 to 9. */
  radiance: number
  radianceOdds: readonly number[]
  /**
   * The counter is open for not knowing where it started: its records begin
   * after 5.0 and nothing in them has pinned it since.
   */
  radianceStartOpen: boolean
  /** The five-stars the counter hangs on while it is open: those with `maybe` since it was last known, newest first. */
  radianceOpen: Pull[]
  /** Newest first. */
  fives: Pull[]
  fours: Pull[]
  /** The five-stars' average pity, and wishes per featured five-star. */
  average?: number
  averageUp?: number
}

/** Each pool's records with their pity counts and tags, oldest first. */
export function pullsByPool(records: readonly WishRecord[]): Record<PoolKey, Pull[]> {
  const pulls: Record<PoolKey, Pull[]> = {
    character: [],
    weapon: [],
    chronicled: [],
    standard: [],
    novice: [],
  }
  const since: Record<PoolKey, { 4: number; 5: number }> = {
    character: { 4: 0, 5: 0 },
    weapon: { 4: 0, 5: 0 },
    chronicled: { 4: 0, 5: 0 },
    standard: { 4: 0, 5: 0 },
    novice: { 4: 0, 5: 0 },
  }
  const guaranteed: Record<PoolKey, boolean> = {
    character: false,
    weapon: false,
    chronicled: false,
    standard: false,
    novice: false,
  }
  for (const record of records) {
    const pool = poolOf(record.gachaType)
    if (pool === undefined) continue
    const count = since[pool]
    count[4]++
    count[5]++
    const pull: Pull = { ...record, pool, pity: 0 }
    if (record.rank === 4) {
      pull.pity = count[4]
      pull.run = count[5]
      count[4] = 0
    } else if (record.rank === 5) {
      pull.pity = count[5]
      count[5] = 0
      if (pool === "character" || pool === "weapon") {
        // A lost 50/50 gives a standard five-star, so anything else was featured,
        // whatever banner the record's time falls in: some exports fill old
        // history in at one made-up time.
        const up = !isStandard(record.itemId) || !!bannerOf(record)?.up5.includes(record.itemId)
        // What the game or the user said goes over what the records add up to, a guarantee too.
        const said = pool === "character" && up ? record.radiance : undefined
        const radiant = said === "game" || said === "marked"
        // A standard one after a guarantee means records are missing in between: it was lost.
        if (guaranteed[pool] && up && !radiant) pull.tag = "guaranteed"
        else if (up) pull.tag = radiant ? "radiance" : "won"
        else pull.tag = "lost"
        guaranteed[pool] = !up
      }
    }
    pulls[pool].push(pull)
  }
  // The 50/50s won that nobody spoke for: by the counter.
  const counted = pulls.character.flatMap(pull => {
    const seen = seenOf(pull)
    return seen ? [{ pull, seen }] : []
  })
  const start = startOf(pulls.character[0])
  const { chances } = followRadiance(
    counted.map(one => one.seen),
    start,
  )
  for (const [index, { pull, seen }] of counted.entries()) {
    const chance = chances[index] ?? 0
    if (seen !== "up") continue
    // With the start unknown, the first one may have come of a guarantee and been
    // no 50/50: the counter weighs that in, and it is not asked about.
    if (index === 0 && start.held.some(share => share > 0)) continue
    if (chance >= 0.5) pull.tag = "radiance"
    if (chance > 0 && chance < 1) pull.maybe = chance
  }
  return pulls
}

export type RadianceEdit = "mark" | "unmark" | "restore" | "confirm"

/**
 * What the user may do about a five-star's Capturing Radiance: say which it
 * was where the counter leaves it open, mark a won 50/50 as won by it, mark
 * one the counter gave it as not, or take their word back. Character event
 * since 5.0, with an official record; the game's word stays.
 */
export function radianceEdit(pull: Pull): RadianceEdit | undefined {
  if (pull.live || pull.pool !== "character" || pull.time < RADIANCE_FROM) return undefined
  if (pull.radiance === "marked" || pull.radiance === "unmarked") return "restore"
  if (pull.radiance === "game" || pull.radiance === "gameNot") return undefined
  if (pull.maybe !== undefined) return "confirm"
  if (pull.tag === "won") return "mark"
  if (pull.tag === "radiance") return "unmark"
  return undefined
}

export type RadianceLock = "early" | "guaranteed" | "gameNot" | "live"

/**
 * Why a character event UP five-star's Capturing Radiance cannot be changed:
 * before 5.0, a guarantee (never Radiance), the game having said it was not, or
 * no official record yet. None when it can, for the game's own mark (its tip
 * says so) and for other pools.
 */
export function radianceLock(pull: Pull): RadianceLock | undefined {
  const up = pull.tag !== undefined && pull.tag !== "lost"
  if (pull.pool !== "character" || !up || pull.radiance === "game" || radianceEdit(pull)) {
    return undefined
  }
  if (pull.time < RADIANCE_FROM) return "early"
  if (pull.tag === "guaranteed") return "guaranteed"
  if (pull.radiance === "gameNot") return "gameNot"
  return pull.live ? "live" : undefined
}

export function summarize(key: PoolKey, pulls: readonly Pull[]): PoolSummary {
  let pity = 0
  let pity4 = 0
  for (const pull of pulls) {
    pity = pull.rank === 5 ? 0 : pity + 1
    pity4 = pull.rank >= 4 ? 0 : pity4 + 1
  }
  if (key === "novice") pity = pulls.length
  const fives = pulls.filter(pull => pull.rank === 5)
  const ups = fives.filter(pull => pull.tag !== "lost")
  const lastUp = pulls.findLastIndex(pull => pull.rank === 5 && pull.tag !== "lost")
  const last5 = fives.at(-1)
  const counted = fives.filter(pull => seenOf(pull))
  const { odds, since, startOpen } = followRadiance(
    counted.flatMap(pull => seenOf(pull) ?? []),
    startOf(key === "character" ? pulls[0] : undefined),
  )
  return {
    key,
    total: pulls.length,
    first: pulls[0]?.time,
    last: pulls.at(-1)?.time,
    pity,
    pity4,
    guaranteed: last5?.tag === "lost",
    radiance: odds.indexOf(Math.max(...odds)),
    radianceOdds: odds,
    radianceStartOpen: startOpen,
    radianceOpen: counted
      .slice(since)
      .filter(pull => pull.maybe !== undefined)
      .toReversed(),
    fives: fives.toReversed(),
    fours: pulls.filter(pull => pull.rank === 4).toReversed(),
    average:
      fives.length > 0 ? fives.reduce((sum, pull) => sum + pull.pity, 0) / fives.length : undefined,
    averageUp:
      (key === "character" || key === "weapon") && ups.length > 0
        ? (lastUp + 1) / ups.length
        : undefined,
  }
}

/** Every pool's summary, in `POOLS` order. */
export function summarizeAll(records: readonly WishRecord[]): PoolSummary[] {
  const pulls = pullsByPool(records)
  return POOLS.map(key => summarize(key, pulls[key]))
}

/** How lucky a five-star was: its pity against the hard pity. */
export type Luck = "good" | "fair" | "bad"

export function luckOf(pity: number, of: number): Luck {
  const share = pity / of
  return share <= 0.67 ? "good" : share <= 0.84 ? "fair" : "bad"
}

/** An event banner's wishes, as the past banners page shows it. */
export type BannerPulls = {
  banner: Banner
  pulls: number
  fours: number
  /** The four-stars got, one entry an item: featured first, then by count, then newest. */
  fourItems: { itemId: number; name: string; count: number; up: boolean }[]
  /** Newest first. */
  fives: Pull[]
  /** The pity carried to the next banner when it gave no five-star. */
  carried: number
  gotUp: boolean
}

/** A banner's four-stars by item, those in `up4` marked featured. */
function fourItems(pulls: readonly Pull[], up4: readonly number[]): BannerPulls["fourItems"] {
  const items = new Map<number, BannerPulls["fourItems"][number] & { last: number }>()
  for (const [index, pull] of pulls.entries()) {
    if (pull.rank !== 4) continue
    const item = items.get(pull.itemId)
    if (item) {
      item.count++
      item.last = index
    } else {
      const up = up4.includes(pull.itemId)
      items.set(pull.itemId, { itemId: pull.itemId, name: pull.name, count: 1, up, last: index })
    }
  }
  return [...items.values()]
    .sort((a, b) => Number(b.up) - Number(a.up) || b.count - a.count || b.last - a.last)
    .map(({ itemId, name, count, up }) => ({ itemId, name, count, up }))
}

/**
 * Each event banner's wishes, newest banner first. The character event's two
 * banners at a time are told apart by the records' type.
 */
export function bannerPulls(records: readonly WishRecord[]): BannerPulls[] {
  const pulls = pullsByPool(records)
  const list = wishTable().banners.map(banner => {
    const pool = poolOf(banner.type)
    const mine = (pool ? pulls[pool] : []).filter(
      pull => pull.gachaType === banner.type && banner.from <= pull.time && pull.time <= banner.to,
    )
    const fives = mine.filter(pull => pull.rank === 5)
    let carried = 0
    const lastPull = mine.at(-1)
    if (lastPull && pool) {
      const all = pulls[pool]
      const end = all.indexOf(lastPull)
      for (let i = end; i >= 0 && all[i]?.rank !== 5; i--) carried++
    }
    return {
      banner,
      pulls: mine.length,
      fours: mine.filter(pull => pull.rank === 4).length,
      // The chronicled wish features nearly every four-star: none is marked there.
      fourItems: fourItems(mine, pool === "chronicled" ? [] : banner.up4),
      fives: fives.toReversed(),
      carried,
      gotUp: fives.some(pull => banner.up5.includes(pull.itemId)),
    }
  })
  return list.toReversed()
}

/** The latest version, and whether its second half's banners are known yet. */
export function latestVersion() {
  const { banners, versions } = wishTable()
  const version = versions.at(-1) ?? ""
  const second = banners.some(banner => banner.version === version && banner.phase >= 2)
  return { version, second }
}

/** A featured item's history: the banners (version index, half) it was featured on. */
export type Featured = {
  itemId: number
  kind: "characters" | "weapons"
  rank: 4 | 5
  /** Version index (into the table's `versions`) and half (0 first, 1 second), oldest first; chronicled for the chronicled wish. */
  times: { version: number; half: 0 | 1; chronicled: boolean }[]
  standard: boolean
}

/** Every item featured on a character or weapon event banner, and the chronicled wish's five-stars. */
export function featuredHistory(): Featured[] {
  const byItem = new Map<number, Featured>()
  const { banners, versions } = wishTable()
  for (const banner of banners) {
    const chronicled = banner.type === 500
    const version = versions.indexOf(banner.version)
    const half = banner.phase >= 2 ? 1 : 0
    for (const [rank, list] of [
      [5, banner.up5],
      [4, chronicled ? [] : banner.up4],
    ] as const) {
      for (const itemId of list) {
        const item = itemOf(itemId)
        if (!item) continue
        let entry = byItem.get(itemId)
        if (!entry) {
          entry = { itemId, kind: item.kind, rank, times: [], standard: isStandard(itemId) }
          byItem.set(itemId, entry)
        }
        if (
          !entry.times.some(
            t => t.version === version && t.half === half && t.chronicled === chronicled,
          )
        ) {
          entry.times.push({ version, half, chronicled })
        }
      }
    }
  }
  return [...byItem.values()]
}

/** The version and half an item was last featured in, the chronicled wish aside; undefined if never. */
export function lastFeatured(itemId: number): { version: string; half: 0 | 1 } | undefined {
  const banner = wishTable().banners.findLast(
    b => b.type !== 500 && (b.up5.includes(itemId) || b.up4.includes(itemId)),
  )
  return banner && { version: banner.version, half: banner.phase >= 2 ? 1 : 0 }
}

/** Every pull of one item, newest first. */
export function itemPulls(records: readonly WishRecord[], itemId: number): Pull[] {
  return Object.values(pullsByPool(records))
    .flat()
    .filter(pull => pull.itemId === itemId)
    .sort((a, b) => b.time - a.time || compareIds(b.id, a.id))
}

/** How many of each character or weapon the records hold, rarest and most first. */
export function wishInventory(records: readonly WishRecord[], kind: "characters" | "weapons") {
  const counts = new Map<number, { record: WishRecord; count: number }>()
  for (const record of records) {
    if (itemOf(record.itemId)?.kind !== kind) continue
    const item = counts.get(record.itemId)
    if (item) item.count++
    else counts.set(record.itemId, { record, count: 1 })
  }
  return [...counts.values()].sort(
    (a, b) =>
      b.record.rank - a.record.rank || b.count - a.count || a.record.itemId - b.record.itemId,
  )
}
