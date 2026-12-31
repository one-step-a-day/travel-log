// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { CURRENT, type GearBuild } from "@/domain/gear"
import type { MemberGear } from "@/domain/gearTeam"
import type { Artifact, SlotKey } from "@/domain/good"
import { offMainSwaps } from "./offMain"

const piece = (slotKey: SlotKey, mainStatKey: string, setKey = "ViridescentVenerer"): Artifact => ({
  setKey,
  slotKey,
  level: 20,
  rarity: 5,
  mainStatKey,
  location: "",
  lock: false,
  substats: [],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
})
const build: GearBuild = {
  id: "mine",
  name: "",
  sets: ["ViridescentVenerer"],
  mains: { sands: [], goblet: [], circlet: ["atk_"] },
}
const flower = piece("flower", "hp")
const sands = piece("sands", "enerRech_")
const wanted = piece("circlet", "atk_")
const other = piece("circlet", "eleMas")
const five = [flower, sands, other]
const picked = (artifacts: Artifact[]) => artifacts.map(artifact => ({ artifact, score: 0 }))
const member = (more: Partial<MemberGear> = {}) =>
  ({
    character: { key: "LanYan" },
    by: "mine",
    pins: [],
    worn: picked([flower, wanted]),
    picks: picked(five),
    ...more,
  }) as unknown as MemberGear

describe("the slots suggested a main stat the build does not ask for", () => {
  it("are told", () => {
    expect(offMainSwaps(member(), [build], five)).toEqual(["circlet"])
  })

  it("are none where the worn pieces stay, though others were picked", () => {
    expect(offMainSwaps(member(), [build], [flower, wanted])).toEqual([])
  })

  it("are none for worn, pinned and tried pieces, and sets kept or free", () => {
    expect(offMainSwaps(member({ worn: picked([flower, other]) }), [build], five)).toEqual([])
    expect(offMainSwaps(member({ pins: ["circlet"] }), [build], five)).toEqual([])
    const tried = piece("circlet", "def_")
    expect(offMainSwaps(member(), [build], [flower, sands, tried])).toEqual([])
    expect(offMainSwaps(member({ by: CURRENT }), [build], five)).toEqual([])
    expect(offMainSwaps(member({ picks: undefined }), [build], five)).toEqual([])
  })
})
