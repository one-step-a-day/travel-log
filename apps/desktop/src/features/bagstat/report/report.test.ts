// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The report the page writes, judged without any picture: what it groups, in
// which order, with which numbers, and what it leaves for the backend to fill.

import { describe, expect, it } from "vitest"
import type { BagStatSection } from "@/domain/bagstat"
import { collection, names, overview } from "@/domain/gameData"
import { CHINA, serverMonthDay } from "@/domain/gameTime"
import type { MaterialTab } from "@/domain/names"
import { STYGIAN_SEASONS } from "@/domain/overviewData"
import { QUESTS } from "@/domain/quests"
import type { BagStatRow } from "@/features/bagstat/compare"
import { text } from "@/i18n"
import { buildReport } from "./build"
import { eventsBlock, hasExplorationPoints, withExplorationFrom } from "./events"
import { day, grouped, signed, span } from "./format"
import { decodeReportData } from "./interactive"
import { REPORT_SCRIPT } from "./script"
import { REPORT_CARD_STYLE, REPORT_STYLE } from "./style"
import { REPORT_THEME_SCRIPT, REPORT_THEME_STYLE } from "./theme"
import { buildBook } from "./xlsx"

const t = text.bagstat.report
const tabs = text.materials.tabs
const regions = text.bagstat.regions
const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s).getTime()

/** The latest season the game's own table holds, and the period that makes it. */
const lastSeason = STYGIAN_SEASONS.at(-1)
if (lastSeason === undefined) throw new Error("the bundled overview has no Stygian season")
const lastPeriod = String(STYGIAN_SEASONS.length)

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
  row("Mora", "currency", "currency", 1000, 2000, { icon: "UI_ItemIcon_202" }),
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
const end = { takenAt: at(2026, 12, 10, 9, 49, 46), uid: 100000001 }
const { html, fileName } = buildReport({
  rows,
  start,
  end,
  growth: '<div class="dcol"></div>',
  font: "system",
  hero: 17,
})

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
})

