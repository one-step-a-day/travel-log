// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"
import { lookup } from "@/domain/names"
import type { ShownNotice } from "@/domain/notices"
import { itemIdOf } from "@/domain/wishes"
import { BUNDLED_WISHES, setWishTable } from "@/domain/wishTable"
import { text } from "@/i18n"
import { WishTile } from "./WishTile"

const DAY = 86_400_000
const id = (kind: "characters" | "weapons", key: string) => itemIdOf(kind, key) ?? 0
const CHARACTERS = ["HuTao", "Furina", "Mavuika", "Arlecchino", "RaidenShogun", "Nahida", "Klee"]
const WEAPONS = ["StaffOfHoma", "EngulfingLightning", "SplendorOfTranquilWaters"]

function wish(type: number, up5: number[]): ShownNotice {
  return {
    id: 1,
    wish: true,
    name: "Fake",
    title: "Fake",
    start: 0,
    end: 10 * DAY,
    image: null,
    sections: [],
    label: "Fake",
    detail: "",
    banner: { name: "Fake", version: "1.0", phase: 1, from: 0, to: 10 * DAY, type, up5, up4: [] },
  }
}

const tile = (notice: ShownNotice, wide = false, showLeft = false) =>
  renderToStaticMarkup(<WishTile wish={notice} now={DAY} showLeft={showLeft} wide={wide} />)
const name = (kind: "characters" | "weapons", key: string) => lookup(kind, key).name
const count = (markup: string, part: string) => markup.split(part).length - 1

afterEach(() => setWishTable(BUNDLED_WISHES))

describe("a wish's tile", () => {
  it("names a character wish by its character, over their splash art", () => {
    const markup = tile(wish(301, [id("characters", "HuTao")]))
    expect(markup).toContain(`${name("characters", "HuTao")}</b>`)
    expect(markup).toContain("UI_Gacha_AvatarImg_Hutao")
    expect(markup).toContain("var(--el-pyro)")
  })

  it("names every five-star of a character wish with several, the first one's art", () => {
    const markup = tile(wish(400, [id("characters", "Furina"), id("characters", "HuTao")]))
    const names = ["Furina", "HuTao"].map(key => name("characters", key))
    expect(markup).toContain(`${names.join(text.tasks.detail.separator)}</b>`)
    expect(markup).toContain("UI_Gacha_AvatarImg_Furina")
    expect(markup).not.toContain("UI_Gacha_AvatarImg_Hutao")
  })

  it("names a character wish itself when it has characters newer than the names", () => {
    const items = { ...BUNDLED_WISHES.items, 99000001: "c:FakeHero" }
    setWishTable({ ...BUNDLED_WISHES, items })
    for (const fives of [[99_000_001], [id("characters", "HuTao"), 99_000_001]]) {
      const markup = tile(wish(301, fives))
      expect(markup).toContain("Fake</b>")
      expect(markup).not.toContain("FakeHero</b>")
      // Once in the tile, not in the smaller line below as well.
      expect(count(markup, ">Fake<")).toBe(1)
    }
  })

  it("names a weapon wish itself, its weapons under the name", () => {
    const markup = tile(
      wish(
        302,
        WEAPONS.slice(0, 2).map(key => id("weapons", key)),
      ),
    )
    expect(markup).toContain("Fake</b>")
    expect(markup).toContain(
      WEAPONS.slice(0, 2)
        .map(key => name("weapons", key))
        .join(text.tasks.detail.separator),
    )
    expect(markup).toContain("var(--rarity-5-tint)")
  })

  it("shows as many faces as it has room for, and counts the other five-stars", () => {
    const fives = [
      ...CHARACTERS.map(key => id("characters", key)),
      ...WEAPONS.map(key => id("weapons", key)),
    ]
    const narrow = tile(wish(500, fives))
    expect(count(narrow, "UI_AvatarIcon_")).toBe(4)
    expect(narrow).toContain(text.home.wishes.more(6))
    const wide = tile(wish(500, fives), true)
    expect(count(wide, "UI_AvatarIcon_")).toBe(7)
    expect(wide).toContain(text.home.wishes.more(3))
    const few = tile(wish(500, fives.slice(0, 5)))
    expect(count(few, "UI_AvatarIcon_")).toBe(5)
    expect(few).not.toContain(text.home.wishes.more(0))
  })

  it("is only its name for a wish the bundled data does not know", () => {
    const markup = tile({ ...wish(301, []), banner: undefined })
    expect(markup).toContain("Fake</b>")
    expect(markup).not.toContain("<img")
  })

  it("says how long it has only when the wishes end apart", () => {
    const hutao = wish(301, [id("characters", "HuTao")])
    expect(tile(hutao, false, true)).toContain(text.home.wishes.left(""))
    expect(tile(hutao)).not.toContain(text.home.wishes.left(""))
  })
})
