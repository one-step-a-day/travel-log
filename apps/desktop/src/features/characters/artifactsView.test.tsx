// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { artifactMarks } from "@/domain/artifactMark"
import type { SoloGear } from "@/domain/gearSolo"
import type { Artifact, Character, SlotKey } from "@/domain/good"
import { text } from "@/i18n"

// The router reads the hash and listens for changes when loaded; tests run without a window.
vi.stubGlobal("location", { hash: "" })
vi.stubGlobal("addEventListener", () => {})
const { ArtifactsView } = await import("./ArtifactsView")
const { SharesCard } = await import("./SharesCard")
const { useGearViewStore } = await import("@/stores/gearViewStore")

const t = text.characterDetail

const piece = (slotKey: SlotKey, changes: Partial<Artifact> = {}): Artifact => ({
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
  ...changes,
})

const view = (props: Partial<Parameters<typeof ArtifactsView>[0]> = {}) =>
  renderToStaticMarkup(
    <ArtifactsView
      characterKey="FakeHero"
      weapon={undefined}
      artifacts={[piece("flower"), piece("plume")]}
      marks={undefined}
      suggested={undefined}
      {...props}
    />,
  )

/** What the optimizer has for a character alone, of the parts read here. */
const solo = (now: object = {}, member: object = {}) => {
  const worn = [{ artifact: piece("flower") }, { artifact: piece("plume") }]
  const reading = {
    value: 1000,
    kind: "damage",
    entry: "FakeEntry",
    title: "Fake hit",
    stats: { enerRech_: 120 },
    outside: 0,
    short: 0,
  }
  return {
    member: {
      pins: [],
      useful: true,
      worn,
      picks: [{ artifact: piece("flower") }, worn[1]],
      now: { ...reading, ...now },
      next: { ...reading, value: 1100 },
      ...member,
    },
    slots: [{ slot: "flower", back: { ...reading, value: 1000 } }],
    makeup: {
      now: [
        { key: "critRate_", amount: 600 },
        { key: "base", amount: 400 },
      ],
    },
  } as unknown as SoloGear
}

describe("ArtifactsView", () => {
  it("boxes each piece's icon in the colors of its rarity", () => {
    const html = view({ artifacts: [piece("flower"), piece("plume", { rarity: 4 })] })
    expect(html).toContain("from-(--rarity-5-from)")
    expect(html).toContain("from-(--rarity-4-from)")
  })

  it("says that nothing is worn", () => {
    expect(view({ artifacts: [] })).toContain(text.characters.noArtifacts)
  })

  it("marks the pieces the optimizer would change with how much more that does", () => {
    expect(view()).not.toContain(t.swappable)
    const html = view({ suggested: { solo: solo(), seeds: "working" } })
    expect(html.split(t.swappable)).toHaveLength(2)
    expect(html).toContain("+10.0%")
  })

  it("names the option that counts what is below its highest level as at it", () => {
    const character = { key: "FakeHero", constellation: 0 } as Character
    const says = (expected: boolean, level: number, artifacts = [piece("flower")]) => {
      // What is rendered to text reads the stores as they started.
      useGearViewStore.getInitialState().expected = expected
      const weapon = { key: "StaffOfHoma", level, ascension: 6, refinement: 1 }
      const html = view({
        weapon: { ...weapon, location: "FakeHero", lock: false },
        artifacts,
        marks: artifactMarks(character, undefined, artifacts),
        suggested: { solo: solo(), seeds: "working" },
      })
      useGearViewStore.getInitialState().expected = false
      return html.includes(text.gear.team.expected)
    }
    expect(says(true, 80)).toBe(true)
    expect(says(true, 90)).toBe(false)
    expect(says(true, 90, [piece("flower", { level: 16 })])).toBe(true)
    expect(says(false, 80, [piece("flower", { level: 16 })])).toBe(false)
  })

  it("marks the lowest score only where the pieces differ", () => {
    const character = { key: "FakeHero", constellation: 0 } as Character
    const low = (artifacts: Artifact[]) =>
      view({ artifacts, marks: artifactMarks(character, undefined, artifacts) }).includes(
        "rounded-[2px] bg-(--warn)",
      )
    const good = piece("plume", { substats: [{ key: "critRate_", value: 6.6 }] })
    expect(low([piece("flower"), good])).toBe(true)
    expect(low([good])).toBe(false)
  })

  it("counts each piece's effective rolls so that they add up to the total", () => {
    const character = { key: "FakeHero", constellation: 0 } as Character
    const crit = { key: "critRate_", value: 6.6 }
    const def = { key: "def", value: 21 }
    const artifacts = [
      piece("flower", { substats: [crit, def] }),
      piece("plume", { mainStatKey: "atk", substats: [crit] }),
    ]
    const marks = artifactMarks(character, undefined, artifacts)
    const html = view({ artifacts, marks })
    expect(html.split(`>2.0</span> / ≈3.1`)).toHaveLength(2)
    expect(html.split(`>2.0</span> / ≈2.0`)).toHaveLength(2)
    expect(html).toContain(`${t.rollsShort} 4.0 ${t.rollsOf("≈5.1")}`)
  })
})

