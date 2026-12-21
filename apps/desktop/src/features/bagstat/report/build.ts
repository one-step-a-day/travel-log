// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The statistics report the page writes: one file, in the report project's
 * own layout, of what the bag held at both ends of the chosen span and what
 * else changed in the account. Its pictures are left as placeholders for the
 * backend, which holds the art and the icon library.
 */

import { REGION_ORDER } from "@/domain/bagstat"
import { names } from "@/domain/gameData"
import type { MaterialTab } from "@/domain/names"
import type { BagStatRow } from "@/features/bagstat/compare"
import { text } from "@/i18n"
import { day, grouped, nameTag, signed, span, stamp } from "./format"
import { REPORT_SCRIPT } from "./script"
import { REPORT_CARD_STYLE, REPORT_STYLE } from "./style"
import { type Block, CAP, REPORT_TABS, TAB_BLOCKS } from "./tables"

export type ReportInput = {
  /** Every row of the span; the report lists the ones that changed. */
  rows: readonly BagStatRow[]
  start: { takenAt: number }
  end: { takenAt: number; uid: number | null }
  /** The 养成与活动 block, built from the two exports. */
  growth: string
  /** The font the report asks for: `system` for the device's own, else a family installed here. */
  font: string
  /** Which of the eighteen page headers the report shows (1..18). */
  hero: number
}

/** The device's own fonts, which every stack ends in. */
const DEVICE_FONTS =
  'system-ui,"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC","Source Han Sans SC",sans-serif'

