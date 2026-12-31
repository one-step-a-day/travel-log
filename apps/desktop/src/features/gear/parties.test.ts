// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, describe, expect, it, vi } from "vitest"
import { buildsOf, CURRENT, EMPTY_GEAR } from "@/domain/gear"
import { partiesOf, type ShownParty } from "@/domain/gearParties"
import type { PartyPreset } from "@/domain/gearPartyPresets"
import { ownedOf, seatsOf } from "@/domain/gearPartySeats"
import { lang } from "@/i18n"
import { useGearStore } from "@/stores/gearStore"
import { useGearViewStore } from "@/stores/gearViewStore"
import {
  changeParty,
  DRAFT,
  deleteParty,
  isMadeOf,
  partyName,
  pickInParty,
  presetName,
  savePreset,
} from "./parties"

vi.mock("@/lib/backend", async importOriginal => ({
  ...(await importOriginal<object>()),
  saveGearData: vi.fn(async () => {}),
}))

/** An account with these characters, none with a constellation. */
const own = (keys: readonly string[]) => ownedOf(keys.map(key => ({ key, constellation: 0 })))
const saved = () => useGearStore.getState().data.parties
const shown = () => useGearViewStore.getState().party

const inGame: ShownParty = {
  id: "game:3",
  slot: 3,
  name: "",
  members: ["HuTao", "Yelan"],
  main: "HuTao",
  builds: {},
  current: false,
}

beforeEach(() => {
  // A made-up UID.
  useGearStore.setState({ uid: 100000001, data: EMPTY_GEAR, status: "ready" })
  useGearViewStore.getState().setParty(null)
})

describe("parties", () => {
  it("saves one of the game's when it is changed, by the name it is shown by", () => {
    changeParty(inGame, { main: "Yelan" })
    expect(saved()).toEqual([
      {
        id: expect.any(String),
        name: partyName(inGame),
        members: ["HuTao", "Yelan"],
        main: "Yelan",
        builds: {},
      },
    ])
    expect(shown()).toBe(saved()[0]?.id)
  })

  it("starts a new one with its first member", () => {
    changeParty(DRAFT, { members: ["HuTao"] })
    expect(saved()).toEqual([{ id: expect.any(String), name: "", members: ["HuTao"], builds: {} }])
  })

  it("does not keep a main character the player did not choose", () => {
    changeParty(DRAFT, { members: ["HuTao"] })
    const party = { ...DRAFT, id: saved()[0]?.id ?? "", members: ["HuTao"], main: "HuTao" }
    changeParty(party, { members: ["HuTao", "Yelan"] })
    expect(saved()[0]).not.toHaveProperty("main")
    changeParty(party, { main: "HuTao" })
    changeParty(party, { name: "a" })
    expect(saved()[0]?.main).toBe("HuTao")
  })

  it("changes a saved one in place, and forgets who leaves", () => {
    const party = { ...inGame, id: "p", slot: undefined, builds: { Yelan: CURRENT } }
    const { slot: _, current: __, ...raw } = party
    useGearStore.setState({ data: { ...EMPTY_GEAR, parties: [raw] } })
    changeParty(party, { members: ["Yelan"] })
    expect(saved()).toEqual([{ id: "p", name: "", members: ["Yelan"], builds: { Yelan: CURRENT } }])
    changeParty(party, { members: [] })
    expect(saved()).toHaveLength(1)
    deleteParty(party)
    expect(saved()).toEqual([])
    expect(shown()).toBeNull()
  })

  it("keeps the saved members the snapshot shown does not have", () => {
    const stored = {
      id: "p",
      name: "",
      members: ["Furina", "HuTao", "Yelan"],
      main: "Furina",
      builds: { Furina: CURRENT },
    }
    useGearStore.setState({ data: { ...EMPTY_GEAR, parties: [stored] } })
    const party = { ...inGame, id: "p", slot: undefined }
    changeParty(party, { name: "a" })
    expect(saved()).toEqual([{ ...stored, name: "a", members: ["HuTao", "Yelan", "Furina"] }])
    changeParty(party, { members: ["HuTao", "Yelan", "Nahida", "Xingqiu"] })
    expect(saved()[0]).toMatchObject({
      members: ["HuTao", "Yelan", "Nahida", "Xingqiu"],
      builds: {},
    })
  })

  it("keeps a build only where it is not the usual one", () => {
    const party = { ...inGame, id: "p", slot: undefined }
    useGearStore.setState({ data: { ...EMPTY_GEAR, parties: [party] } })
    pickInParty(EMPTY_GEAR, party, "Yelan", CURRENT)
    expect(saved()[0]?.builds).toEqual({ Yelan: CURRENT })
    const usual = buildsOf(EMPTY_GEAR, "Yelan")[0]?.id ?? ""
    pickInParty(EMPTY_GEAR, { ...party, builds: { Yelan: CURRENT } }, "Yelan", usual)
    expect(saved()[0]?.builds).toEqual({})
  })

  it("shows no party that could not be saved", () => {
    useGearStore.setState({ status: "failed" })
    changeParty(inGame, { main: "Yelan" })
    expect(shown()).toBeNull()
  })
})

