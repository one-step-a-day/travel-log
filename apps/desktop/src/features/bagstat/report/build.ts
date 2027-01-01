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
import { characterKeyByName, type MaterialTab } from "@/domain/names"
import { type BagStatRow, bagstatBranchGroups } from "@/features/bagstat/compare"
import type { Text } from "@/i18n"
import { zh } from "@/i18n/zh"
import {
  day,
  escapeHtml as escaped,
  grouped,
  nameTag,
  signed,
  span,
  placeholderArg as tpl,
  escapeUserHtml as user,
} from "./format"
import {
  encodeReportData,
  PIN_SVG,
  type ReportItemData,
  type ReportLabels,
  type ReportPayload,
} from "./interactive"
import { REPORT_SCRIPT } from "./script"
import { REPORT_CARD_STYLE, REPORT_STYLE } from "./style"
import { type Block, CAP, REPORT_TABS, TAB_BLOCKS } from "./tables"
import { REPORT_THEME_SCRIPT, REPORT_THEME_STYLE } from "./theme"

const text: Text = zh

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
  /** Kept full exports' counts for the items, powering trends inside the HTML. */
  history?: {
    /** GOOD key -> `[takenAt, count]` pairs, oldest first. */
    points: Readonly<Record<string, readonly (readonly [number, number])[]>>
    /** How many kept full exports were read. */
    exports: number
    /** The oldest of those exports' time. */
    since?: number
  }
  /** The app's followed keys; pins inside the report start from these. */
  pins?: readonly string[]
  /** Reference time for trend ranges; defaults to `end.takenAt`. */
  now?: number
}

/** The device's own fonts, which every stack ends in. */
const DEVICE_FONTS =
  'system-ui,"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC","Source Han Sans SC",sans-serif'

/** Bookmark colours for the report's 2.0 chapter tabs. */
const TAB_CLASS: Record<MaterialTab, string> = {
  currency: "t-gold",
  develop: "t-purple",
  specialty: "t-green",
  food: "t-coral",
  material: "t-brown",
  item: "t-teal",
  other: "t-slate",
}

/**
 * The Spine Runtimes license and copyright notice, carried in every report:
 * the header's live scene clips were rendered with the anniversary album's
 * Spine animations, which are played by the Spine Runtimes while recorded.
 */
const SPINE_LICENSE = `Spine Runtimes License Agreement
Last updated April 5, 2025. Replaces all prior versions.

Copyright (c) 2013-2025, Esoteric Software LLC

Integration of the Spine Runtimes into software or otherwise creating
derivative works of the Spine Runtimes is permitted under the terms and
conditions of Section 2 of the Spine Editor License Agreement:
http://esotericsoftware.com/spine-editor-license

Otherwise, it is permitted to integrate the Spine Runtimes into software
or otherwise create derivative works of the Spine Runtimes (collectively,
"Products"), provided that each user of the Products must obtain their own
Spine Editor license and redistribution of the Products in any form must
include this license and copyright notice.

THE SPINE RUNTIMES ARE PROVIDED BY ESOTERIC SOFTWARE LLC "AS IS" AND ANY
EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL ESOTERIC SOFTWARE LLC BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES,
BUSINESS INTERRUPTION, OR LOSS OF USE, DATA, OR PROFITS) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
THE SPINE RUNTIMES, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`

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
  return characterKeyByName(name) ?? keysByName.get(name)
}

/** 满 or 预警, by the item's own limit; none for a currency, which has none. */
function badge(row: BagStatRow): string {
  const t = text.bagstat.report
  const cap = CAP[row.section]
  if (cap >= 1_000_000_000) return ""
  if (row.end >= cap) return `<em class="bdg cap">${t.full}</em>`
  if (row.end >= cap * 0.95) return `<em class="bdg warn">${t.warn}</em>`
  return ""
}

