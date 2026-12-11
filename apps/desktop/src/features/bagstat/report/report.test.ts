// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The report the page writes, judged without any picture: what it groups, in
// which order, with which numbers, and what it leaves for the backend to fill.

import { describe, expect, it } from "vitest"
import type { BagStatSection } from "@/domain/bagstat"
import { overview } from "@/domain/gameData"
import type { MaterialTab } from "@/domain/names"
import type { BagStatRow } from "@/features/bagstat/compare"
import { text } from "@/i18n"
import { buildReport } from "./build"
import { activeDays, eventsBlock } from "./events"
import { grouped, heroIndex, signed, span, weekday } from "./format"

const t = text.bagstat.report
const tabs = text.materials.tabs
const regions = text.bagstat.regions
const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s).getTime()

function row(
  key: string,
  tab: MaterialTab,
  section: BagStatSection,
  start: number,
  end: number,
  extra: Partial<BagStatRow> = {},
): BagStatRow {
  return { key, name: key, section, tab, start, end, delta: end - start, ...extra }
}

const rows = [
  row("Mora", "currency", "currency", 1000, 2000),
  row("SweetFlower", "food", "ingredient", 10, 20),
  row("Apple", "food", "ingredient", 5, 3),
  row("Qingxin", "specialty", "specialty", 1, 11, { region: "liyue" }),
  row("Cecilia", "specialty", "specialty", 4, 2, { region: "mondstadt" }),
  row("IronChunk", "material", "ore", 99_990, 99_999),
  row("SlimeCondensate", "material", "monster", 9500, 9600),
  row("SweetMadame", "food", "dish", 1990, 2000),
  row("JadeChamber", "food", "chefDish", 1, 3, { chef: "香菱" }),
  row("Unchanged", "item", "item", 5, 5),
]

const start = { takenAt: at(2026, 12, 9, 11, 44, 59) }
const end = { takenAt: at(2026, 12, 10, 9, 49, 46), uid: 211954943 }
const { html, fileName } = buildReport({ rows, start, end, growth: '<div class="dcol"></div>' })

const titles = () => [...html.matchAll(/<span class="ctitle">([^<]*)<\/span>/g)].map(m => m[1])
const blocks = () =>
  [...html.matchAll(/<section class="csec">([\s\S]*?)<\/section>/g)].map(m => m[1] ?? "")
const cards = () => html.split('<div class="card').slice(1)
const deltas = (block: string) =>
  [...block.matchAll(/<i class="(?:up|down)">([+-]?[\d,]+)<\/i>/g)].map(m =>
    Number((m[1] ?? "0").replaceAll(",", "")),
  )
function cardOf(name: string): string {
  const found = cards().find(card => card.includes(`<div class="cname">${name}</div>`))
  if (!found) throw new Error(`the report has no card for ${name}`)
  return found
}

describe("the report's own formats", () => {
  it("writes thousands and signed changes", () => {
    expect(grouped(1_234_567)).toBe("1,234,567")
    expect(grouped(-1000)).toBe("-1,000")
    expect(signed(883_693)).toBe("+883,693")
    expect(signed(-100)).toBe("-100")
    expect(signed(0)).toBe("0")
  })

  it("writes a span the way the report does", () => {
    expect(span(25 * 60_000)).toBe(t.spanMinutes(25))
    expect(span(end.takenAt - start.takenAt)).toBe(t.spanHours(22, 5))
    expect(span(51 * 3_600_000)).toBe(t.spanDays(2, 3))
  })

  it("takes the page header the finished report took for the same date", () => {
    // The report project's own rotation: (ordinal % 18) + 1. 2026-12-10 is its 17th.
    expect(heroIndex(new Date(2026, 11, 10))).toBe(17)
    const days = Array.from({ length: 20 }, (_, i) => heroIndex(new Date(2026, 11, 10 + i)))
    expect(new Set(days).size).toBe(18)
    expect(days[18]).toBe(days[0])
  })

  it("counts the weekday from Monday, Sunday last", () => {
    expect(weekday(new Date(2026, 11, 10))).toBe(3)
    expect(weekday(new Date(2026, 11, 13))).toBe(6)
  })
})