describe("a recommended party", () => {
  const usual = buildsOf(EMPTY_GEAR, "HuTao")[0]?.id ?? ""
  const preset: PartyPreset = {
    id: "t",
    name: { [lang]: "Vaporize" },
    slots: [
      { id: "main", picks: [{ character: "HuTao", build: usual }] },
      // A build the player's list for the character does not have.
      { id: "hydro", picks: [{ character: "Xingqiu" }, { character: "Yelan", build: "gone" }] },
      { id: "flex", picks: [{ character: "Zhongli" }] },
    ],
  }
  const seats = (...owned: string[]) => seatsOf(preset, own(owned))
  const use = (...owned: string[]) => savePreset(EMPTY_GEAR, preset, seats(...owned), owned)

  it("is named in the language shown, else by who it is meant to be led by", () => {
    expect(presetName(preset)).toBe("Vaporize")
    expect(presetName({ ...preset, name: {} })).toBe(
      partyName({ ...DRAFT, members: ["HuTao"], main: "HuTao" }),
    )
  })

  it("is saved as the player's own with those seated, each in its slot", () => {
    use("HuTao", "Yelan")
    expect(saved()).toEqual([
      {
        id: expect.any(String),
        name: "Vaporize",
        members: ["HuTao", "Yelan"],
        main: "HuTao",
        builds: { HuTao: usual },
        from: { team: "t", slots: { HuTao: "main", Yelan: "hydro" } },
      },
    ])
    expect(shown()).toBe(saved()[0]?.id)
  })

  it("is not saved for one character, and is led by no one where its first slot is empty", () => {
    use("HuTao")
    expect(saved()).toEqual([])
    const owned = ["Yelan", "Zhongli"]
    savePreset(EMPTY_GEAR, { ...preset, name: {} }, seats(...owned), owned)
    expect(saved()).toEqual([
      {
        id: expect.any(String),
        name: "",
        members: ["Yelan", "Zhongli"],
        builds: {},
        from: { team: "t", slots: { Yelan: "hydro", Zhongli: "flex" } },
      },
    ])
  })

  it("is saved by the key the account has its Traveler by, and loses nothing when changed", () => {
    const build = buildsOf(EMPTY_GEAR, "TravelerDendro")[0]?.id ?? ""
    const [main] = preset.slots
    if (!main || !build) throw new Error("nothing to pick")
    const other = {
      ...preset,
      slots: [main, { id: "flex", picks: [{ character: "TravelerDendro", build }] }],
    }
    const stored = (keys: string[]) => {
      useGearStore.setState({ data: EMPTY_GEAR })
      const seated = seatsOf(other, own(keys))
      savePreset(EMPTY_GEAR, other, seated, keys)
      const [before] = saved()
      const account = {
        characters: keys.map(key => ({
          key,
          level: 90,
          ascension: 6,
          constellation: 0,
          talent: { auto: 1, skill: 1, burst: 1 },
        })),
        weapons: [],
        artifacts: [],
      }
      // As the page shows it, renamed.
      const [party] = partiesOf(account, useGearStore.getState().data).saved
      if (!before || !party) throw new Error("nothing saved")
      expect(isMadeOf(party, other, seated)).toBe(true)
      changeParty(party, { name: "a" })
      expect(saved()).toEqual([{ ...before, name: "a" }])
      return before
    }
    // A Traveler of another element has no such build: none is kept for it.
    expect(stored(["HuTao", "TravelerGeo"])).toMatchObject({
      members: ["HuTao", "TravelerGeo"],
      builds: { HuTao: usual },
      from: { team: "t", slots: { HuTao: "main", TravelerGeo: "flex" } },
    })
    expect(stored(["HuTao", "TravelerDendro"])).toMatchObject({
      members: ["HuTao", "TravelerDendro"],
      builds: { HuTao: usual, TravelerDendro: build },
      from: { team: "t", slots: { HuTao: "main", TravelerDendro: "flex" } },
    })
  })

  it("is the one saved of it only with the same members, each in its slot", () => {
    const picks = (...keys: string[]) => keys.map(character => ({ character }))
    const loose: PartyPreset = {
      id: "t",
      name: {},
      slots: [
        { id: "main", picks: picks("HuTao") },
        { id: "one", picks: picks("Xingqiu", "Yelan") },
        { id: "two", picks: picks("Yelan", "Xingqiu") },
      ],
    }
    const keys = ["HuTao", "Xingqiu", "Yelan"]
    const seated = seatsOf(loose, own(keys))
    savePreset(EMPTY_GEAR, loose, seated, keys)
    const [party] = saved()
    if (!party) throw new Error("nothing saved")
    expect(party.from?.slots).toEqual({ HuTao: "main", Xingqiu: "one", Yelan: "two" })
    expect(isMadeOf(party, loose, seated)).toBe(true)
    // The same members in other slots are asked for other things: that is another party to make.
    const swapped = seatsOf(loose, own(keys), { one: "Yelan" })
    expect(swapped.map(({ pick }) => pick?.character)).toEqual(["HuTao", "Yelan", "Xingqiu"])
    expect(isMadeOf(party, loose, swapped)).toBe(false)
    expect(isMadeOf(party, loose, seatsOf(loose, own(["HuTao", "Xingqiu"])))).toBe(false)
    expect(isMadeOf(party, { ...loose, id: "other" }, seated)).toBe(false)
    // A member moved out of its slot since, or a party that was never a recommended one.
    const { Yelan: _, ...rest } = party.from?.slots ?? {}
    expect(isMadeOf({ ...party, from: { team: "t", slots: rest } }, loose, seated)).toBe(false)
    expect(isMadeOf({ members: party.members }, loose, seated)).toBe(false)
  })

  it("stays the recommended one for the members still in their slots", () => {
    use("HuTao", "Yelan")
    const party = (): ShownParty => {
      const [stored] = saved()
      if (!stored) throw new Error("nothing saved")
      return { ...stored, main: "HuTao", current: false }
    }
    changeParty(party(), { name: "a" })
    expect(saved()[0]?.from?.slots).toEqual({ HuTao: "main", Yelan: "hydro" })
    changeParty(party(), { members: ["HuTao", "Nahida"] })
    expect(saved()[0]?.from).toEqual({ team: "t", slots: { HuTao: "main" } })
    changeParty(party(), { members: ["Nahida", "Xingqiu"] })
    expect(saved()[0]).not.toHaveProperty("from")
  })
})