describe("SharesCard", () => {
  const card = (
    answer: Parameters<typeof SharesCard>[0]["solo"],
    props: Partial<Parameters<typeof SharesCard>[0]> = {},
  ) =>
    renderToStaticMarkup(
      <SharesCard
        characterKey="FakeHero"
        solo={answer}
        isCustom={false}
        isExpected={false}
        {...props}
      />,
    )

  it("names the parts of the number in their fixed order, with their shares", () => {
    const html = card(solo())
    expect(html).toContain(text.shares.titles.damage)
    expect(html).toContain("1,000")
    expect(html).toContain(t.sharesBy("Fake hit"))
    expect(html.indexOf("40%")).toBeLessThan(html.indexOf("60%"))
    expect(html).toContain(text.shares.alone)
  })

  it("tells the CRIT Rate the build has from others, where the number can crit", () => {
    expect(card(solo({ critRate: 80, extraCrit: 15 }))).toContain(text.shares.aloneWith(15))
    expect(card(solo({ extraCrit: 15 }))).toContain(text.shares.alone)
  })

  it("tells the Energy Recharge where the build asks for some, short or not", () => {
    expect(card(solo())).not.toContain(t.tiles.met)
    expect(card(solo({}, { erFloor: 110 }))).toContain(t.tiles.met)
    expect(card(solo({}, { erFloor: 130 }))).toContain(text.shares.floor("120%", "130%"))
    const own = { limits: { enerRech_: { min: 160 } } }
    expect(card(solo({}, own))).toContain(text.shares.floor("120%", "160%"))
  })

  it("tells a shortage of Energy Recharge also where some of it counts", () => {
    const makeup = { now: [{ key: "enerRech_", amount: 1000 }] }
    const by = (erFloor: number) => card({ ...solo({}, { erFloor }), makeup } as never)
    expect(by(130)).toContain(text.shares.floor("120%", "130%"))
    expect(by(110)).not.toContain(t.tiles.met)
  })

  it("names whose weights the effective rolls go by", () => {
    const answer = solo({ kind: "weights" })
    expect(card(answer)).toContain(t.sharesByWeights)
    expect(card(answer, { isCustom: true })).toContain(t.sharesByOwn)
  })

  it("says when pieces are counted at their highest level", () => {
    expect(card(solo())).not.toContain(text.gear.team.expected)
    expect(card(solo(), { isExpected: true })).toContain(text.gear.team.expected)
  })

  it("says that nothing past 100% CRIT Rate counts", () => {
    expect(card(solo({ critRate: 128.7 }))).toContain(text.gear.stats.overflowIn("129%"))
    expect(card(solo({ critRate: 90 }))).not.toContain("90%")
  })

  it("says what there is in place of an answer", () => {
    expect(card("working")).toContain(t.calculating)
    expect(card("failed")).toContain(text.gear.team.failed)
    expect(card(undefined)).toContain(t.noBuild)
  })
})
