// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { CharacterSeeds } from "@/domain/gearSeeds"
import type { SoloGear } from "@/domain/gearSolo"
import type { Artifact, SlotKey } from "@/domain/good"
import { SLOTS } from "@/domain/good"
import type { Stage } from "@/domain/planner"
import { text } from "@/i18n"
import { type RollRow, rollShares, sumRolls } from "./rolls"
import { type Suggested, seedSum, swapsOf } from "./useSuggested"

// The router reads the hash and listens for changes when loaded; tests run without a window.
vi.stubGlobal("location", { hash: "" })
vi.stubGlobal("addEventListener", () => {})
const { raiseOf } = await import("./OverviewLinks")
const { OverviewTiles } = await import("./OverviewTiles")

const t = text.characterDetail

const piece = (slotKey: SlotKey): Artifact => ({
  setKey: "FakeSet",
  slotKey,
  level: 20,
  rarity: 5,
  mainStatKey: "hp",
  location: "FakeHero",
  lock: false,
  substats: [],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
})

const WORN = SLOTS.map(slot => ({ artifact: piece(slot) }))

type Solo = {
  now?: object
  next?: object
  /** The slots with another piece suggested. */
  changed?: SlotKey[]
  member?: object
  slots?: object[]
}

const reading = (changes: object = {}) => ({
  value: 100,
  outside: 0,
  short: 0,
  score: 200,
  stats: { enerRech_: 120 },
  kind: "dmg",
  entry: "FakeEntry",
  title: "Fake hit",
  ...changes,
})

/** What the optimizer has for a character alone, of the parts read here. */
const solo = ({ now, next, changed = [], member, slots = [] }: Solo) =>
  ({
    member: {
      pins: [],
      unadvised: false,
      useful: true,
      worn: WORN,
      picks: WORN.map(pick =>
        changed.includes(pick.artifact.slotKey) ? { artifact: piece(pick.artifact.slotKey) } : pick,
      ),
      now: reading(now),
      next: reading(next),
      ...member,
    },
    slots,
  }) as unknown as SoloGear

const seeds = { count: 0, chance: 0, isWhole: true }
const tiles = (suggested: Suggested | undefined, recharge?: number) =>
  renderToStaticMarkup(
    <OverviewTiles
      characterKey="FakeHero"
      pieces={[]}
      marks={undefined}
      recharge={recharge}
      suggested={suggested}
    />,
  )

describe("OverviewTiles", () => {
  it("says there is no build in place of what goes by one", () => {
    const html = tiles(undefined)
    expect(html).toContain(t.noBuild)
    expect(html).not.toContain(text.gear.views.seeds)
  })

  it("says it is working until the optimizer has an answer, or that it failed", () => {
    expect(tiles({ solo: "working", seeds: "working" }).split(t.calculating)).toHaveLength(4)
    expect(tiles({ solo: "failed", seeds })).toContain(text.gear.team.failed)
  })

  it("tells how much more the pieces suggested do and how many change", () => {
    const html = tiles({
      solo: solo({ next: { value: 110 }, changed: ["sands", "goblet"] }),
      seeds,
    })
    expect(html).toContain("+10.0%")
    expect(html).toContain(t.tiles.swap(2))
    expect(html).toContain("width:90.9")
  })

  it("puts the Energy Recharge first where the pieces suggested make up for it", () => {
    const html = tiles({
      solo: solo({
        now: { short: 2, stats: { enerRech_: 100 } },
        next: { value: 80, stats: { enerRech_: 157 } },
        changed: ["sands"],
        member: { erFloor: 150, unadvised: true },
      }),
      seeds,
    })
    expect(html).toContain("100% → 157%")
    expect(html).toContain("−20.0%")
  })

  it("marks the Energy Recharge met or short by the build's least", () => {
    const by = (erFloor?: number) => ({ solo: solo({ member: { erFloor } }), seeds })
    expect(tiles(by(110), 120)).toContain(t.tiles.met)
    expect(tiles(by(130), 120)).not.toContain(t.tiles.met)
    // Never rounded up to the least it is short of.
    expect(tiles(by(130), 129.96)).toContain("129%")
    expect(tiles(by(), 120)).not.toContain(t.tiles.met)
    expect(tiles(by(0), 120)).not.toContain(t.tiles.met)
  })
})

describe("OverviewTiles without enough pieces", () => {
  it("says so in place of nothing to gain", () => {
    const none = tiles({ solo: solo({ member: { worn: [], picks: [] } }), seeds })
    expect(none).toContain(t.tiles.noPieces)
    expect(none).not.toContain(text.gear.team.same)
    const few = tiles({ solo: solo({}), seeds: { ...seeds, isWhole: false } })
    expect(few).toContain(t.tiles.notWhole)
    expect(few).not.toContain(text.gear.seeds.none)
  })
})