describe("the report's blocks", () => {
  it("lists only what changed, under the author's tabs in their order", () => {
    expect(titles()).toEqual([tabs.currency, tabs.specialty, tabs.food, tabs.material])
    expect(cards()).toHaveLength(9)
    expect(html).not.toContain("Unchanged")
  })

  it("opens each block on its biggest gain, nations included", () => {
    for (const block of blocks()) {
      // A specialty block is drawn nation by nation, so its own order is the
      // nations'; each of them is checked below.
      if (block.includes('class="csub')) continue
      const before = deltas(block)
      expect(before).toEqual([...before].sort((x, y) => y - x))
    }
    // The specialty block is split by nation, and each nation keeps that order.
    const specialty = blocks().find(block => block.includes('class="csub')) ?? ""
    for (const nation of specialty.split('<h4 class="csub').slice(1)) {
      const before = deltas(nation)
      expect(before).toEqual([...before].sort((x, y) => y - x))
    }
  })

  it("draws no subtotal and no water bar, which a tab has no single limit for", () => {
    expect(html).not.toContain('class="csum"')
    expect(html).not.toContain('class="cbar"')
  })

  it("marks an item by its own limit, and leaves a currency unmarked", () => {
    expect(cardOf("IronChunk")).toContain(`<em class="bdg cap">${t.full}</em>`)
    expect(cardOf("SweetMadame")).toContain(`<em class="bdg cap">${t.full}</em>`)
    expect(cardOf("SlimeCondensate")).toContain(`<em class="bdg warn">${t.warn}</em>`)
    expect(cardOf("SweetFlower")).not.toContain('class="bdg')
    expect(cardOf("Mora")).not.toContain('class="bdg')
  })

  it("hangs a chef's sticker and name on a speciality dish", () => {
    const card = cardOf("JadeChamber")
    expect(card).toContain(`<div class="cchef">香菱</div>`)
    expect(card).toContain("{{CHEFCLASS:Xiangling}}")
    expect(card).toContain("{{CHEF:Xiangling|香菱|")
    // Only the backend knows whether the chef's art is bundled, so the class
    // is its to fill in as well.
    expect(card).not.toContain("chefcard")
  })

  it("leaves every picture to the backend", () => {
    expect(html).toContain("{{PAPER}}")
    expect(html).toContain("{{HERO:17}}")
    expect(html).toContain("{{SECBG:currency}}")
    expect(html).toContain(`{{ART:zhongli|${t.art.zhongli}}}`)
    expect(html).toContain("{{ICON:Mora}}")
    // A tab without a name-card background says so instead of asking for one.
    expect(html).not.toContain("{{SECBG:other}}")
  })

  it("splits the specialty tab by nation, with each nation's sigil", () => {
    const specialty = blocks().find(block => block.includes('class="csub')) ?? ""
    expect(specialty).toContain(`{{SIGIL:mondstadt|${regions.mondstadt}}}`)
    expect(specialty).toContain(`{{SIGIL:liyue|${regions.liyue}}}`)
    expect(specialty).toContain(`<em>${t.kinds(1)}</em>`)
  })

  it("counts every card on the plaques, and keeps currencies off the stars", () => {
    expect(html).toContain(
      `<button class="stat on" data-f="all"><span class="k">${t.all}</span><span class="v"><b>9</b>`,
    )
    expect(html).toContain(
      `<button class="stat up" data-f="up"><span class="k">${t.up}</span><span class="v"><b>7</b>`,
    )
    expect(html).toContain(
      `<button class="stat down" data-f="down"><span class="k">${t.down}</span><span class="v"><b>2</b>`,
    )
    // Two items are full and one is near it.
    expect(html).toContain(`<span class="k">${t.fullOrWarn}</span><span class="v"><b>3</b>`)
    // Mora moved most, and is still no star.
    expect(html).not.toContain(`<div class="sn">Mora</div>`)
    expect(html).toContain(`<div class="sn">SlimeCondensate</div>`)
    expect(html).toContain(`<div class="sn">Apple</div>`)
  })

  it("writes the span, the date and its own name", () => {
    expect(html).toContain("<title>统计 2026-12-10 · 背包材料</title>")
    expect(html).toContain("2026-12-09 11:44:59")
    expect(html).toContain("2026-12-10 09:49:46")
    expect(html).toContain(t.spanHours(22, 5))
    expect(html).toContain("UID 211954943")
    expect(html).toContain("2026-12-10 · 周四")
    expect(html).toContain(t.tabsNote)
    expect(html).not.toContain("原作者")
    expect(fileName).toBe("抓包统计_20261210_大体分类.html")
  })

  it("says when the span is long enough to hide a missing save point", () => {
    const long = buildReport({
      rows,
      start: { takenAt: at(2026, 12, 7, 9, 0, 0) },
      end,
      growth: "",
    })
    expect(long.html).toContain(t.gap)
    expect(html).not.toContain(t.gap)
  })
})