describe("the report's blocks", () => {
  it("lists only what changed, under the author's tabs in their order", () => {
    expect(titles()).toEqual([tabs.currency, tabs.specialty, tabs.food, tabs.material])
    expect(cards()).toHaveLength(9)
    expect(html).not.toContain("Unchanged")
  })

  it("opens on the currency block, ahead of the other tabs", () => {
    const withDevelop = [...rows, row("HeroWit", "develop", "charDevelop", 1, 2)]
    const doc = buildReport({
      rows: withDevelop,
      start,
      end,
      growth: "",
      font: "system",
      hero: 1,
    }).html
    const order = [...doc.matchAll(/<span class="ctitle">([^<]*)<\/span>/g)].map(m => m[1])
    expect(order[0]).toBe(tabs.currency)
    expect(order).toContain(tabs.develop)
    expect(order.indexOf(tabs.currency)).toBeLessThan(order.indexOf(tabs.develop))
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
    expect(html).not.toContain("{{HERO:")
    expect(html).toContain("{{SECBG:currency}}")
    expect(html).toContain(`{{ART:zhongli|${t.art.zhongli}}}`)
    // The item's name, then the game's own name for its picture.
    expect(html).toContain("{{ICON:Mora|UI_ItemIcon_202}}")
    // A tab without a name-card background says so instead of asking for one.
    expect(html).not.toContain("{{SECBG:other}}")
  })

  it("escapes export text and gives the report a strict CSP with one script nonce", () => {
    const evil = {
      key: 'K" onmouseover="alert(1)',
      name: "{{ICON:x|y}}}}<script>alert(1)</script>'\"",
      icon: "x|y}}",
      section: "item" as const,
      tab: "item" as const,
      start: 0,
      end: 5,
      delta: 5,
      rarity: 1,
    }
    const built = buildReport({
      rows: [...rows, evil],
      start,
      end,
      growth: eventsBlock({}, { gi_achievements: [1] }),
      font: "system",
      hero: 1,
    })
    expect(built.html).toContain("&quot; onmouseover=&quot;alert(1)")
    expect(built.html).not.toContain('onmouseover="alert')
    expect(built.html).not.toContain("<script>alert(1)</script>")
    expect(built.html).toContain("&#123;&#123;ICON:x|y")
    const csp = built.html.match(
      /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/,
    )?.[1]
    expect(csp).toContain("default-src 'none'")
    expect(csp).toContain("connect-src 'none'")
    expect(csp).toContain("img-src data:")
    expect(csp).toContain("media-src data:")
    const nonces = [...built.html.matchAll(/<script nonce="([0-9a-f]{32})">/g)].map(m => m[1])
    expect(nonces).toHaveLength(3)
    expect(new Set(nonces).size).toBe(1)
    expect(csp).toContain(`script-src 'nonce-${nonces[0]}'`)
    expect(built.html).not.toContain("onclick=")
    expect(REPORT_SCRIPT).toContain("ev-more")
    expect(REPORT_SCRIPT).toContain("ev-fold")
  })

  it("lays the animated chapter scene loop over the hero poster, with the Spine notice", () => {
    expect(html).toContain("style=\"background-image:url('{{HEROPOSTER:17}}')\">")
    expect(html).toContain(
      '<video class="hscene" autoplay loop muted playsinline preload="auto" src="{{HEROVID:17}}"></video>',
    )
    expect(html).toContain(".hero .hscene{")
    expect(html).toContain(
      "@media (prefers-reduced-motion:reduce){.hero .hscene{display:none!important}}",
    )
    // Every report carries the Spine Runtimes license with the rendered clips.
    expect(html).toContain("Spine Runtimes License Agreement")
    expect(html).toContain("Copyright (c) 2013-2025, Esoteric Software LLC")
  })

  it("keeps the cover to its title and moves the range, UID and pills to the paper", () => {
    const heroAt = html.indexOf('<div class="hero"')
    const mastheadAt = html.indexOf('<div class="masthead">')
    expect(heroAt).toBeGreaterThan(-1)
    expect(mastheadAt).toBeGreaterThan(heroAt)
    const masthead = html.slice(mastheadAt, html.indexOf('<button type="button" class="hero-fold"'))
    expect(masthead).toContain('<div class="htitle">')
    expect(masthead).toContain("<h1>")
    expect(masthead).not.toContain("hero-meta")
    expect(masthead).not.toContain("hero-pills")
    // The live scene sits under the cover frame; metadata moved onto the paper bar.
    expect(html).toContain('<div class="hframe"></div><div class="masthead">')
    expect(html).toContain('<div class="overview" id="overview">')
    expect(html).toContain('<div class="overview-head"><div class="overview-meta">')
    expect(html).not.toContain("oh-left")
    expect(html).not.toContain("oh-meta")
    const meta = html.slice(
      html.indexOf('<div class="overview-meta">'),
      html.indexOf('<div class="stats">'),
    )
    expect(meta).toContain("2026.12.09 11:44:59 — 2026.12.10 09:49:46")
    expect(meta).toContain("UID 100000001")
    expect(meta).toContain(t.spanHours(22, 5))
    expect(meta).toContain('<span class="om-pill">')
    expect(html).toContain('<div class="stats">')
    expect(html).toContain('<button type="button" class="hero-fold"')
    expect(html).toContain(
      ".masthead{display:flex;align-items:flex-end;justify-content:space-between",
    )
    expect(html).toContain(".masthead .htitle .orn{display:none}")
  })

  it("asks for the fonts the reader chose", () => {
    expect(html).toContain("--f:system-ui,")
    const picked = buildReport({ rows, start, end, growth: "", font: "Microsoft YaHei", hero: 1 })
    expect(picked.html).toContain('--f:"Microsoft YaHei",system-ui,')
    // A single heavy face picked by name (HYWenHei 85W) would otherwise be
    // synthetically bolded on 600/800 text and smear its dense strokes.
    expect(picked.html).toContain("font-synthesis-weight:none")
  })

  it("names the installed font the reader picked, and keeps it a font name", () => {
    const picked = buildReport({ rows, start, end, growth: "", font: "思源黑体", hero: 1 })
    expect(picked.html).toContain('--f:"思源黑体",system-ui,')
    // Nothing that could end the declaration or the style block comes through.
    const odd = buildReport({
      rows,
      start,
      end,
      growth: "",
      font: 'x";}</style><script>',
      hero: 1,
    })
    expect(odd.html).toContain('--f:"x/stylescript",system-ui,')
    expect(odd.html).not.toContain("</style><script>")
    // A name that sanitizes away leaves the device's own fonts.
    const none = buildReport({ rows, start, end, growth: "", font: "  ", hero: 1 })
    expect(none.html).toContain("--f:system-ui,")
  })

  it("splits the specialty tab by nation, with each nation's sigil", () => {
    const specialty = blocks().find(block => block.includes('class="csub')) ?? ""
    expect(specialty).toContain(`{{SIGIL:mondstadt|${regions.mondstadt}}}`)
    expect(specialty).toContain(`{{SIGIL:liyue|${regions.liyue}}}`)
    expect(specialty).toContain(`<em>${t.kinds(1)}</em>`)
  })

  it("counts every card on the plaques, and keeps currencies off the stars", () => {
    expect(html).toContain(
      `<button class="stat on" data-f="all" aria-pressed="true"><span class="k">${t.all}</span><span class="v"><b>9</b>`,
    )
    expect(html).toContain(
      `<button class="stat up" data-f="up" aria-pressed="false"><span class="k">${t.up}</span><span class="v"><b>7</b>`,
    )
    expect(html).toContain(
      `<button class="stat down" data-f="down" aria-pressed="false"><span class="k">${t.down}</span><span class="v"><b>2</b>`,
    )
    // Two items are full and one is near it.
    expect(html).toContain(
      `<button class="stat plain" data-f="full" aria-pressed="false"><span class="k">${t.fullOrWarn}</span><span class="v"><b>3</b>`,
    )
    // Mora moved most, and is still no star.
    expect(html).not.toContain(`<div class="sn">Mora</div>`)
    expect(html).toContain(`<div class="sn">SlimeCondensate</div>`)
    expect(html).toContain(`<div class="sn">Apple</div>`)
  })

  it("writes the span, the date and its own name", () => {
    expect(html).toContain("<title>旅行日志 2026-12-10</title>")
    expect(html).toContain("2026.12.09 11:44:59")
    expect(html).toContain("2026.12.10 09:49:46")
    expect(html).toContain(t.spanHours(22, 5))
    expect(html).toContain("UID 100000001")
    expect(html).toContain(t.capNote)
    // The old footer title and grouping line are gone; the cap rule takes their place.
    expect(html).not.toContain("原 神 · 背 包 材 料 统 计")
    expect(html).not.toContain("按 7 个大类分组")
    expect(t.capNote).toContain("9500")
    expect(t.capNote).toContain("矿物")
    // The span is chosen by hand, so the dashboard does not call it today.
    expect(html).toContain(`<div class="dh"><b class="ev-h">{{BAG}}${t.starTitle}</b>`)
    expect(html).not.toContain("今日之星")
    expect(html).not.toContain("原作者")
    // The source/colour line above the page is gone; the span line stays.
    expect(html).not.toContain('<p class="fmeta">')
    expect(html).not.toContain("数据由游戏网络流量读取")
    expect(html).toContain('<p class="fhint">')
    // The note beside the top-changes heading explains the span tiers on hover or focus.
    expect(html).toContain('<button type="button" class="dh-note"')
    expect(html).toContain(`data-tip="${t.topNote}"`)
    expect(t.topNote).toContain("TOP5")
    expect(fileName).toBe("旅行日志_20261209-114459_20261210-094946_100000001.html")
  })

  it("names the files for the account's UID, and leaves it out when there is none", () => {
    const anonymous = buildReport({
      rows,
      start,
      end: { takenAt: end.takenAt, uid: null },
      growth: "",
      font: "system",
      hero: 1,
    })
    expect(anonymous.fileName).toBe("旅行日志_20261209-114459_20261210-094946.html")
    expect(anonymous.tag).toBe("20261209-114459_20261210-094946")
    expect(t.sectionsDir("x_100000001")).toBe("分类段_x_100000001")
    expect(t.previewName("x_100000001")).toBe("旅行日志_x_100000001_预览")
  })

  it("says when the span is long enough to hide a missing save point", () => {
    const long = buildReport({
      rows,
      start: { takenAt: at(2026, 12, 7, 9, 0, 0) },
      end,
      growth: "",
      font: "system",
      hero: 1,
    })
    expect(long.html).toContain(t.gap)
    expect(html).not.toContain(t.gap)
  })

  it("lists the top five gains and losses once the span reaches seven days", () => {
    // A day and a night: one star per side, no list.
    expect(html).toContain('<div class="stars">')
    // A direction with no movement is a quiet dash, never a red warning zero.
    const onlyUp = buildReport({
      rows: rows.filter(row => row.delta >= 0),
      start,
      end,
      growth: "",
      font: "system",
      hero: 1,
    }).html
    expect(onlyUp).toContain('class="star dn empty"')
    expect(onlyUp).not.toContain('<div class="sv">0</div>')
    expect(html).not.toContain('class="tops"')
    const report = (days: number) =>
      buildReport({
        rows,
        start: { takenAt: end.takenAt - days * 24 * 3_600_000 },
        end,
        growth: '<div class="dcol"></div>',
        font: "system",
        hero: 1,
      }).html
    // One minute short of seven days is still the short layout.
    expect(report(7 - 1 / 1440)).toContain('<div class="stars">')
    const week = report(7)
    expect(week).toContain('<div class="tops">')
    expect(week).not.toContain('<div class="stars">')
    const list = (kind: "up" | "dn") => {
      const found = week.match(
        new RegExp(`<div class="top ${kind}">[\\s\\S]*?<ol>([\\s\\S]*?)</ol>`),
      )
      return [
        ...(found?.[1] ?? "").matchAll(
          /<span class="tn">([^<]*)<\/span><span class="tv">([^<]*)<\/span>/g,
        ),
      ].map(m => [m[1], m[2]])
    }
    // Mora gained the most of all, but a currency never takes a star.
    expect(list("up")).toEqual([
      ["SlimeCondensate", "+100"],
      ["Qingxin", "+10"],
      ["SweetFlower", "+10"],
      ["SweetMadame", "+10"],
      ["IronChunk", "+9"],
    ])
    expect(list("dn")).toEqual([
      ["Apple", "-2"],
      ["Cecilia", "-2"],
    ])
    expect(week).toContain(`{{ICON:SlimeCondensate|}}`)
    expect(week.match(/<em>TOP5<\/em>/g)).toHaveLength(2)
    expect(week).toContain(`<span class="sk">${t.mostGained}</span>`)
    expect(week).toContain(`<span class="sk">${t.mostSpent}</span>`)
  })

  it("grows the top lists to ten items at fourteen days and fifteen at thirty", () => {
    // Enough movers on both sides to fill the longest list.
    const many = [
      ...rows,
      ...Array.from({ length: 20 }, (_, i) => row(`Gain${i}`, "item", "item", 0, 100 + i)),
      ...Array.from({ length: 20 }, (_, i) => row(`Loss${i}`, "item", "item", 100 + i, 0)),
    ]
    const lists = (days: number) => {
      const doc = buildReport({
        rows: many,
        start: { takenAt: end.takenAt - days * 24 * 3_600_000 },
        end,
        growth: "",
        font: "system",
        hero: 1,
      }).html
      const count = (kind: "up" | "dn") => {
        const found = doc.match(
          new RegExp(`<div class="top ${kind}">[\\s\\S]*?<ol>([\\s\\S]*?)</ol>`),
        )
        return [...(found?.[1] ?? "").matchAll(/<li>/g)].length
      }
      const label = (top: string) => (doc.match(new RegExp(`<em>${top}</em>`, "g")) ?? []).length
      return {
        up: count("up"),
        dn: count("dn"),
        top5: label("TOP5"),
        top10: label("TOP10"),
        top15: label("TOP15"),
      }
    }
    expect(lists(7)).toEqual({ up: 5, dn: 5, top5: 2, top10: 0, top15: 0 })
    expect(lists(14 - 1 / 1440)).toEqual({ up: 5, dn: 5, top5: 2, top10: 0, top15: 0 })
    expect(lists(14)).toEqual({ up: 10, dn: 10, top5: 0, top10: 2, top15: 0 })
    expect(lists(30 - 1 / 1440)).toEqual({ up: 10, dn: 10, top5: 0, top10: 2, top15: 0 })
    expect(lists(30)).toEqual({ up: 15, dn: 15, top5: 0, top10: 0, top15: 2 })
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
    artifacts: [
      {
        gi_guid: "a1",
        level: 20,
        setKey: "Adventurer",
        rarity: 5,
        slotKey: "flower",
        mainStatKey: "hp",
        substats: [
          { key: "critRate_", value: 9.3 },
          { key: "atk_", value: 10.5 },
        ],
      },
    ],
    gi_characters: { Aino: { friendship: 4 } },
    gi_tasks: { abyss: { stars: 33, start: 1593532800, maxStars: 36 } },
    gi_endgame: {
      theater: { season: 1, acts: 3, difficulty: 1, level: 1, maxStars: 12 },
      stygian: {
        records: [
          {
            season: lastSeason.season,
            difficulty: 5,
            at: 1_794_538_352,
            fights: [
              { done: true, time: 114 },
              { done: true, time: 43 },
              { done: true, time: 119 },
            ],
          },
        ],
      },
    },
    gi_exploration: { explore: explore(0), reputation: { "1": 9 } },
    gi_achievements: [1, 2, 3, 4, 5],
  }

  it("writes one line per kind that changed", () => {
    const block = eventsBlock(before, after)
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
    expect(block).toContain(
      [
        t.events.period(lastPeriod),
        t.events.stygianDifficulty("5"),
        t.events.stygianSeconds(276),
        t.events.stygianFirst,
      ].join(" · "),
    )
    expect(block).toContain("→100%")
    expect(block).toContain(
      `{{EVSIG:mondstadt|${regions.mondstadt}}}` +
        t.events.reputationLine(regions.mondstadt, "8", "9"),
    )
    expect(block).toContain(t.events.achievements(3, 5))
  })

  it("fills missing exploration points from a complete snapshot", () => {
    const partial = {
      ...after,
      gi_exploration: { ...after.gi_exploration, explore: undefined },
    }
    expect(hasExplorationPoints(partial)).toBe(false)
    const fixed = withExplorationFrom(partial, after)
    expect(hasExplorationPoints(fixed)).toBe(true)
    expect(eventsBlock(before, fixed)).toContain("→100%")
  })

  it("shows the Adventure Rank beside the heading, and the change once it moved", () => {
    const block = (startAr?: number, endAr?: number) =>
      eventsBlock(
        { ...before, gi_player: startAr === undefined ? {} : { ar: startAr } },
        { ...after, gi_player: endAr === undefined ? {} : { ar: endAr } },
      )
    expect(block(60, 60)).toContain(
      `<span class="ev-ar">{{ARICON}}${t.events.adventureRank("60")}</span>`,
    )
    expect(block(59, 60)).toContain(
      `<span class="ev-ar chg">{{ARICON}}${t.events.adventureRankUp("59", "60")}</span>`,
    )
    // A snapshot without the rank falls back to what the end snapshot says.
    expect(block(undefined, 60)).toContain(
      `<span class="ev-ar">{{ARICON}}${t.events.adventureRank("60")}</span>`,
    )
    expect(block(60, undefined)).not.toContain("ev-ar")
  })

  it("puts each city's own emblem ahead of its reputation line, and none where none is known", () => {
    const withRep = (reputation: Record<string, number>) => ({
      ...after,
      gi_exploration: { ...after.gi_exploration, reputation },
    })
    const block = eventsBlock(
      withRep({ "1": 8, "4": 9, "9": 1 }),
      withRep({ "1": 9, "4": 10, "9": 2 }),
    )
    const row =
      block.match(
        /<span class="ev-k">声望<\/span><span class="ev-v ev-tags">(.*?)<\/span><\/div>/,
      )?.[1] ?? ""
    expect(row).toBe(
      [
        `{{EVSIG:mondstadt|${regions.mondstadt}}}${t.events.reputationLine(regions.mondstadt, "8", "9")}`,
        `{{EVSIG:sumeru|${regions.sumeru}}}${t.events.reputationLine(regions.sumeru, "9", "10")}`,
        t.events.reputationLine("9", "1", "2"),
      ]
        .map(line => `<span class="ev-t">${line}</span>`)
        .join(""),
    )
  })

  it("shows Welkin Moon days and the Battle Pass season, tier and level change", () => {
    const pass = (scheduleId: number, level: number, unlockStatus: number, extraPaid: boolean) => ({
      scheduleId,
      level,
      point: 0,
      beginTime: 1,
      endTime: 2,
      unlockStatus,
      extraPaid,
    })
    const withEnds = (
      startDays: number,
      endDays: number,
      startPass?: ReturnType<typeof pass>,
      endPass?: ReturnType<typeof pass>,
    ) => ({
      start: { ...before, gi_tasks: { welkin: { days: startDays } }, mg_battle_pass: startPass },
      end: { ...after, gi_tasks: { welkin: { days: endDays } }, mg_battle_pass: endPass },
    })
    // Same season, free to paid, level up.
    const same = withEnds(74, 60, pass(7200, 12, 1, false), pass(7200, 30, 2, false))
    const block = eventsBlock(same.start, same.end)
    expect(block).toContain(
      `<span class="ev-meta ev-wk chg">{{WKICON}}${t.events.welkinClaims("14")}</span>`,
    )
    expect(block).toContain(`{{BPICON:free|${t.events.battlePassTiers.free}}}`)
    expect(block).toContain(`{{BPICON:paid|${t.events.battlePassTiers.paid}}}`)
    expect(block).toContain(t.events.battlePassLevel("12", "30"))
    expect(block).toContain("灵圣纪行")

    // Same level and tier: just the current value and the extra tier icon.
    const still = withEnds(10, 10, pass(7100, 50, 2, true), pass(7100, 50, 2, true))
    const flat = eventsBlock(still.start, still.end)
    expect(flat).toContain(
      `<span class="ev-meta ev-wk">{{WKICON}}${t.events.welkinClaims("0")}</span>`,
    )
    expect(flat).toContain(`{{BPICON:extra|${t.events.battlePassTiers.extra}}}`)
    expect(flat).toContain(t.events.battlePassLevelNow("50"))

    // Renewed during the span: the 30 days bought are added back to the claims.
    const renewed = withEnds(5, 25, pass(7200, 10, 1, false), pass(7200, 12, 1, false))
    expect(eventsBlock(renewed.start, renewed.end)).toContain(
      `<span class="ev-meta ev-wk chg">{{WKICON}}${t.events.welkinClaims("10")}</span>`,
    )
    expect(eventsBlock(renewed.start, renewed.end)).not.toContain("剩余")

    // Different seasons are kept as two sides, never compared as one level.
    const crossed = withEnds(5, 2, pass(7100, 40, 2, false), pass(7200, 8, 1, false))
    const two = eventsBlock(crossed.start, crossed.end)
    expect(two).toContain("溯月纪行 Lv.40")
    expect(two).toContain("灵圣纪行 Lv.8")
    expect(two).toContain("→")

    // Old snapshots without the field say so.
    const old = eventsBlock(before, after)
    expect(old).toContain(`<span class="ev-meta ev-bp off">${t.events.battlePassMissing}</span>`)
    expect(old).toContain(`<span class="ev-meta ev-wk off">${t.events.welkinMissing}</span>`)

    // Finishing 真实之月 and owning Columbina swaps the Welkin Moon emblem.
    const welkinBoth = eventsBlock(
      { ...before, gi_tasks: { welkin: { days: 74 } } },
      {
        ...after,
        gi_tasks: { welkin: { days: 60 } },
        gi_characters: { Columbina: {} },
        gi_collections: { quests: { finished: [6015, 6016, 6017] } },
      },
    )
    expect(welkinBoth).toContain(
      `<span class="ev-meta ev-wk chg">{{WKICON:columbina}}${t.events.welkinClaims("14")}</span>`,
    )
    // Owning Columbina without 真实之月 finished, or finishing it without owning her, keeps the old emblem.
    const questOnly = eventsBlock(
      { ...before, gi_tasks: { welkin: { days: 74 } } },
      {
        ...after,
        gi_tasks: { welkin: { days: 60 } },
        gi_characters: { Aino: { friendship: 4 } },
        gi_collections: { quests: { finished: [6015, 6016, 6017] } },
      },
    )
    expect(questOnly).toContain("{{WKICON}}")
    expect(questOnly).not.toContain("{{WKICON:columbina}}")
    const columbinaOnly = eventsBlock(
      { ...before, gi_tasks: { welkin: { days: 74 } } },
      {
        ...after,
        gi_tasks: { welkin: { days: 60 } },
        gi_characters: { Columbina: {} },
        gi_collections: { quests: { finished: [6015, 6016] } },
      },
    )
    expect(columbinaOnly).toContain("{{WKICON}}")
    expect(columbinaOnly).not.toContain("{{WKICON:columbina}}")
  })

  it("ignores a reputation or offering reading that fell, which the game never does", () => {
    const withRep = (reputation: Record<string, number>) => ({
      ...after,
      gi_exploration: { ...after.gi_exploration, reputation },
    })
    // Capture can misread another message as city reputation; a level that
    // dropped is such a slip, while a real rise beside it still shows.
    const block = eventsBlock(withRep({ "1": 8, "4": 9 }), withRep({ "1": 1, "4": 10 }))
    expect(block).toContain(t.events.reputationLine(regions.sumeru, "9", "10"))
    expect(block).not.toContain(t.events.reputationLine(regions.mondstadt, "8", "1"))
    const withOfferings = (levels: Record<string, number>) => ({
      ...after,
      gi_exploration: { ...after.gi_exploration, offerings: levels },
    })
    const offers = eventsBlock(withOfferings({ "8": 10 }), withOfferings({ "8": 2 }), {})
    expect(offers).not.toContain(`<span class="ev-k">${t.events.explore}</span>`)
    expect(offers).not.toContain(overview.offerings["8"])
  })

  it("tags a row's changes only when there are several, and keeps a lone one plain", () => {
    const first = cityAreas[0]
    const other = Object.entries(overview.areas).find(([, area]) => area.city === 8)
    if (!first || !other) throw new Error("the bundled overview is short of areas")
    const was = {
      ...before,
      gi_exploration: {
        ...before.gi_exploration,
        explore: { ...explore(10), [other[0]]: Math.max(0, other[1].total - 10) },
      },
    }
    const now = {
      ...after,
      gi_exploration: {
        ...after.gi_exploration,
        explore: { ...explore(0), [other[0]]: other[1].total },
      },
    }
    const block = eventsBlock(was, now, { [first[0]]: "坠星山谷", [other[0]]: "新基捷城" })
    // Two nations' areas: one capsule each, two tags in the row.
    const row =
      block.match(
        new RegExp(
          `<span class="ev-k">${t.events.explore}</span><span class="ev-v ev-tags">(.*?)</span></div>`,
        ),
      )?.[1] ?? ""
    expect(row.match(/<span class="ev-og">/g)).toHaveLength(2)
    const tags = [...row.matchAll(/<span class="ev-t">([^<]*)<\/span>/g)].map(m => m[1] ?? "")
    expect(tags).toHaveLength(2)
    expect(tags.every(tag => tag.endsWith("→100%"))).toBe(true)
    expect(row).toContain(`{{EVSIG:mondstadt|${regions.mondstadt}}}`)
    expect(row).toContain(`{{EVSIG:snezhnaya|${regions.snezhnaya}}}`)
    // A row with one change stays plain text: no tag around it and no tag row.
    expect(block).toContain(
      `<span class="ev-k">${t.events.achievement}</span><span class="ev-v">${t.events.achievements(3, 5)}<button`,
    )
    expect(block).not.toContain('<span class="ev-t">3→5')
  })

  it("folds a row's tags past the sixth behind one button", () => {
    const keys = Object.keys(names.characters).slice(0, 7)
    if (keys.length < 7) throw new Error("the bundled table has too few characters")
    const fresh = (count: number) => ({
      ...after,
      characters: keys.slice(0, count).map(key => ({
        key,
        level: 40,
        constellation: 0,
        talent: { auto: 1, skill: 1, burst: 1 },
      })),
    })
    const rowOf = (block: string) =>
      block.match(
        new RegExp(
          `<span class="ev-k">${t.events.character}</span><span class="ev-v ev-tags( ev-cut)?">(.*?)</span></div>`,
        ),
      ) ?? []
    const cut = rowOf(eventsBlock({ ...before, characters: [] }, fresh(7)))
    expect(cut[1]).toBe(" ev-cut")
    const row = cut[2] ?? ""
    // Seven changes: the first six show, the seventh waits behind the button.
    const hidden = [...row.matchAll(/<span class="ev-t( ev-x)?">/g)].map(m => m[1] !== undefined)
    expect(hidden).toHaveLength(7)
    expect(hidden.filter(x => !x)).toHaveLength(6)
    expect(hidden[6]).toBe(true)
    expect(row).toContain(
      `<button class="ev-fold" type="button" aria-expanded="false" data-more="${t.events.foldMore(1)}" data-less="${t.events.foldLess}"`,
    )
    expect(row).toContain(`>${t.events.foldMore(1)}</button>`)
    // Six changes are all shown, with no fold button and nothing cut.
    const whole = eventsBlock({ ...before, characters: [] }, fresh(6))
    expect(rowOf(whole)[1]).toBeUndefined()
    expect(whole).not.toContain('class="ev-fold"')
    expect(whole).not.toContain("ev-cut")
  })

  it("shows every tag and detail panel from the start when asked expanded", () => {
    const keys = Object.keys(names.characters).slice(0, 7)
    if (keys.length < 7) throw new Error("the bundled table has too few characters")
    const fresh = (count: number) => ({
      ...after,
      characters: keys.slice(0, count).map(key => ({
        key,
        level: 40,
        constellation: 0,
        talent: { auto: 1, skill: 1, burst: 1 },
      })),
    })
    const block = eventsBlock({ ...before, characters: [] }, fresh(7), undefined, true)
    // No fold cut, no fold button, and no hidden detail panel.
    expect(block).not.toContain("ev-cut")
    expect(block).not.toContain('class="ev-fold"')
    const row =
      block.match(
        new RegExp(
          `<span class="ev-k">${t.events.character}</span><span class="ev-v ev-tags">(.*?)</span></div>`,
        ),
      )?.[1] ?? ""
    expect(row.match(/<span class="ev-t">/g)).toHaveLength(7)
    expect(block).not.toContain("ev-x")
    expect(block).not.toContain('class="ev-d" hidden')
    expect(block).toContain('<div class="ev-d"><div class="ev-d-h">')
    expect(block).toContain(`aria-expanded="true" data-more="${t.events.detailMore}"`)
    expect(block).toContain(`>${t.events.detailClose}</button>`)
    expect(block).not.toContain(`>${t.events.detailMore}</button>`)
  })

  it("names the kinds that did not change on one muted line", () => {
    const block = eventsBlock(before, before)
    expect(block).toContain(t.events.nothing)
    expect(block).not.toContain("今日")
    expect(block.match(/class="ev-r off"/g)).toHaveLength(1)

    const some = eventsBlock(before, { ...before, gi_achievements: [1, 2, 3, 4] })
    expect(some).toContain(`<span class="ev-k">${t.events.achievement}</span>`)
    expect(some).toContain(t.events.idle(`${t.events.character} · ${t.events.friendship}`))
  })

  it("leaves each kind's icon to the backend, and a kind that did not move without one", () => {
    expect(eventsBlock(before, after)).toContain(`{{EVI:${t.events.character}}}`)
    expect(eventsBlock(before, before)).not.toContain("{{EVI:")
    // The growth heading's emblem is the adventure handbook icon.
    expect(eventsBlock(before, after)).toContain(
      `<div class="dh"><b class="ev-h">{{ADV}}${t.growth}</b>`,
    )
  })

  it("reports the hardest Stygian season cleared, and that one alone", () => {
    const records = [
      { season: lastSeason.season - 2, difficulty: 5, at: 100, fights: [{ time: 10 }] },
      { season: lastSeason.season, difficulty: 5, at: 200, fights: [{ time: 114 }, { time: 43 }] },
      { season: lastSeason.season - 1, difficulty: 4, at: 300, fights: [{ time: 50 }] },
    ]
    const after = { ...before, gi_endgame: { ...before.gi_endgame, stygian: { records } } }
    const block = eventsBlock(before, after)
    expect(block).toContain(t.events.stygianSeconds(157))
    expect(block).not.toContain(t.events.stygianSeconds(10))
    expect(block).not.toContain(t.events.stygianSeconds(50))
  })

  it("shows Stygian records when the start predates their capture, leaving older ones out", () => {
    const season = lastSeason.season
    const start = {
      ...before,
      timestamp: 1_794_000_000_000,
      gi_endgame: { theater: before.gi_endgame.theater },
    }
    const end = {
      ...after,
      gi_endgame: {
        ...after.gi_endgame,
        stygian: {
          records: [
            {
              season,
              difficulty: 5,
              at: 1_793_000_000,
              coop: false,
              fights: [{ done: true, time: 20 }],
            },
            ...after.gi_endgame.stygian.records,
          ],
        },
      },
    }
    const block = eventsBlock(start, end)
    expect(block).toContain(`<span class="ev-k">${t.events.stygian}</span>`)
    expect(block).toContain(
      [
        t.events.period(lastPeriod),
        t.events.stygianDifficulty("5"),
        t.events.stygianSeconds(276),
        t.events.stygianFirst,
      ].join(" · "),
    )
    expect(block).not.toContain(t.events.stygianSeconds(20))
    // A partial snapshot without the export time still cannot place the records.
    const undated = eventsBlock({ ...start, timestamp: undefined }, end)
    expect(undated).not.toContain(`<span class="ev-k">${t.events.stygian}</span>`)
  })

  it("reports a Stygian record improved without a longer list", () => {
    const season = lastSeason.season
    const start = {
      ...before,
      gi_endgame: {
        ...before.gi_endgame,
        stygian: {
          records: [
            {
              season,
              difficulty: 4,
              at: 100,
              coop: false,
              fights: [{ done: true, time: 200 }],
            },
          ],
        },
      },
    }
    const end = {
      ...after,
      gi_endgame: {
        ...after.gi_endgame,
        stygian: {
          records: [
            {
              season,
              difficulty: 5,
              at: 200,
              coop: false,
              fights: [
                { done: true, time: 90 },
                { done: true, time: 40 },
              ],
            },
          ],
        },
      },
    }
    const block = eventsBlock(start, end)
    expect(block).toContain(
      [
        t.events.period(lastPeriod),
        t.events.stygianDifficulty("5"),
        t.events.stygianSeconds(130),
      ].join(" · "),
    )
    expect(block).not.toContain(t.events.stygianSeconds(200))
    expect(block).not.toContain(t.events.stygianFirst)
  })

  const challengeTags = (block: string, label: string) => {
    const row = block.match(new RegExp(`<span class="ev-k">${label}</span>(.*?)</div>`))?.[1] ?? ""
    return [...row.matchAll(/<span class="ev-t">([^<]*)<\/span>/g)].map(match => match[1] ?? "")
  }
  const abyssStarts = overview.abyss as Record<string, number>
  const theaterEnds = overview.theater as Record<string, number>

  it("lists every Abyss period in the span with its best stars", () => {
    const seasons = Object.keys(overview.abyss)
      .map(Number)
      .sort((a, b) => a - b)
    const a = seasons.at(-3)
    const b = seasons.at(-2)
    const c = seasons.at(-1)
    const aStart = a === undefined ? undefined : abyssStarts[String(a)]
    const bStart = b === undefined ? undefined : abyssStarts[String(b)]
    const cStart = c === undefined ? undefined : abyssStarts[String(c)]
    if (
      a === undefined ||
      b === undefined ||
      c === undefined ||
      aStart === undefined ||
      bStart === undefined ||
      cStart === undefined
    ) {
      throw new Error("the bundled overview has no recent Abyss periods")
    }
    const start = {
      timestamp: aStart * 1000 + 3_600_000,
      gi_tasks: { abyss: { start: aStart, end: bStart - 1, stars: 30, maxStars: 36 } },
    }
    const end = {
      timestamp: bStart * 1000 + 3_600_000,
      gi_tasks: { abyss: { start: bStart, end: cStart - 1, stars: 33, maxStars: 36 } },
      gi_endgame: {
        abyss: {
          periods: [
            { season: a, stars: 36, floor: 12, chamber: 3, picked: [] },
            { season: b, stars: 33, floor: 12, chamber: 2, picked: [] },
            { season: c, stars: 36, floor: 12, chamber: 3, picked: [] },
          ],
        },
      },
    }
    expect(challengeTags(eventsBlock(start, end), t.events.abyss)).toEqual([
      `${t.events.period(String(a))} · ${t.events.stars("36", "36")}`,
      `${t.events.period(String(b))} · ${t.events.stars("33", "36")}`,
    ])
  })

  it("lists every Theater season in the span with its best run", () => {
    const seasons = Object.keys(overview.theater)
      .map(Number)
      .sort((a, b) => a - b)
    const a = seasons.at(-2)
    const b = seasons.at(-1)
    const aOpened = a === undefined ? undefined : theaterEnds[String(a - 1)]
    const bOpened = b === undefined ? undefined : theaterEnds[String(b - 1)]
    if (a === undefined || b === undefined || aOpened === undefined || bOpened === undefined) {
      throw new Error("the bundled overview has no recent Theater seasons")
    }
    const start = {
      timestamp: aOpened * 1000 + 3_600_000,
      gi_endgame: { theater: { season: a, acts: 0 } },
    }
    const end = {
      timestamp: bOpened * 1000 + 3_600_000,
      gi_endgame: { theater: { season: b, acts: 10, level: 5, stars: 12, maxStars: 12 } },
      mg_theater: {
        seasons: [
          { season: a - 1, acts: 10, level: 5, stars: 12, maxStars: 12 },
          { season: a, acts: 10, level: 5, stars: 11, maxStars: 12 },
        ],
      },
    }
    expect(challengeTags(eventsBlock(start, end), t.events.theater)).toEqual([
      [
        t.events.periodOpen(String(a), serverMonthDay(aOpened * 1000, CHINA)),
        t.events.acts("10"),
        t.events.theaterStars("11", "12"),
      ].join(" · "),
      [
        t.events.periodOpen(String(b), serverMonthDay(bOpened * 1000, CHINA)),
        t.events.acts("10"),
        t.events.theaterStars("12", "12"),
      ].join(" · "),
    ])
  })

  it("lists every Stygian season in the span with its best record", () => {
    const seasons = STYGIAN_SEASONS.slice(-2)
    const older = STYGIAN_SEASONS.at(-3)
    const [a, b] = seasons
    if (a === undefined || b === undefined || older === undefined) {
      throw new Error("the bundled overview has too few Stygian seasons")
    }
    const fights = (done: boolean, seconds: number[]) => seconds.map(time => ({ done, time }))
    const start = { timestamp: a.begin + 3_600_000 }
    const end = {
      timestamp: b.begin + 3_600_000,
      gi_endgame: {
        stygian: {
          records: [
            { season: older.season, difficulty: 5, at: 1, fights: fights(true, [10, 10, 10]) },
            { season: a.season, difficulty: 4, at: 2, fights: fights(true, [100, 100, 100]) },
            { season: a.season, difficulty: 5, at: 3, fights: fights(true, [60, 60, 60]) },
            {
              season: a.season,
              difficulty: 4,
              at: 4,
              coop: true,
              fights: fights(true, [20, 20, 20]),
            },
            {
              season: b.season,
              difficulty: 5,
              at: 5,
              fights: [
                { done: true, time: 50 },
                { done: false, time: 0 },
                { done: true, time: 50 },
              ],
            },
            { season: b.season, difficulty: 4, at: 6, fights: fights(true, [40, 40, 40]) },
          ],
        },
      },
    }
    expect(challengeTags(eventsBlock(start, end), t.events.stygian)).toEqual([
      [
        t.events.period(String(STYGIAN_SEASONS.length - 1)),
        t.events.stygianDifficulty("5"),
        t.events.stygianSeconds(180),
      ].join(" · "),
      [
        t.events.period(String(STYGIAN_SEASONS.length)),
        t.events.stygianDifficulty("4"),
        t.events.stygianSeconds(120),
      ].join(" · "),
    ])
  })

  it("shows every challenge period without folding", () => {
    const seasons = Object.keys(overview.abyss)
      .map(Number)
      .sort((a, b) => a - b)
      .slice(-8)
    const [first] = seasons
    const last = seasons.at(-1)
    const firstStart = first === undefined ? undefined : abyssStarts[String(first)]
    const lastStart = last === undefined ? undefined : abyssStarts[String(last)]
    if (seasons.length < 8 || firstStart === undefined || lastStart === undefined) {
      throw new Error("the bundled overview has too few Abyss periods")
    }
    const block = eventsBlock(
      { timestamp: firstStart * 1000 + 1000 },
      {
        timestamp: lastStart * 1000 + 1000,
        gi_endgame: {
          abyss: {
            periods: seasons.map(season => ({
              season,
              stars: 36,
              floor: 12,
              chamber: 3,
              picked: [],
            })),
          },
        },
      },
    )
    const lines = challengeTags(block, t.events.abyss)
    expect(lines).toHaveLength(8)
    for (const season of seasons) {
      expect(lines.some(line => line.startsWith(t.events.period(String(season))))).toBe(true)
    }
    expect(block).not.toContain("ev-fold")
    expect(block).not.toContain("ev-x")
  })

  it("reports exploration by area once the game's own names are at hand", () => {
    const [areaId] = cityAreas[0] ?? []
    if (areaId === undefined) throw new Error("the bundled overview has no Mondstadt area")
    const tags = (block: string) => {
      const row =
        block.match(new RegExp(`<span class="ev-k">${t.events.explore}</span>.*?</div>`))?.[0] ?? ""
      return [...row.matchAll(/<span class="ev-t">([^<]*)<\/span>/g)].map(m => m[1] ?? "")
    }
    const byArea = tags(eventsBlock(before, after, { [areaId]: "坠星山谷" }))
    expect(byArea).toHaveLength(1)
    expect(byArea[0]).toMatch(/^坠星山谷 .*→100%$/)
    // Without the names it is the cities again.
    const byCity = tags(eventsBlock(before, after, {}))
    expect(byCity).toHaveLength(1)
    expect(byCity[0]).toMatch(new RegExp(`^${regions.mondstadt} .*→100%$`))
  })

  it("puts each offering whose level moved on the 探索 row behind its own emblem", () => {
    const offerings: Record<string, string> = overview.offerings
    const withOfferings = (levels: Record<string, number>, from = false) => ({
      ...after,
      gi_exploration: {
        ...after.gi_exploration,
        explore: from ? explore(10) : after.gi_exploration.explore,
        offerings: levels,
      },
    })
    const [areaId] = cityAreas[0] ?? []
    if (areaId === undefined) throw new Error("the bundled overview has no Mondstadt area")
    const block = eventsBlock(
      withOfferings({ "1": 12, "8": 9, "16": 6, "19": 5, "20": 4 }, true),
      withOfferings({ "1": 12, "8": 10, "16": 7, "19": 6, "20": 5 }),
      { [areaId]: "坠星山谷" },
    )
    const row =
      block.match(
        new RegExp(
          `<span class="ev-k">${t.events.explore}</span><span class="ev-v ev-tags">(.*?)</span></div>`,
        ),
      )?.[1] ?? ""
    const line = (emblem: string, id: string, from: string, to: string) =>
      `{{EVOFF:${emblem}|${offerings[id]}}}${t.events.offeringLine(offerings[id] ?? "", from, to)}`
    const group = (region: string, city: string, ...lines: string[]) =>
      `<span class="ev-og">{{EVSIG:${region}|${city}}}<span class="ev-ogc">` +
      lines.map(text => `<span class="ev-t">${text}</span>`).join("") +
      `</span></span>`
    // Each nation's changed areas and offerings gather in one big capsule behind
    // its sigil, the areas first; Snezhnaya's two offerings share its capsule.
    const area = row.match(/<span class="ev-t">(坠星山谷 [^<]*)<\/span>/)?.[1] ?? ""
    expect(area).toMatch(/→100%$/)
    expect(row).toContain(
      group("mondstadt", regions.mondstadt, area, line("mnemo", "16", "6", "7")),
    )
    expect(row).toContain(group("liyue", regions.liyue, line("silong", "8", "9", "10")))
    expect(row).toContain(
      group(
        "snezhnaya",
        regions.snezhnaya,
        line("shadowrealm", "19", "5", "6"),
        line("gathering_snezhnaya", "20", "4", "5"),
      ),
    )
    // An offering that did not move stays off the row; nations come in city
    // order, their areas before their offerings, offerings in id order.
    expect(row).not.toContain(offerings["1"])
    expect(row.indexOf("{{EVSIG:mondstadt")).toBeLessThan(row.indexOf("{{EVSIG:liyue"))
    expect(row.indexOf("{{EVSIG:liyue")).toBeLessThan(row.indexOf("{{EVSIG:snezhnaya"))
    expect(row.indexOf("坠星山谷")).toBeLessThan(row.indexOf("{{EVOFF:mnemo"))
    expect(row.indexOf("{{EVOFF:shadowrealm")).toBeLessThan(
      row.indexOf("{{EVOFF:gathering_snezhnaya"),
    )
    // A lone nation's change comes as just that capsule, with no tag row around it.
    const lone = eventsBlock(withOfferings({ "19": 5 }), withOfferings({ "19": 6 }), {})
    expect(lone).toContain(
      `<span class="ev-k">${t.events.explore}</span><span class="ev-v">` +
        group("snezhnaya", regions.snezhnaya, line("shadowrealm", "19", "5", "6")) +
        `</span></div>`,
    )
  })

  it("names an offering the emblems do not cover, with no emblem before it", () => {
    const withOfferings = (levels: Record<string, number>) => ({
      ...after,
      gi_exploration: { ...after.gi_exploration, offerings: levels },
    })
    const block = eventsBlock(withOfferings({ "99": 1 }), withOfferings({ "99": 2 }), {})
    const row =
      block.match(
        new RegExp(
          `<span class="ev-k">${t.events.explore}</span><span class="ev-v">(.*?)</span></div>`,
        ),
      )?.[1] ?? ""
    expect(row).toBe(t.events.offeringLine("99", "1", "2"))
    // An offering of no known nation joins no nation's capsule.
    expect(block).not.toContain("ev-og")
  })

  it("lists the quests finished since the start, by kind, and how far the others got", () => {
    const archon = QUESTS.find(q => q.kind === "archon" && q.quests.length > 1)
    const story = QUESTS.find(q => q.kind === "story" && q.quests.length > 1)
    const world = QUESTS.find(q => q.kind === "world" && q.quests.length === 1 && !q.series)
    const hangout = QUESTS.find(q => q.kind === "hangout" && q.hangout !== undefined)
    if (!archon || !story || !world || !hangout?.hangout)
      throw new Error("the quest table is short")
    const chapter = String(hangout.hangout)
    const endings = (claimed: number) =>
      Object.fromEntries(
        Array.from({ length: 5 }, (_, i) => [
          `${chapter}0${i + 1}`,
          i < claimed ? "claimed" : "open",
        ]),
      )
    const quests = (finished: number[], claimed: number) => ({
      gi_collections: {
        quests: { finished, active: [] },
        hangouts: { [chapter]: { endings: endings(claimed) } },
      },
    })
    const questStart = quests([...archon.quests.slice(0, -1)], 1)
    const questEnd = quests([...archon.quests, story.quests[0] as number], 5)
    const row = (block: string, label: string) =>
      (
        block.match(
          new RegExp(
            `<span class="ev-k">${label}</span><span class="ev-v(?: ev-tags)?">(.*?)</span></div>`,
          ),
        )?.[1] ?? ""
      ).replace(/<button class="ev-more".*<\/button>$/, "")

    const block = eventsBlock({ ...before, ...questStart }, { ...after, ...questEnd })
    expect(row(block, t.events.quest)).toBe(
      [
        t.events.questLine(t.events.questKinds.archon, archon.title),
        t.events.questLine(
          t.events.questKinds.story,
          t.events.questProgress(story.title, "1", String(story.quests.length)),
        ),
        t.events.questLine(t.events.questKinds.hangout, `${hangout.act} ${hangout.title}`),
      ]
        .map(line => `<span class="ev-t">${line}</span>`)
        .join(""),
    )
    // The value carries a 查看详情 button, and the panel behind it lists every changed quest.
    expect(block).toContain(`${t.events.detailMore}</button></span></div><div class="ev-d" hidden>`)
    expect(block).toContain(`<div class="ev-d-h">${t.events.questDetail(3)}</div>`)
    expect(block.match(/<div class="qd">/g)).toHaveLength(3)
    expect(block).toContain(
      `<div class="qd"><span class="qd-k">${t.events.questKinds.archon}</span><b>${archon.title}</b>`,
    )
    expect(block).toContain(
      `<div class="qd"><span class="qd-k">${t.events.questKinds.story}</span>` +
        `<b>${t.events.questProgress(story.title, "1", String(story.quests.length))}</b>`,
    )
    // No world quest was finished yet, so that kind does not show.
    expect(block).toContain("{{EVI:任务}}")
    // The same exports without progress leave quests out of the changed rows.
    const unchanged = eventsBlock({ ...before, ...questStart }, { ...after, ...questStart })
    expect(unchanged).not.toContain(`<span class="ev-k">${t.events.quest}</span>`)
    const idle = unchanged.match(/<div class="ev-r off">.*?<\/div>/)?.[0] ?? ""
    expect(idle).toContain(t.events.quest)
    // An export without a quest list tells nothing about quests.
    const missing = eventsBlock(before, { ...after, ...questEnd })
    expect(missing).not.toContain(`<span class="ev-k">${t.events.quest}</span>`)
    expect(missing.match(/<div class="ev-r off">.*?<\/div>/)?.[0] ?? "").toContain(t.events.quest)
    // A lone world quest finished inside the span is listed by its title.
    const doneWorld = eventsBlock(
      { ...before, ...quests([], 0) },
      { ...after, ...quests(world.quests, 0) },
    )
    expect(row(doneWorld, t.events.quest)).toBe(
      t.events.questLine(t.events.questKinds.world, world.title),
    )
  })

  it("opens the details of characters, weapons, artifacts and achievements behind a 查看详情 button", () => {
    const block = eventsBlock(before, after)
    // The character, weapon, artifact and achievement rows carry a button here.
    expect(block.match(/class="ev-more"/g)).toHaveLength(4)
    expect(block).toContain(`${t.events.detailMore}</button></span></div><div class="ev-d" hidden>`)
    // The character panel: the avatar, the change, and the skill and
    // constellation icons; passives never change and stay out, and
    // constellations still locked stay dimmed.
    expect(block).toContain(`<div class="ev-d-h">${t.events.characterDetail(1)}</div>`)
    expect(block).toContain("{{ICON:爱诺|UI_AvatarIcon_Aino}}")
    expect(block).toContain('<div class="ch-name">爱诺<span class="rar r4">★★★★</span></div>')
    expect(block).toContain('<div class="ch-sub">Lv.89→90</div>')
    expect(block).toContain("{{ICON:普攻·敲打修理法|Skill_A_04}}")
    expect(block).toContain("{{ICON:战技·妙思捕手|Skill_S_Aino_01}}")
    expect(block).toContain("{{ICON:爆发·精密水冷仪|Skill_E_Aino_01}}")
    expect(block).not.toContain("UI_Talent_S_Aino_05")
    expect(block).toContain(
      '<span class="ch-i off">{{ICON:命座·灰与力场的平衡理论|UI_Talent_S_Aino_03}}</span>',
    )
    expect(block).toContain(`<span class="ch-tag">${t.events.skillTag}</span>`)
    // The weapon panel: its icon and what changed.
    expect(block).toContain(`<div class="ev-d-h">${t.events.weaponDetail(1)}</div>`)
    expect(block).toContain("{{ICON:超越之匙|UI_EquipIcon_Claymore_CrystallineSword}}")
    expect(block).toContain(
      '<div class="ad-name">超越之匙<span class="rar r5">★★★★★</span></div>' +
        '<div class="ad-main">新获得 · Lv.1</div>',
    )
    // The artifact panel: icon placeholder, set and slot, main stat and substats.
    expect(block).toContain(`<div class="ev-d-h">${t.events.artifactDetail(1)}</div>`)
    expect(block).toContain("{{ICON:冒险家·生之花|UI_RelicIcon_10010_4}}")
    expect(block).toContain('<div class="ad-name">冒险家<em>生之花</em></div>')
    expect(block).toMatch(/<div class="ad-main">生命值 [\d,]+<\/div>/)
    expect(block).toContain('<div class="ad-sub">暴击率 +9.3% · 攻击力 +10.5%</div>')
    // Achievements without a table entry still show their id.
    expect(block).toContain(`<div class="ev-d-h">${t.events.achievementDetail(2)}</div>`)
    expect(block).toContain('<div class="ac"><b>#4</b></div>')
    expect(block).toContain('<div class="ac"><b>#5</b></div>')
    // A pair without any of these changes carries no detail panel.
    expect(eventsBlock(before, before)).not.toContain('class="ev-d"')
  })

  it("capsules the substats an artifact's upgrades hit, each with its hit count", () => {
    const rolled = {
      gi_guid: "rolled",
      level: 20,
      setKey: "Adventurer",
      rarity: 5,
      slotKey: "circlet",
      mainStatKey: "critDMG_",
      substats: [
        { key: "atk_", value: 15.2 },
        { key: "critRate_", value: 3.5 },
        { key: "def_", value: 12.4 },
        { key: "eleMas", value: 61 },
      ],
      // Four starting substats and five upgrades: attack twice, crit rate
      // never, defense once, mastery twice.
      gi_rolls: "031324320321323402",
      totalRolls: 9,
    }
    const withArtifacts = (artifacts: unknown[]) => ({ ...after, artifacts })
    const block = eventsBlock(before, withArtifacts([rolled]))
    expect(block).toContain(
      '<div class="ad-name">冒险家<em>理之冠</em><span class="ad-rolls">词条 9 次</span></div>',
    )
    expect(block).toContain('<div class="ad-main">暴击伤害 62.2%</div>')
    const hit = (text: string, count: number) =>
      `<span class="ad-hit" title="${t.events.artifactHit(count)}">${text}<b>${count}</b></span>`
    expect(block).toContain(
      '<div class="ad-sub">' +
        hit("攻击力 +15.2%", 2) +
        '<span class="ad-subt">暴击率 +3.5%</span>' +
        hit("防御力 +12.4%", 1) +
        hit("元素精通 +61", 2) +
        "</div>",
    )
    // The new substat a three-substat piece gains at level 4 is no hit: its
    // only roll is the one that brought it in.
    const gained = {
      ...rolled,
      gi_guid: "gained",
      substats: [
        { key: "def_", value: 17.5 },
        { key: "eleMas", value: 40 },
        { key: "critRate_", value: 7 },
        { key: "atk_", value: 5.8 },
      ],
      gi_rolls: "0414223401011124",
      totalRolls: 8,
    }
    const three = eventsBlock(before, withArtifacts([gained]))
    expect(three).toContain(
      '<div class="ad-sub">' +
        hit("防御力 +17.5%", 2) +
        hit("元素精通 +40", 1) +
        hit("暴击率 +7.0%", 1) +
        '<span class="ad-subt">攻击力 +5.8%</span>' +
        "</div>",
    )
    // The record's count stands in when the export sent no total.
    expect(eventsBlock(before, withArtifacts([{ ...rolled, totalRolls: undefined }]))).toContain(
      '<span class="ad-rolls">词条 9 次</span>',
    )
    // Without the record only the total shows, and the substats stay plain.
    const totalOnly = eventsBlock(before, withArtifacts([{ ...rolled, gi_rolls: undefined }]))
    expect(totalOnly).toContain('<span class="ad-rolls">词条 9 次</span>')
    expect(totalOnly).toContain(
      '<div class="ad-sub">攻击力 +15.2% · 暴击率 +3.5% · 防御力 +12.4% · 元素精通 +61</div>',
    )
    // An export with neither shows no roll count at all.
    expect(
      eventsBlock(
        before,
        withArtifacts([{ ...rolled, gi_rolls: undefined, totalRolls: undefined }]),
      ),
    ).not.toContain("ad-rolls")
  })

  it("merges repeated weapons changed alike and marks their count", () => {
    const weapon = after.weapons[0]
    if (!weapon) throw new Error("the fixture has no weapon")
    const thrice = {
      ...after,
      weapons: [weapon, { ...weapon, gi_guid: "w2" }, { ...weapon, gi_guid: "w3" }],
    }
    const block = eventsBlock(before, thrice)
    const row =
      block.match(
        new RegExp(`<span class="ev-k">${t.events.weapon}</span><span class="ev-v">([^<]*)`),
      )?.[1] ?? ""
    expect(row).toBe("超越之匙 新获得 · Lv.1 ×3")
    expect(block).toContain(`<div class="ev-d-h">${t.events.weaponDetail(3)}</div>`)
    expect(block).toContain(
      '<div class="ad-name">超越之匙<span class="rar r5">★★★★★</span><em>×3</em></div>',
    )
    expect(block.match(/<div class="ad-name">超越之匙/g)).toHaveLength(1)
    // A single one carries no count.
    expect(eventsBlock(before, after)).not.toContain("<em>×1</em>")
    expect(eventsBlock(before, after)).not.toContain("新获得 · Lv.1 ×1")
  })

  it("names new achievements from the table in the detail panel", () => {
    const [one, two] = collection.achievements
    if (!one || !two) throw new Error("the achievement table is short")
    const block = eventsBlock(
      { ...before, gi_achievements: [one.id] },
      { ...after, gi_achievements: [one.id, two.id], gi_achievement_times: { [two.id]: 1 } },
    )
    expect(block).toContain(`<div class="ev-d-h">${t.events.achievementDetail(1)}</div>`)
    expect(block).toContain(`<div class="ac"><b>${two.title}</b>`)
  })

  it("reports no change for a field a partial snapshot lacks", () => {
    const changed = (start: Record<string, unknown>, end: Record<string, unknown>) =>
      eventsBlock(start, end)
    // A present empty list still compares; a missing field says nothing.
    expect(changed({ characters: [] }, { characters: after.characters })).toContain(
      `{{EVI:${t.events.character}}}`,
    )
    expect(changed({}, { characters: after.characters })).not.toContain(
      `{{EVI:${t.events.character}}}`,
    )
    expect(changed({ weapons: [] }, { weapons: after.weapons })).toContain(
      `{{EVI:${t.events.weapon}}}`,
    )
    expect(changed({}, { weapons: after.weapons })).not.toContain(`{{EVI:${t.events.weapon}}}`)
    expect(changed({}, { artifacts: after.artifacts })).not.toContain(
      `{{EVI:${t.events.artifact}}}`,
    )
    // A full friendship character with no earlier friendship values is not newly full.
    expect(changed({}, { gi_characters: { Aino: { friendship: 10 } } })).not.toContain(
      t.events.friendshipFull("爱诺"),
    )
    const empty = changed(
      {},
      {
        gi_tasks: { abyss: { stars: 36, start: 1593532800, maxStars: 36 } },
        gi_endgame: {
          theater: { season: 1, acts: 3, difficulty: 1, level: 1, maxStars: 12 },
          stygian: {
            records: [{ season: lastSeason.season, difficulty: 5, at: 1, fights: [] }],
          },
        },
        gi_achievements: [1, 2],
      },
    )
    expect(empty).not.toContain("{{EVI:")
    expect(empty).toContain(t.events.nothing)
  })

  it("borrows only area exploration points from a fallback snapshot", () => {
    const partial = {
      ...after,
      gi_exploration: { offerings: { "1": 5 } },
    }
    const fallback = {
      ...after,
      gi_exploration: {
        explore: explore(0),
        offerings: { "1": 9 },
        reputation: { "1": 8 },
      },
    }
    const fixed = withExplorationFrom(partial, fallback) as {
      gi_exploration: Record<string, unknown>
    }
    expect(fixed.gi_exploration.explore).toEqual(explore(0))
    expect(fixed.gi_exploration.offerings).toEqual({ "1": 5 })
    expect(fixed.gi_exploration.reputation).toBeUndefined()
  })

  it("opens a theater season when the one before it ended, on China's clock", () => {
    const opened = overview.theater["1"]
    if (opened === undefined) throw new Error("the theater table has no first season")
    const block = eventsBlock(
      { gi_endgame: { theater: { season: 2, acts: 1, maxStars: 8 } } },
      { gi_endgame: { theater: { season: 2, acts: 2, maxStars: 12 } } },
    )
    expect(block).toContain(t.events.periodOpen("2", serverMonthDay(opened * 1000, CHINA)))
  })

  it("counts the Temple of Space toward Mondstadt", () => {
    expect(overview.areas["1000"]?.city).toBe(1)
  })
})

describe("the report's workbook", () => {
  // One row keeps its key for a name, the way an item the tables do not know
  // reads; the rest are named, as the game's own names are.
  const named = rows.map(row =>
    row.key === "Unchanged" ? row : { ...row, name: `「${row.key}」` },
  )
  const book = buildBook({
    rows: named,
    start: { id: 21, takenAt: start.takenAt },
    end: { id: 22, takenAt: end.takenAt, uid: 100000001 },
  })
  const sheet = (n: number) => book.entries[`xl/worksheets/sheet${n}.xml`] ?? ""
  const main = sheet(1)
  const changed = sheet(2)
  const all = sheet(3)
  const notes = sheet(4)

  it("is named for the day it ends on, and holds the four sheets", () => {
    expect(book.name).toBe("旅行日志表_20261209-114459_20261210-094946_100000001.xlsx")
    expect(Object.keys(book.entries).sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
      "xl/worksheets/sheet3.xml",
      "xl/worksheets/sheet4.xml",
    ])
    expect(book.entries["xl/workbook.xml"]).toContain('<sheet name="20261210"')
    expect(book.entries["xl/workbook.xml"]).toContain('<sheet name="完整变化"')
  })

  it("groups the main sheet by the author's tabs, biggest gain first", () => {
    const titles = [...main.matchAll(/▎([^（]*)（/g)].map(m => m[1])
    expect(titles).toEqual([tabs.currency, tabs.specialty, tabs.food, tabs.material])
    // A currency carries no sums, as the report project's own table has it.
    expect(main).toContain(`▎${tabs.currency}（${t.bookChanged(1)}）`)
    expect(main).toContain(`▎${tabs.food}（${t.bookChanged(4)} · ${t.bookSums("22", "2")}）`)
    // The specialty's rows sit under their nations.
    expect(main).toContain(`<t xml:space="preserve">  · ${regions.mondstadt}</t>`)
    // Mora is the biggest movement and comes first in its block.
    expect(main.indexOf("「Mora」")).toBeLessThan(main.indexOf("「SweetFlower」"))
  })

  it("puts the currency block first in the main sheet, ahead of the other tabs", () => {
    const withDevelop = [...named, row("HeroWit", "develop", "charDevelop", 1, 2)]
    const book = buildBook({
      rows: withDevelop,
      start: { id: 21, takenAt: start.takenAt },
      end: { id: 22, takenAt: end.takenAt, uid: 100000001 },
    })
    const main = book.entries["xl/worksheets/sheet1.xml"] ?? ""
    const titles = [...main.matchAll(/▎([^（]*)（/g)].map(m => m[1])
    expect(titles[0]).toBe(tabs.currency)
    expect(titles).toContain(tabs.develop)
    expect(titles.indexOf(tabs.currency)).toBeLessThan(titles.indexOf(tabs.develop))
  })

  it("paints a gain green and a loss red, and leaves the rest plain", () => {
    const rowOf = (name: string) => {
      const at = main.indexOf(name)
      return main.slice(Math.max(0, at - 200), at + 200)
    }
    expect(rowOf("「SweetFlower」")).toContain('s="3"')
    expect(rowOf("「Apple」")).toContain('s="4"')
    expect(book.entries["xl/styles.xml"]).toContain("FFD8EEDC")
    expect(book.entries["xl/styles.xml"]).toContain("FFF6D8D8")
    expect(book.entries["xl/styles.xml"]).toContain("FFE8E4DA")
  })

  it("leaves the UID line out when the snapshot has none", () => {
    const anonymous = buildBook({
      rows: named,
      start: { id: 21, takenAt: start.takenAt },
      end: { id: 22, takenAt: end.takenAt, uid: null },
    })
    const anonymousNotes = anonymous.entries["xl/worksheets/sheet4.xml"] ?? ""
    expect(anonymousNotes).not.toContain(t.bookUid(""))
    expect(anonymousNotes).toContain(t.bookSource)
  })

  it("lists every change by the size of its movement, and every item besides", () => {
    expect(changed).toContain(`<t xml:space="preserve">${t.bookCategory}</t>`)
    // Mora moved most, so it opens the sheet whatever its tab is.
    expect(changed.indexOf("「Mora」")).toBeLessThan(changed.indexOf("「SlimeCondensate」"))
    expect(all).toContain("Unchanged")
    expect(all).not.toContain("「Unchanged」")
    // The two flat sheets can be filtered directly; the grouped main sheet stays readable.
    expect(changed).toContain('<autoFilter ref="A1:E')
    expect(all).toContain('<autoFilter ref="A1:E')
    expect(main).not.toContain("<autoFilter")
  })

  it("says where its numbers come from", () => {
    expect(notes).toContain(t.bookSource)
    expect(notes).toContain(t.bookUid("100000001"))
    expect(notes).toContain(t.bookStart(21, "2026-12-09 11:44:59"))
    expect(notes).toContain(t.bookEnd(22, "2026-12-10 09:49:46"))
    expect(notes).toContain(t.bookCounts(10, 9))
    expect(notes).toContain(t.bookUnnamed(1))
    expect(notes).toContain(t.bookBasis)
  })
})