function rarityOf(row: BagStatRow): number {
  const r = row.rarity
  return r !== undefined && r >= 1 && r <= 5 ? Math.round(r) : 1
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
  const cls = key === undefined || name === null ? "" : `{{CHEFCLASS:${tpl(key)}}}`
  const plate =
    key === undefined || name === null
      ? ""
      : `{{CHEF:${tpl(key)}|${tpl(name)}|${tpl(t.chefTitle(name))}}}`
  const rarity = rarityOf(row)
  const mark = badge(row)
  return (
    `<div class="card tile${cls}" data-f="${up ? "up" : "down"}"${mark === "" ? "" : ' data-b="1"'} data-k="${user(row.key)}">` +
    `<span class="cico r${rarity}">{{ICON:${tpl(row.name)}|${tpl(row.icon ?? "")}}}${mark}${plate}</span>` +
    `<span class="rstars" aria-hidden="true">${"★".repeat(rarity)}</span>` +
    `<div class="cmeta"><div class="cname">${user(row.name)}</div>` +
    `<div class="cnum${end.length >= 9 ? " long" : ""}">${end}<i class="${up ? "up" : "down"}">${signed(row.delta)}</i></div>` +
    (name === null ? "" : `<div class="cchef">${user(name)}</div>`) +
    `</div>` +
    `<button type="button" class="cpin" data-pin="${user(row.key)}" aria-label="${t.pinCard}" title="${t.pinCard}">${PIN_SVG}</button>` +
    `</div>`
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
      const sigil = region === undefined ? "" : `{{SIGIL:${tpl(region)}|${tpl(name)}}}`
      return (
        `<div class="cbranch" style="--n:${Math.min(9, Math.max(3, rows.length))}"><h4 class="csub${region === undefined ? "" : " has-ico"}" style="--cc:${block.cc}">` +
        `${sigil}${user(name)}<em>${t.kinds(rows.length)}</em></h4>` +
        `<div class="cgrid tiles">${rows.map(card).join("")}</div></div>`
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
    `<div class="csec-t"><div class="csec-row">` +
    `<span class="ctitle">${escaped(text.materials.tabs[tab])}</span>` +
    `<span class="ccnt">${t.kinds(items.length)}</span></div></div></div>`
  let body: string
  if (tab === "specialty") body = nations(sorted, block)
  else if (tab === "currency") body = `<div class="cgrid tiles">${sorted.map(card).join("")}</div>`
  else {
    body = bagstatBranchGroups(sorted, text.materials.noType)
      .map(
        group =>
          `<div class="cbranch" style="--n:${Math.min(9, Math.max(3, group.rows.length))}">` +
          `<h4 class="csub" style="--cc:${block.cc}">` +
          `${user(group.title ?? text.materials.noType)}<em>${t.kinds(group.rows.length)}</em></h4>` +
          `<div class="cgrid tiles">${group.rows.map(card).join("")}</div></div>`,
      )
      .join("")
  }
  return `<section class="csec">${head}${body}</section>`
}

/** One of the overview band's two stars: the item that moved most, up or down. */
function star(row: BagStatRow | undefined, kind: "up" | "dn"): string {
  const t = text.bagstat.report
  const label = kind === "up" ? t.mostGained : t.mostSpent
  if (!row) {
    return (
      `<div class="star ${kind} empty"><div class="smeta"><div class="sk">${label}</div>` +
      `<div class="sn">${t.none}</div><div class="sv">—</div></div></div>`
    )
  }
  return (
    `<div class="star ${kind}"><span class="sico">{{ICON:${tpl(row.name)}|${tpl(row.icon ?? "")}}}</span>` +
    `<div class="smeta">` +
    `<div class="sk">${label}</div><div class="sn">${user(row.name)}</div>` +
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
      `<li><span class="ti">{{ICON:${tpl(row.name)}|${tpl(row.icon ?? "")}}}</span>` +
      `<span class="tn">${user(row.name)}</span><span class="tv">${signed(row.delta)}</span></li>`,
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
    `<button class="stat ${look}" data-f="${filter}" aria-pressed="${filter === "all" ? "true" : "false"}">` +
    `<span class="k">${label}</span><span class="v"><b>${count}</b><span class="unit">${t.unit}</span></span></button>`
  )
}

/** Labels and templates of the embedded script, resolved when the report is built. */
function reportLabels(): ReportLabels {
  const t = text.bagstat.report
  const tt = text.trend
  const mt = text.materials
  return {
    count: mt.trendCount,
    latest: tt.latest,
    inRange: tt.inRange,
    maxPrefix: tt.max("\u0000").split("\u0000")[0] ?? "",
    rangeLabel: tt.range,
    ranges: { "7": tt.ranges[7], "30": tt.ranges[30], "90": tt.ranges[90], all: tt.ranges.all },
    modes: { snapshot: tt.modes.snapshot, day: tt.modes.day },
    changeDay: tt.change.day,
    changeSnapshot: tt.change.snapshot,
    emptyRange: tt.emptyRange,
    empty: mt.trendEmpty,
    pin: mt.pin,
    unpin: mt.unpin,
    pinned: mt.pinned,
    close: mt.close,
    pinsFold: t.pinsFold,
    pinsUnfold: t.pinsUnfold,
    kindSuffix: mt.kinds("\u0000").split("\u0000").join(""),
    wan: text.number.units.tenThousand,
    yi: text.number.units.hundredMillion,
  }
}

function reportPayload(
  changed: readonly BagStatRow[],
  end: { takenAt: number; uid: number | null },
  input: Pick<ReportInput, "history" | "pins" | "now">,
): ReportPayload {
  const items: Record<string, ReportItemData> = {}
  for (const row of changed) {
    items[row.key] = {
      name: row.name,
      rarity: rarityOf(row),
      end: row.end,
      delta: row.delta,
      points: (input.history?.points[row.key] ?? []).map(
        ([at, value]) => [at, value] as [number, number],
      ),
    }
  }
  const known = new Set(Object.keys(items))
  const initialPins: string[] = []
  for (const key of input.pins ?? []) {
    if (known.has(key) && !initialPins.includes(key)) initialPins.push(key)
  }
  const history = input.history
  const basis =
    history && history.exports > 0 && history.since !== undefined
      ? text.materials.trendBasis(grouped(history.exports), day(new Date(history.since)))
      : ""
  return {
    uid: end.uid,
    now: input.now ?? end.takenAt,
    exports: history?.exports ?? 0,
    basis,
    initialPins,
    pinSvg: PIN_SVG,
    labels: reportLabels(),
    items,
  }
}

/** The report's HTML, the name it is written under and the day it ends on. */
export function buildReport(input: ReportInput) {
  const { rows, start, end, growth, font, hero } = input
  const t = text.bagstat.report
  // The report's own order: by key, so a tie in a block keeps the same row
  // first whatever the page's order was.
  const changed = rows
    .filter(row => row.delta !== 0)
    .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0))
    // The page shows the UI's language; the report itself is always Chinese.
    .map(row => ({
      ...row,
      name: row.zhName ?? row.name,
      type: row.zhType ?? row.type,
    }))
  const endDate = new Date(end.takenAt)
  const date = day(endDate)
  const tag = nameTag(start.takenAt, end.takenAt, end.uid)

  const sectionBlocks: string[] = []
  const sectionTabs: MaterialTab[] = []
  for (const tab of REPORT_TABS) {
    const items = changed.filter(row => row.tab === tab)
    if (items.length === 0) continue
    const index = sectionBlocks.length
    sectionBlocks.push(
      `<span class="sec-anchor" id="sec-${index + 1}"></span>${section(tab, items)}`,
    )
    sectionTabs.push(tab)
  }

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

  const style = REPORT_STYLE.replaceAll("{{FONT}}", fontStack(font))
  const spanMs = end.takenAt - start.takenAt
  const longSpan = spanMs > 36 * 3_600_000
  const topSize = topListSize(spanMs)
  const clock = (ms: number) => {
    const d = new Date(ms)
    const two = (n: number) => String(n).padStart(2, "0")
    return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
  }
  const gapText = t.gap.replace(/^[（(]\s*/, "").replace(/\s*[）)]$/, "")
  const overviewMeta =
    `<div class="overview-meta">` +
    `<span class="om-date">${clock(start.takenAt)} — ${clock(end.takenAt)}</span>` +
    (end.uid === null
      ? ""
      : `<span class="om-dot">✦</span><span class="om-uid">${t.uid} ${end.uid}</span>`) +
    `<span class="om-pills">` +
    `<span class="om-pill">✦ ${escaped(span(spanMs))}</span>` +
    (longSpan
      ? `<span class="om-pill warn" title="${escaped(t.gap)}">${escaped(gapText)}</span>`
      : "") +
    `</span></div>`
  // The hero shows the chapter's live scene as a looped clip over its still
  // poster; the 2.0 cover keeps only the eyebrow and title, with the range,
  // UID and pills sitting on the paper overview bar below.
  const heroBlock =
    `<div class="hero" id="cover" style="background-image:url('{{HEROPOSTER:${hero}}}')">` +
    `<video class="hscene" autoplay loop muted playsinline preload="auto" src="{{HEROVID:${hero}}}"></video>` +
    `<div class="hframe"></div>` +
    `<div class="masthead"><div class="htitle">` +
    `<div class="eyebrow">${t.eyebrow}</div>` +
    `<h1>${t.head}</h1>` +
    `</div></div>` +
    `<button type="button" class="hero-fold" id="hero-fold" aria-controls="cover" aria-expanded="true" data-unfold="${escaped(t.unfoldCover)}">${escaped(t.foldCover)}</button>` +
    `</div>`
  const overviewLists =
    topSize > 0
      ? `<div class="tops">${topList(ups, "up", topSize)}${topList(downs, "dn", topSize)}</div>`
      : `<div class="stars">${star(topUp, "up")}${star(topDown, "dn")}</div>`
  const dash =
    `<div class="dash"><div class="dcol"><div class="dh"><b class="ev-h">{{BAG}}${t.starTitle}</b>` +
    `<span>${t.starNote}</span>` +
    `<button type="button" class="dh-note" aria-label="${escaped(t.topNote)}" data-tip="${escaped(t.topNote)}">!</button>` +
    `</div>${overviewLists}</div>` +
    `${growth}</div>`
  const stats =
    `<div class="stats">${plaque("on", "all", t.all, changed.length)}` +
    `${plaque("up", "up", t.up, changed.filter(row => row.delta > 0).length)}` +
    `${plaque("down", "down", t.down, changed.filter(row => row.delta < 0).length)}` +
    `${plaque("plain", "full", t.fullOrWarn, full + warn)}</div>`
  const overviewBlock =
    `<div class="overview" id="overview">` +
    `<div class="overview-head">${overviewMeta}</div>` +
    `${stats}${dash}</div>`
  const tabs =
    `<a class="book-tab t-overview active" href="#overview" data-tab="overview"><span class="bt">${escaped(t.overview)}</span></a>` +
    sectionTabs
      .map(
        (tab, index) =>
          `<a class="book-tab ${TAB_CLASS[tab]}" href="#sec-${index + 1}" data-tab="sec-${index + 1}"><span class="bt">${escaped(text.materials.tabs[tab])}</span></a>`,
      )
      .join("")
  const foot =
    `<div class="foot"><div class="brand"><i></i><b></b><i></i></div>` +
    `<p class="fhint">${t.capNote}</p>` +
    `<p class="fhint">${t.pinNote}</p></div>`

  const data64 = encodeReportData({
    ...reportPayload(changed, end, input),
    reportKey: tag,
  })
  const overlays =
    `<div class="rpt-tip" id="rpt-tip" hidden></div>` +
    `<div class="rpt-mask" id="rpt-mask" hidden>` +
    `<div class="rpt-dialog" role="dialog" aria-modal="true"><div id="rpt-modal-body"></div></div></div>` +
    `<div class="rpt-dock" id="rpt-pins" hidden></div>`
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
  const csp =
    "default-src 'none'; " +
    `script-src 'nonce-${nonce}'; ` +
    "style-src 'un" +
    "s" +
    "afe-inline'; img-src data:; media-src data:; font-src data:; " +
    "connect-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none'; " +
    "base-uri 'none'; form-action 'none'"
  const html =
    `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    `<title>${t.title(date)}</title><!--\n${SPINE_LICENSE}\n--><style>${style}</style>${REPORT_CARD_STYLE}` +
    `<style id="rpt-v2">${REPORT_THEME_STYLE}</style></head><body class="rpt-v2">` +
    `<div class="wrap">` +
    `${heroBlock}` +
    `<div class="journal-shell">` +
    `<aside class="book-rail" aria-label="${escaped(t.overview)}"><nav class="book-tabs"><span class="book-ind" aria-hidden="true"></span>${tabs}</nav></aside>` +
    `<main class="journal-page">` +
    `<i class="pc tl"></i><i class="pc tr"></i><i class="pc bl"></i><i class="pc br"></i>` +
    `<div class="page-inner">${overviewBlock}` +
    `<div class="cwrap">${sectionBlocks.join("")}</div>` +
    `${foot}</div></main></div>` +
    `</div>` +
    `<div id="top" title="${t.backToTop}">&#9650;</div>` +
    `${overlays}<script nonce="${nonce}">var RPT_DATA="${data64}";</script>` +
    `<script nonce="${nonce}">${REPORT_SCRIPT}</script>` +
    `<script nonce="${nonce}">${REPORT_THEME_SCRIPT}</script></body></html>`
  return { html, fileName: t.fileName(tag), tag }
}