describe("the report's growth block", () => {
  const cityAreas = Object.entries(overview.areas).filter(([, area]) => area.city === 1)
  const explore = (short: number) =>
    Object.fromEntries(cityAreas.map(([id, area]) => [id, Math.max(0, area.total - short)]))
  const before = {
    characters: [
      { key: "Aino", level: 89, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } },
    ],
    weapons: [],
    artifacts: [],
    gi_characters: { Aino: { friendship: 3 } },
    gi_tasks: { abyss: { stars: 30, start: 1593532800, maxStars: 36 } },
    gi_endgame: {
      theater: { season: 1, acts: 2, difficulty: 1, level: 1, maxStars: 12 },
      stygian: { records: [] },
    },
    gi_exploration: { explore: explore(10), reputation: { "1": 8 } },
    gi_achievements: [1, 2, 3],
  }
  const after = {
    characters: [
      { key: "Aino", level: 90, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } },
    ],
    weapons: [{ key: "ATeaspoonOfTranscendence", gi_guid: "w1", level: 1, refinement: 1 }],
    artifacts: [{ gi_guid: "a1", level: 20, setKey: "Adventurer" }],
    gi_characters: { Aino: { friendship: 4 } },
    gi_tasks: { abyss: { stars: 33, start: 1593532800, maxStars: 36 } },
    gi_endgame: {
      theater: { season: 1, acts: 3, difficulty: 1, level: 1, maxStars: 12 },
      stygian: { records: [{ difficulty: 4, fights: [{ done: true }, { done: false }] }] },
    },
    gi_exploration: { explore: explore(0), reputation: { "1": 9 } },
    gi_achievements: [1, 2, 3, 4, 5],
  }

  it("writes one line per kind that changed", () => {
    const block = eventsBlock(before, after, 1635)
    const labels = [...block.matchAll(/<span class="ev-k">([^<]*)<\/span>/g)].map(m => m[1])
    expect(labels).toEqual([
      t.events.character,
      t.events.friendship,
      t.events.weapon,
      t.events.artifact,
      t.events.abyss,
      t.events.theater,
      t.events.stygian,
      t.events.explore,
      t.events.reputation,
      t.events.achievement,
    ])
    expect(block).toContain("Lv.89→90")
    expect(block).toContain("3→4")
    expect(block).toContain(t.events.new)
    expect(block).toContain(t.events.newMaxArtifacts(1, "冒险家×1"))
    expect(block).toContain(t.events.stars("33", "36"))
    expect(block).toContain(t.events.acts("3"))
    expect(block).toContain(t.events.stygianLine("4", 1, 2))
    expect(block).toContain("→100%")
    expect(block).toContain(t.events.reputationLine(regions.mondstadt, "8", "9"))
    expect(block).toContain(t.events.achievements(3, 5))
    expect(block).toContain(t.activeDays(1635))
  })

  it("names the kinds that did not change on one muted line", () => {
    const block = eventsBlock(before, before, null)
    expect(block).toContain(t.events.nothing(t.word))
    expect(block).toContain(t.accountState)
    expect(block.match(/class="ev-r off"/g)).toHaveLength(1)

    const some = eventsBlock(before, { ...before, gi_achievements: [1, 2, 3, 4] }, null)
    expect(some).toContain(`<span class="ev-k">${t.events.achievement}</span>`)
    expect(some).toContain(t.events.idle(`${t.events.character} · ${t.events.friendship}`))
  })

  it("counts the days since the project's baseline", () => {
    expect(activeDays({ date: "2026-12-06", value: 1631 }, at(2026, 12, 10, 23, 0))).toBe(1635)
  })
})