describe("the report's stylesheet", () => {
  it("is whole: no block left open, none closed without a rule, no doubled semicolon", () => {
    for (const style of [REPORT_STYLE, REPORT_CARD_STYLE, REPORT_THEME_STYLE]) {
      let depth = 0
      let lowest = 0
      for (const ch of style) {
        if (ch === "{") depth += 1
        else if (ch === "}") lowest = Math.min(lowest, --depth)
      }
      expect(lowest).toBe(0)
      expect(depth).toBe(0)
      expect(style).not.toContain(";;")
    }
  })

  it("keeps the warm ink and the double gold line the report project settled on", () => {
    expect(REPORT_STYLE).toContain("--ink:#4E4336")
    expect(REPORT_CARD_STYLE).toContain(".evts{")
    expect(REPORT_CARD_STYLE).toContain("inset 0 0 0 1px rgba(201,174,121,.30)")
    expect(REPORT_CARD_STYLE).toContain(".ev-i.none{visibility:hidden}")
  })

  it("fixes square tiles on narrow tracks and styles rarity backings and dialogs", () => {
    expect(REPORT_CARD_STYLE).toContain(
      ".cgrid.tiles{grid-template-columns:repeat(auto-fill,100px)!important",
    )
    expect(REPORT_CARD_STYLE).toContain(".card.tile .cico.r5")
    expect(REPORT_CARD_STYLE).toContain(
      "#rpt-tip[hidden],#rpt-mask[hidden],#rpt-pins[hidden]{display:none!important}",
    )
  })
})

