// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Under the English UI the page shows English names, but the bag rules and the
// always-Chinese report must still read the game's Chinese tables. This runs
// the real modules with `moongazer:lang` set to English.

import { describe, expect, it, vi } from "vitest"

vi.stubGlobal("localStorage", {
  getItem: (key: string) => (key === "moongazer:lang" ? "en" : null),
  setItem: () => {},
  removeItem: () => {},
})

const { lang } = await import("@/i18n")
const { zh } = await import("@/i18n/zh")
const { bagstatRows } = await import("./compare")
const { buildReport } = await import("./report/build")
const { eventsBlock } = await import("./report/events")
const { ensureReportReference } = await import("./report/reference")
const { buildBook } = await import("./report/xlsx")
const zhNames = (await import("@/generated/zh/names.json")).default

const oilZh = zhNames.materials.FrostingEssentialOil.name
const oilTypeZh =
  zhNames.materials.FrostingEssentialOil.type === undefined
    ? ""
    : zhNames.materialTypes[zhNames.materials.FrostingEssentialOil.type]?.id
const ventiZh = zhNames.characters.Venti.name
const ainoZh = zhNames.characters.Aino.name
const liyueZh = zh.bagstat.regions.liyue

const held = (materials: Record<string, number>) => ({
  materials: new Map(Object.entries(materials)),
})

const startAt = new Date(2026, 11, 9, 11, 44, 59).getTime()
const endAt = new Date(2026, 11, 10, 9, 49, 46).getTime()

const rows = bagstatRows(
  held({
    FrostingEssentialOil: 5,
    Qingxin: 12,
    ClearwaterJade: 3,
    IronChunk: 7,
    ABuoyantBreeze: 2,
    TeaPartyPreludeArtfulLatte: 1,
    Mora: 100,
  }),
  held({ FrostingEssentialOil: 1 }),
)

describe("the bag statistics page and its report under the English UI", () => {
  it("really loaded the English UI", () => {
    expect(lang).toBe("en")
  })

  it("classifies by the Chinese tables while showing English names", () => {
    const byKey = new Map(rows.map(row => [row.key, row]))
    const oil = byKey.get("FrostingEssentialOil")
    expect(oil?.name).toBe("Frosting Essential Oil")
    expect(oil?.zhName).toBe(oilZh)
    expect(oil?.type).toBe("Potion")
    expect(oil?.zhType).toBe(oilTypeZh)
    expect(oil?.section).toBe("item")
    expect(oil?.source).toBe("table")

    expect(byKey.get("Qingxin")?.name).toBe("Qingxin")
    expect(byKey.get("Qingxin")?.section).toBe("specialty")
    expect(byKey.get("Qingxin")?.region).toBe("liyue")
    expect(byKey.get("ClearwaterJade")?.region).toBe("liyue")
    expect(byKey.get("IronChunk")?.section).toBe("ore")
    expect(byKey.get("Mora")?.section).toBe("currency")
    expect(byKey.get("ABuoyantBreeze")?.section).toBe("chefDish")
    expect(byKey.get("ABuoyantBreeze")?.chef).toBe(ventiZh)
    expect(byKey.get("TeaPartyPreludeArtfulLatte")?.section).toBe("chefDish")
  })

  it("writes the report and the workbook in Chinese with Chinese item names", () => {
    const { html } = buildReport({
      rows,
      start: { takenAt: startAt },
      end: { takenAt: endAt, uid: null },
      growth: "",
      font: "system",
      hero: 1,
    })
    expect(html).toContain('<html lang="zh-CN">')
    expect(html).toContain(oilZh)
    expect(html).not.toContain("Frosting Essential Oil")
    expect(html).toContain(`{{ICON:${oilZh}|`)
    expect(html).toContain(`{{CHEF:Venti|${ventiZh}|`)
    expect(html).toContain(`{{SIGIL:liyue|${liyueZh}}}`)
    expect(html).toContain(`<span class="ctitle">${zh.materials.tabs.currency}</span>`)

    const book = buildBook({
      rows,
      start: { id: 1, takenAt: startAt },
      end: { id: 2, takenAt: endAt, uid: null },
    })
    const sheets = Object.values(book.entries).join("")
    expect(sheets).toContain(oilZh)
    expect(sheets).not.toContain("Frosting Essential Oil")
    expect(sheets).toContain(zh.bagstat.report.bookSource)
  })

  it("writes the growth block in Chinese with Chinese names", async () => {
    await ensureReportReference()
    const block = eventsBlock(
      {
        characters: [
          { key: "Aino", level: 80, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } },
        ],
        gi_player: { ar: 59 },
      },
      {
        characters: [
          { key: "Aino", level: 90, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } },
        ],
        gi_player: { ar: 60 },
      },
    )
    expect(block).toContain(ainoZh)
    expect(block).not.toContain("Aino Lv")
    expect(block).not.toContain('<div class="ch-name">Aino')
    expect(block).toContain(zh.bagstat.report.events.adventureRankUp("59", "60"))
    expect(block).toContain(`{{EVI:${zh.bagstat.report.events.character}}}`)
  })
})