/** A font name as a stylesheet may hold it: nothing that ends the declaration or the style block. */
const cssFontName = (name: string) =>
  name
    .replace(/["'\\{};<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()

/** The stack a choice stands for; a chosen family that sanitizes away leaves the device's own. */
function fontStack(font: string): string {
  if (font === "system") return DEVICE_FONTS
  const picked = cssFontName(font)
  return picked === "" ? DEVICE_FONTS : `"${picked}",${DEVICE_FONTS}`
}

let keysByName: Map<string, string> | undefined

/** The character key a chef's name stands for; it names the chef's bundled sticker. */
function chefKey(name: string): string | undefined {
  keysByName ??= new Map(Object.entries(names.characters).map(([key, entry]) => [entry.name, key]))
  return keysByName.get(name)
}

const escaped = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

/** 满 or 预警, by the item's own limit; none for a currency, which has none. */
function badge(row: BagStatRow): string {
  const t = text.bagstat.report
  const cap = CAP[row.section]
  if (cap >= 1_000_000_000) return ""
  if (row.end >= cap) return `<em class="bdg cap">${t.full}</em>`
  if (row.end >= cap * 0.95) return `<em class="bdg warn">${t.warn}</em>`
  return ""
}

function card(row: BagStatRow): string {
  const t = text.bagstat.report
  const up = row.delta > 0
  const end = grouped(row.end)
  const chef = row.section === "chefDish" && row.chef ? row.chef : null
  const name = chef === null ? null : chef === "teaParty" ? t.teaPartyChef : chef
  const key = name === null ? undefined : chefKey(name)
  // Only the backend knows whether a chef's art is bundled, so it fills in
  // the card's class as well as the picture.
  const cls = key === undefined || name === null ? "" : `{{CHEFCLASS:${key}}}`
  const plate =
    key === undefined || name === null ? "" : `{{CHEF:${key}|${name}|${t.chefTitle(name)}}}`
  return (
    `<div class="card${cls}" data-f="${up ? "up" : "down"}">` +
    `<span class="cico">{{ICON:${row.name}|${row.icon ?? ""}}}</span>` +
    `<div class="cmeta"><div class="cname">${escaped(row.name)}</div>` +
    `<div class="cnum${end.length >= 9 ? " long" : ""}">${end}<i class="${up ? "up" : "down"}">${signed(row.delta)}</i>${badge(row)}</div>` +
    (name === null ? "" : `<div class="cchef">${escaped(name)}</div>`) +
    `</div>${plate}</div>`
  )
}

/** A specialty's rows under one nation, with that nation's sigil. */
function nations(items: readonly BagStatRow[], block: Block): string {
  const t = text.bagstat.report
  const buckets = new Map<string, BagStatRow[]>()
  for (const row of items) {
    const name = row.region === undefined ? t.otherRegion : text.bagstat.regions[row.region]
    const bucket = buckets.get(name) ?? []
    bucket.push(row)
    buckets.set(name, bucket)
  }
  const known = REGION_ORDER.map(region => text.bagstat.regions[region])
  const ordered = [
    ...known.filter(name => buckets.has(name)),
    ...[...buckets.keys()].filter(name => !known.includes(name)),
  ]
  return ordered
    .map(name => {
      const rows = buckets.get(name) ?? []
      const region = REGION_ORDER.find(region => text.bagstat.regions[region] === name)
      const sigil = region === undefined ? "" : `{{SIGIL:${region}|${name}}}`
      return (
        `<h4 class="csub${region === undefined ? "" : " has-ico"}" style="--cc:${block.cc}">` +
        `${sigil}${escaped(name)}<em>${t.kinds(rows.length)}</em></h4>` +
        `<div class="cgrid">${rows.map(card).join("")}</div>`
      )
    })
    .join("")
}

function section(tab: MaterialTab, items: readonly BagStatRow[]): string {
  const t = text.bagstat.report
  const block = TAB_BLOCKS[tab]
  const sorted = [...items].sort((x, y) => y.delta - x.delta)
  const head =
    `<div class="csec-h${block.secbg ? "" : " plain"}" ` +
    `style="--cc:${block.cc};--ccm:${block.ccm};--secbg:${block.secbg ? `{{SECBG:${block.secbg}}}` : "none"}">` +
    (block.art ? `{{ART:${block.art}|${t.art[block.art]}}}` : "") +
    `<span class="ctitle">${escaped(text.materials.tabs[tab])}</span>` +
    `<span class="ccnt">${t.kinds(items.length)}</span></div>`
  const body =
    tab === "specialty"
      ? nations(sorted, block)
      : `<div class="cgrid">${sorted.map(card).join("")}</div>`
  return `<section class="csec">${head}${body}</section>`
}

/** One of the overview band's two stars: the item that moved most, up or down. */
function star(row: BagStatRow | undefined, kind: "up" | "dn"): string {
  const t = text.bagstat.report
  const label = kind === "up" ? t.mostGained : t.mostSpent
  if (!row) {
    return (
      `<div class="star ${kind}"><div class="smeta"><div class="sk">${label}</div>` +
      `<div class="sn">${t.none}</div><div class="sv">0</div></div></div>`
    )
  }
  return (
    `<div class="star ${kind}"><span class="sico">{{ICON:${row.name}|${row.icon ?? ""}}}</span>` +
    `<div class="smeta">` +
    `<div class="sk">${label}</div><div class="sn">${escaped(row.name)}</div>` +
    `<div class="sv">${signed(row.delta)}<small>${t.now} ${grouped(row.end)}</small></div></div></div>`
  )
}

/** How many items each of the overview's top lists holds, or 0 while the span is too short for lists. */
function topListSize(spanMs: number): number {
  const day = 24 * 3_600_000
  if (spanMs >= 30 * day) return 15
  if (spanMs >= 14 * day) return 10
  if (spanMs >= 7 * day) return 5
  return 0
}

/** One of the overview band's top lists: the items that moved most, up or down. */
function topList(rows: readonly BagStatRow[], kind: "up" | "dn", count: number): string {
  const t = text.bagstat.report
  const label = kind === "up" ? t.mostGained : t.mostSpent
  const top = [...rows]
    .sort((x, y) => (kind === "up" ? y.delta - x.delta : x.delta - y.delta))
    .slice(0, count)
  const items = top.map(
    row =>
      `<li><span class="ti">{{ICON:${row.name}|${row.icon ?? ""}}}</span>` +
      `<span class="tn">${escaped(row.name)}</span><span class="tv">${signed(row.delta)}</span></li>`,
  )
  return (
    `<div class="top ${kind}"><div class="top-h"><span class="sk">${label}</span><em>TOP${count}</em></div>` +
    (items.length > 0 ? `<ol>${items.join("")}</ol>` : `<div class="top-none">${t.none}</div>`) +
    `</div>`
  )
}

function plaque(look: string, filter: string, label: string, count: number): string {
  const t = text.bagstat.report
  return (
    `<button class="stat ${look}" data-f="${filter}">` +
    `<span class="k">${label}</span><span class="v"><b>${count}</b><span class="unit">${t.unit}</span></span></button>`
  )
}

/** The report's HTML, the name it is written under and the day it ends on. */
export function buildReport({ rows, start, end, growth, font, hero }: ReportInput) {
  const t = text.bagstat.report
  // The report's own order: by key, so a tie in a block keeps the same row
  // first whatever the page's order was.
  const changed = rows
    .filter(row => row.delta !== 0)
    .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0))
  const endDate = new Date(end.takenAt)
  const date = day(endDate)

  const sections = REPORT_TABS.flatMap(tab => {
    const items = changed.filter(row => row.tab === tab)
    return items.length > 0 ? [section(tab, items)] : []
  })

  const materials = changed.filter(row => row.section !== "currency")
  const ups = materials.filter(row => row.delta > 0)
  const downs = materials.filter(row => row.delta < 0)
  const topUp = ups.reduce<BagStatRow | undefined>(
    (best, row) => (best === undefined || row.delta > best.delta ? row : best),
    undefined,
  )
  const topDown = downs.reduce<BagStatRow | undefined>(
    (best, row) => (best === undefined || row.delta < best.delta ? row : best),
    undefined,
  )
  const full = changed.filter(row => row.end >= CAP[row.section]).length
  const warn = changed.filter(
    row => row.end < CAP[row.section] && row.end >= CAP[row.section] * 0.95,
  ).length

  const style = REPORT_STYLE.replaceAll("{{HERO}}", `{{HERO:${hero}}}`).replaceAll(
    "{{FONT}}",
    fontStack(font),
  )
  const spanMs = end.takenAt - start.takenAt
  const longSpan = spanMs > 36 * 3_600_000
  const topSize = topListSize(spanMs)
  const topmeta =
    `<div class="topmeta"><p class="fhint">${t.from} ${stamp(start.takenAt)} · ${t.to} ${stamp(end.takenAt)} · ` +
    `${t.span} ${span(spanMs)}${longSpan ? t.gap : ""} · ${t.uid} ${end.uid ?? ""}</p></div>`
  const heroBlock =
    `<div class="hero"><div class="hframe"></div><div class="eyebrow">${t.eyebrow}</div>` +
    `<div class="head"><h1>${t.head}</h1><div class="orn"><i></i><b></b><i></i></div></div>` +
    `<div class="stats">${plaque("on", "all", t.all, changed.length)}` +
    `${plaque("up", "up", t.up, changed.filter(row => row.delta > 0).length)}` +
    `${plaque("down", "down", t.down, changed.filter(row => row.delta < 0).length)}` +
    `<div class="stat plain"><span class="k">${t.fullOrWarn}</span>` +
    `<span class="v"><b>${full + warn}</b><span class="unit">${t.unit}</span></span></div></div></div>`
  const overview =
    topSize > 0
      ? `<div class="tops">${topList(ups, "up", topSize)}${topList(downs, "dn", topSize)}</div>`
      : `<div class="stars">${star(topUp, "up")}${star(topDown, "dn")}</div>`
  const dash =
    `<div class="dash"><div class="dcol"><div class="dh"><b class="ev-h">{{BAG}}${t.starTitle}</b>` +
    `<span>${t.starNote}</span>` +
    `<button type="button" class="dh-note" aria-label="${escaped(t.topNote)}" data-tip="${escaped(t.topNote)}">!</button>` +
    `</div>${overview}</div>` +
    `${growth}</div>`
  const foot =
    `<div class="foot"><div class="brand"><i></i><b></b><i></i></div>` +
    `<div class="brandname">${t.brandName}</div><p class="fhint">${t.tabsNote}</p>` +
    `<p class="fhint">${t.pinNote}</p></div>`

  const html =
    `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${t.title(date)}</title><style>${style}</style>${REPORT_CARD_STYLE}</head><body>` +
    `<div class="wrap">${topmeta}${heroBlock}${dash}<div class="cwrap">${sections.join("")}</div>${foot}</div>` +
    `<div id="top" title="${t.backToTop}">&#9650;</div>` +
    `<script>${REPORT_SCRIPT}</script></body></html>`
  const tag = nameTag(start.takenAt, end.takenAt, end.uid)
  return { html, fileName: t.fileName(tag), tag }
}