describe("the report's branches, square tiles and trend payload", () => {
  const richRows: BagStatRow[] = [
    row("Mora", "currency", "currency", 100, 150, { icon: "UI_ItemIcon_202", rarity: 5 }),
    row("WitHigh", "develop", "charDevelop", 10, 40, {
      type: "角色经验素材",
      typeOrder: 10,
      rarity: 4,
    }),
    row("WitLow", "develop", "charDevelop", 5, 8, {
      type: "角色经验素材",
      typeOrder: 10,
      rarity: 2,
    }),
    row("OreB", "develop", "weaponDevelop", 50, 20, {
      type: "武器强化素材",
      typeOrder: 20,
      rarity: 3,
    }),
    row("OreA", "develop", "weaponDevelop", 10, 25, {
      type: "武器强化素材",
      typeOrder: 20,
      rarity: 3,
    }),
    row("Loose", "develop", "charDevelop", 1, 4, { rarity: 3 }),
    row("LocalSpec", "specialty", "specialty", 3, 12, { region: "liyue", rarity: 1 }),
  ]
  const now = end.takenAt
  const series: [number, number][] = [
    [at(2026, 11, 20, 9), 10],
    [at(2026, 12, 10, 8), 40],
  ]
  const rich = buildReport({
    rows: richRows,
    start,
    end,
    growth: "",
    font: "system",
    hero: 1,
    history: { points: { WitHigh: series }, exports: 2, since: series[0]?.[0] },
    pins: ["WitHigh", "Unchanged", "WitHigh"],
    now,
  }).html

  const sectionWith = (title: string) =>
    rich
      .split('<section class="csec">')
      .slice(1)
      .map(b => b.split("</section>")[0] ?? "")
      .find(b => b.includes(`<span class="ctitle">${title}</span>`)) ?? ""

  it("draws currency on one square grid without a branch heading, and development by type branch", () => {
    const currency = sectionWith(tabs.currency)
    expect(currency).toContain('<div class="cgrid tiles">')
    expect(currency).not.toContain("csub")
    expect(currency).not.toContain("cbranch")

    const develop = sectionWith(tabs.develop)
    const heads = [
      ...develop.matchAll(/<h4 class="csub"[^>]*>([^<]+)<em>([^<]+)<\/em><\/h4>/g),
    ].map(m => `${m[1]}|${m[2]}`)
    expect(heads).toEqual([
      "角色经验素材|2 种",
      "武器强化素材|2 种",
      `${text.materials.noType}|1 种`,
    ])
    expect(develop.match(/class="cbranch"/g)).toHaveLength(3)
    expect(develop).not.toContain("<section")

    // Inside a branch, rows keep the biggest movement first.
    const witChunk = develop.split('<h4 class="csub')[1] ?? ""
    expect(witChunk.indexOf('data-k="WitHigh"')).toBeLessThan(witChunk.indexOf('data-k="WitLow"'))
    const oreChunk = develop.split('<h4 class="csub')[2] ?? ""
    expect(oreChunk.indexOf('data-k="OreA"')).toBeLessThan(oreChunk.indexOf('data-k="OreB"'))
  })

  it("gives speciality dishes their own branch in the food section, keeping movement order inside", () => {
    const foodHtml = buildReport({
      rows: [
        row("PotionA", "food", "item", 5, 8, { type: "Potion", typeOrder: 26, rarity: 3 }),
        row("ChefB", "food", "chefDish", 1, 6, {
          type: "Food",
          typeOrder: 25,
          rarity: 4,
          chef: "Xiangling",
        }),
        row("DishB", "food", "dish", 1, 4, { type: "Food", typeOrder: 25, rarity: 4 }),
        row("ChefA", "food", "chefDish", 10, 12, {
          type: "Food",
          typeOrder: 25,
          rarity: 5,
          chef: "Xiangling",
        }),
      ],
      start,
      end,
      growth: "",
      font: "system",
      hero: 1,
    }).html
    const food =
      foodHtml
        .split('<section class="csec">')
        .slice(1)
        .map(b => b.split("</section>")[0] ?? "")
        .find(b => b.includes(`<span class="ctitle">${tabs.food}</span>`)) ?? ""
    const heads = [...food.matchAll(/<h4 class="csub"[^>]*>([^<]+)<em>([^<]+)<\/em><\/h4>/g)].map(
      m => `${m[1]}|${m[2]}`,
    )
    expect(heads).toEqual([
      `Food|${text.bagstat.report.kinds(1)}`,
      `${text.bagstat.sections.chefDish}|${text.bagstat.report.kinds(2)}`,
      `Potion|${text.bagstat.report.kinds(1)}`,
    ])
    expect(food.match(/class="cbranch"/g)).toHaveLength(3)
    const chefChunk = food.split('<h4 class="csub')[2] ?? ""
    expect(chefChunk.indexOf('data-k="ChefB"')).toBeLessThan(chefChunk.indexOf('data-k="ChefA"'))
  })

  it("keeps specialty nations in their own branch wrappers with square grids", () => {
    const specialty = sectionWith(tabs.specialty)
    expect(specialty).toContain('<div class="cbranch" style="--n:3"><h4 class="csub has-ico"')
    expect(specialty).toContain('<div class="cgrid tiles">')
    expect(specialty).not.toContain("<section")
  })

  it("never nests a section element inside a csec, which the image splitter splits on", () => {
    for (const block of rich.match(/<section class="csec">[\s\S]*?<\/section>/g) ?? []) {
      const inner = block.slice('<section class="csec">'.length, -"</section>".length)
      expect(inner).not.toContain("<section")
    }
  })

  it("draws square rarity tiles with rarity backings, badges on the icon and a pin button", () => {
    const richCards = rich
      .split('<div class="card')
      .slice(1)
      .map(c => `<div class="card${c}`)
    const mora = richCards.find(c => c.includes('data-k="Mora"')) ?? ""
    expect(mora).toContain('<div class="card tile" data-f="up" data-k="Mora">')
    expect(mora).toContain(`<span class="cico r5">{{ICON:Mora|UI_ItemIcon_202}}</span>`)
    expect(mora).toContain('class="cpin" data-pin="Mora"')

    const ore = richCards.find(c => c.includes('data-k="WitHigh"')) ?? ""
    expect(ore).toContain('<span class="cico r4">')
    expect(ore).not.toContain("bdg")

    // 满 / 预警 badges sit inside the icon frame, not the number line.
    const { html: capped } = buildReport({
      rows: [row("Iron", "material", "ore", 99_990, 99_999, { rarity: 1 })],
      start,
      end,
      growth: "",
      font: "system",
      hero: 1,
    })
    const iron = capped.split('<div class="card').find(c => c.includes('data-k="Iron"')) ?? ""
    const icoPart = iron.split("</span>")[0] ?? ""
    expect(icoPart).toContain(`<em class="bdg cap">${t.full}</em>`)
    expect(iron).toContain('data-b="1"')
    expect(ore).not.toContain('data-b="1"')
    const numInner = iron.split('<div class="cnum')[1]?.split("</div>")[0] ?? ""
    expect(numInner).not.toContain("bdg")
  })

  it("embeds only changed items' history and filtered initial pins as clean base64", () => {
    const m = rich.match(/<script nonce="[^"]+">var RPT_DATA="([^"]+)";<\/script>/)
    expect(m).not.toBeNull()
    const b64 = m?.[1] ?? ""
    expect(b64).toMatch(/^[A-Za-z0-9+/=]+$/)
    const payload = decodeReportData(b64)
    expect(Object.keys(payload.items).sort()).toEqual(richRows.map(r => r.key).sort())
    expect(payload.items.WitHigh?.points).toEqual(series)
    expect(payload.items.Mora?.points).toEqual([])
    expect(payload.initialPins).toEqual(["WitHigh"])
    expect(payload.basis).toBe(
      text.materials.trendBasis(grouped(2), day(new Date(series[0]?.[0] ?? 0))),
    )
    expect(payload.labels.modes).toEqual({ snapshot: "快照", day: "日" })
    expect(payload.labels.ranges["30"]).toBe("30 天")
    expect(payload.labels.maxPrefix).toBe("最高 ")

    // Every {{...}} left in the document belongs to a known backend placeholder.
    const allowed =
      /^(?:PAPER|HERO:|HEROPOSTER:|HEROVID:|SECBG:|ART:|SIGIL:|EVI:|EVSIG:|EVOFF:|ADV$|WKICON(?::|$)|ICON:|CHEFCLASS:|CHEF:|BPICON:|BAG$|FONT$)/
    const tokens = [...rich.matchAll(/\{\{([\s\S]*?)\}\}/g)].map(m => m[1] ?? "")
    expect(tokens.length).toBeGreaterThan(0)
    for (const token of tokens) expect(token).toMatch(allowed)

    // Overlays and scripts sit outside .wrap and after the last tab section.
    expect(rich.lastIndexOf("</section>")).toBeLessThan(rich.indexOf('id="rpt-mask"'))
    expect(rich.indexOf('id="rpt-pins"')).toBeGreaterThan(rich.lastIndexOf("</section>"))
  })

  it("falls back gracefully when no history or pins are given", () => {
    const payload = decodeReportData(
      html.match(/<script nonce="[^"]+">var RPT_DATA="([^"]+)";<\/script>/)?.[1] ?? "",
    )
    expect(payload.basis).toBe("")
    expect(payload.initialPins).toEqual([])
    expect(payload.now).toBe(end.takenAt)
    expect(Object.keys(payload.items)).toHaveLength(9)
  })
})

describe("the report's 2.0 theme", () => {
  const luminance = (hex: string) => {
    const channel = (i: number) => {
      const v = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05)
  }
  const gradient = (needle: string) => {
    const line = REPORT_THEME_STYLE.split("\n").find(l => l.includes(needle)) ?? ""
    const found = line.match(
      /linear-gradient\(180deg,(#[0-9A-Fa-f]{6})(?: 0%)?,(#[0-9A-Fa-f]{6})(?: 100%)?\)/,
    )
    if (!found) throw new Error(`no gradient beside ${needle}`)
    return [found[1] ?? "", found[2] ?? ""] as const
  }
  const pairAtLeast = (foreground: string, top: string, bottom: string, min = 4.5) => {
    expect(contrast(foreground, top), `${foreground} on ${top}`).toBeGreaterThanOrEqual(min)
    expect(contrast(foreground, bottom), `${foreground} on ${bottom}`).toBeGreaterThanOrEqual(min)
  }

  it("keeps every capsule, tab and detail button above 4.5:1", () => {
    expect(contrast("#654C30", "#E6D2A6")).toBeGreaterThanOrEqual(4.5)
    expect(contrast("#5A4227", "#FBF7EC")).toBeGreaterThanOrEqual(4.5)

    const [cardTop, cardBottom] = gradient("#F6EEDC")
    pairAtLeast("#5E513A", cardTop, cardBottom)
    const [goldTop, goldBottom] = gradient("#E6C98A")
    pairAtLeast("#5E513A", goldTop, goldBottom)
    pairAtLeast("#6B4E22", goldTop, goldBottom)
    expect(contrast("#2C7350", cardTop)).toBeGreaterThanOrEqual(4.5)
    expect(contrast("#9B3A2D", cardTop)).toBeGreaterThanOrEqual(4.5)
    expect(contrast("#8A6E3C", cardTop)).toBeGreaterThanOrEqual(3)

    const [pillTop, pillBottom] = gradient("#535D72,#444D5F")
    pairAtLeast("#FFFFFF", pillTop, pillBottom)

    expect(contrast("#57421F", "#FCF8ED")).toBeGreaterThanOrEqual(4.5)
    expect(contrast("#745F40", "#F3EAD4")).toBeGreaterThanOrEqual(4.5)
    const [omTailTop, omTailBottom] = gradient("#E2CB9D")
    pairAtLeast("#5A4426", omTailTop, omTailBottom)
    const [warnTop, warnBottom] = gradient("#E6C8AC")
    pairAtLeast("#6B3623", warnTop, warnBottom)

    const [moreTop, moreBottom] = gradient("#F3EAD6")
    pairAtLeast("#5A4227", moreTop, moreBottom)
    // Hero fold button: nearly opaque navy, checked against a white frame behind it.
    expect(contrast("#F8ECCD", "#242F4A")).toBeGreaterThanOrEqual(4.5)
  })

  it("draws the cover, bookmarks, chapter kicks and rarity stars", () => {
    expect(html).toContain('<body class="rpt-v2">')
    expect(html).toContain('<div class="overview" id="overview">')
    expect(html).toContain('<aside class="book-rail"')
    expect(html).toContain(
      '<nav class="book-tabs"><span class="book-ind" aria-hidden="true"></span>',
    )
    expect(html).toContain(
      '<a class="book-tab t-overview active" href="#overview" data-tab="overview">',
    )
    expect(html).toContain('class="book-tab t-gold" href="#sec-1"')
    expect(html).toContain('<span class="sec-anchor" id="sec-1"></span>')
    expect(html).not.toContain('class="c-kicker"')
    expect(html).not.toContain("第一章")
    expect(html).not.toContain("第二章")
    expect(html).not.toContain('class="ch-kicker"')
    expect(html).not.toContain("序章")
    expect(html).not.toContain("旅行总览")
    expect(html).toContain('<div class="overview-head"><div class="overview-meta">')
    expect(html).not.toContain("CHAPTER I ·")
    expect(html).not.toContain("PROLOGUE ·")
    expect(cardOf("Mora")).toContain('<span class="rstars" aria-hidden="true">★</span>')
    // 2.0 ships no embedded font payload; the local() stack from the page stays.
    expect(REPORT_THEME_STYLE).not.toContain("font/ttf;base64")
    expect(REPORT_THEME_STYLE).not.toContain("assets/")
    expect(html).toContain(
      '<div class="stats"><button class="stat on" data-f="all" aria-pressed="true">',
    )
    expect(REPORT_THEME_STYLE).toContain("background-color:#E6D2A6")
    expect(REPORT_THEME_STYLE).toContain("background-color:#FBF7EC")
    expect(REPORT_THEME_STYLE).toContain(".book-ind")
    expect(REPORT_THEME_STYLE).toContain(".cgrid.tiles .card.tile.hide")
    expect(REPORT_THEME_STYLE).toContain(".dh .dh-ico{")
    expect(REPORT_THEME_STYLE).toContain('.cava[alt="空"]')
    expect(REPORT_THEME_STYLE).toContain('.cava[alt="荧"]')
    expect(REPORT_THEME_STYLE).toContain("justify-content:center!important;")
    expect(REPORT_THEME_STYLE).not.toContain("stat-ind")
    expect(REPORT_THEME_SCRIPT).not.toContain("stat-ind")
    expect(REPORT_THEME_SCRIPT).toContain("book-tab")
    expect(REPORT_THEME_SCRIPT).toContain("book-ind")
    expect(REPORT_THEME_SCRIPT).toContain("syncBook")
    expect(REPORT_THEME_SCRIPT).toContain("rptHeroCompact")
    // At the page bottom the last chapter stays selected even if it cannot reach the top.
    expect(REPORT_THEME_SCRIPT).toContain("atBottom")
    expect(REPORT_THEME_SCRIPT).toContain("targets[targets.length-1]")
    // Report small-text contrast fixes for hit bubbles, rarity stars and consumed values.
    expect(html).toContain("color:#2E2415")
    expect(html).toContain("color:#7A5318")
    expect(html).toContain("color:#6A4292")
    expect(html).toContain(".top.dn .tv{color:#FFD9CB!important}")
    expect(html).toContain(REPORT_THEME_SCRIPT)
    // Growth row icons ship as pre-normalized white art; no runtime filter.
    expect(REPORT_THEME_STYLE).toContain(".ev-i{flex:0 0 26px!important")
    expect(REPORT_THEME_STYLE).toContain("display:block!important;filter:none!important")
    expect(REPORT_THEME_STYLE).not.toContain("filter:grayscale(1) brightness(2.5)")
    expect(REPORT_THEME_STYLE).toContain("body.rpt-v2 .ev-sig{")
    expect(REPORT_THEME_STYLE).toContain("filter:brightness(0) invert(1)!important")
  })

  it("lays item cards nine to a row while keeping the icon and pill sizes", () => {
    expect(REPORT_THEME_STYLE).toContain("grid-template-columns:repeat(9,minmax(0,1fr))")
    expect(REPORT_THEME_STYLE).toContain("grid-column:span var(--n,9)")
    expect(REPORT_THEME_STYLE).toContain("width:62px!important;height:62px!important")
    expect(REPORT_THEME_STYLE).toContain(
      "padding:11px 5px 8px!important;min-height:156px!important",
    )
    const many = buildReport({
      rows: Array.from({ length: 12 }, (_, i) =>
        row(`Spec${i}`, "specialty", "specialty", 0, 10 + i, { region: "liyue", rarity: 2 }),
      ),
      start,
      end,
      growth: "",
      font: "system",
      hero: 1,
    }).html
    expect(many).toContain('<div class="cbranch" style="--n:9">')
    expect((many.match(/data-k="Spec/g) ?? []).length).toBe(12)
  })
})