describe("swapsOf", () => {
  it("has the pieces to change, with a number only for those that do more", () => {
    const slots = [
      { slot: "sands", back: { value: 100, kind: "dmg" } },
      { slot: "goblet", back: { value: 112, kind: "dmg" } },
    ]
    const found = swapsOf({
      solo: solo({ next: { value: 110 }, changed: ["sands", "goblet", "circlet"], slots }),
      seeds,
    })
    expect([...found]).toEqual([
      ["sands", "+10.0%"],
      ["goblet", undefined],
      ["circlet", undefined],
    ])
  })

  it("leaves the numbers out where the pieces do less together", () => {
    const found = swapsOf({
      solo: solo({
        next: { value: 90 },
        changed: ["sands"],
        member: { unadvised: true },
        slots: [{ slot: "sands", back: { value: 80, kind: "dmg" } }],
      }),
      seeds,
    })
    expect([...found]).toEqual([["sands", undefined]])
  })

  it("has none where the pieces worn may stay, or are kept by the player", () => {
    expect(swapsOf({ solo: solo({}), seeds }).size).toBe(0)
    const better = { next: { value: 110 }, changed: ["sands" as const] }
    expect(swapsOf({ solo: solo(better), seeds }).size).toBe(1)
    expect(swapsOf({ solo: solo({ ...better, member: { kept: true } }), seeds }).size).toBe(0)
    expect(swapsOf({ solo: "working", seeds }).size).toBe(0)
    expect(swapsOf(undefined).size).toBe(0)
  })
})

describe("seedSum", () => {
  it("counts the pieces worth levelling in every slot and takes their highest chance", () => {
    const found = {
      five: SLOTS.map(piece),
      slots: [
        { slot: "flower", seeds: [{ chance: 0.3 }, { chance: 0.04 }] },
        { slot: "sands", seeds: [{ chance: 0.01, together: {} }, { chance: 0 }] },
      ],
    } as unknown as CharacterSeeds
    expect(seedSum(found, 0.05)).toEqual({ count: 2, chance: 0.3, isWhole: true })
    expect(seedSum({ ...found, slots: [] }, 0.05)).toEqual(seeds)
    expect(seedSum({ ...found, five: [piece("flower")] }, 0.05)).toMatchObject({ isWhole: false })
  })
})

describe("raiseOf", () => {
  const card = (from: Stage, talents: [number, number, number], to = { level: 90, phase: 6 }) => ({
    goal: {
      id: "fake",
      kind: "character" as const,
      key: "FakeHero",
      to: { stage: to, talents: { auto: 6, skill: 9, burst: 10 } },
    },
    from: {
      stage: from,
      talents: { auto: talents[0], skill: talents[1], burst: talents[2] },
    },
    caps: [20, 40, 50, 60, 70, 80, 90],
  })
  const top = { level: 90, phase: 6 }

  it("takes the level first, then the talents still to raise", () => {
    expect(raiseOf(card({ level: 80, phase: 5 }, [1, 1, 1]))).toMatchObject({
      from: "80",
      to: "90",
    })
    expect(raiseOf(card(top, [6, 8, 9]))).toMatchObject({ from: 8, to: 10 })
    expect(raiseOf(card(top, [6, 9, 10]))).toBeUndefined()
  })

  it("counts an ascension alone as still to raise", () => {
    const raise = raiseOf(card({ level: 80, phase: 5 }, [6, 9, 10], { level: 80, phase: 6 }))
    expect(raise).toMatchObject({ from: "80", to: "80★" })
  })
})

describe("rollShares", () => {
  const rolls = (count: number, effective: number) => ({ count, estimated: false, effective })
  const rows: RollRow[] = [
    { key: "critRate_", weight: 100, rolls: rolls(8, 8) },
    { key: "atk_", weight: 50, rolls: rolls(4, 2) },
    { key: "atk", weight: 50, rolls: rolls(2, 0.5) },
    { key: "def", weight: 0, rolls: rolls(6, 0) },
    { key: "pyro_dmg_", weight: 100 },
  ]

  it("takes flat and percentage stats as one and leaves what does not count", () => {
    const { shares, rest } = rollShares(rows)
    expect(shares).toEqual([
      { key: "atk", amount: 2.5 },
      { key: "critRate_", amount: 8 },
    ])
    expect(rest).toBeCloseTo(9.5)
    expect(sumRolls(rows)).toEqual({ count: 20, estimated: false, effective: 10.5 })
  })
})
