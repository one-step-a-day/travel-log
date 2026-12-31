// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import vm from "node:vm"
import { describe, expect, it } from "vitest"
import { buildBuckets, changeBars, type Mode, plotSeries, type Range } from "@/domain/trend"
import { text } from "@/i18n"
import { grouped, signed } from "./format"
import {
  decodeReportData,
  encodeReportData,
  PIN_SVG,
  type ReportLabels,
  type ReportPayload,
} from "./interactive"
import { REPORT_SCRIPT } from "./script"

const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0).getTime()
const NOW = at(2026, 12, 10, 9, 49)

const labels: ReportLabels = {
  count: text.materials.trendCount,
  latest: text.trend.latest,
  inRange: text.trend.inRange,
  maxPrefix: text.trend.max("\u0000").split("\u0000")[0] ?? "",
  rangeLabel: text.trend.range,
  ranges: {
    "7": text.trend.ranges[7],
    "30": text.trend.ranges[30],
    "90": text.trend.ranges[90],
    all: text.trend.ranges.all,
  },
  modes: { snapshot: text.trend.modes.snapshot, day: text.trend.modes.day },
  changeDay: text.trend.change.day,
  changeSnapshot: text.trend.change.snapshot,
  emptyRange: text.trend.emptyRange,
  empty: text.materials.trendEmpty,
  pin: text.materials.pin,
  unpin: text.materials.unpin,
  pinned: text.materials.pinned,
  close: text.materials.close,
  pinsFold: text.bagstat.report.pinsFold,
  pinsUnfold: text.bagstat.report.pinsUnfold,
  kindSuffix: text.materials.kinds("\u0000").split("\u0000").join(""),
  wan: text.number.units.tenThousand,
  yi: text.number.units.hundredMillion,
}

const SERIES_A: [number, number][] = [
  [at(2026, 9, 20, 8), 500],
  [at(2026, 11, 12, 9), 1200],
  [at(2026, 11, 15, 10), 1180],
  [at(2026, 11, 20, 12), 1_234_567],
  [at(2026, 12, 1, 9), 1_234_500],
  [at(2026, 12, 3, 9), 1_234_800],
  [at(2026, 12, 3, 9), 1_234_900],
  [at(2026, 12, 10, 8), 1_236_000],
]

function expectedBuckets(mode: Mode, range: Range, points = SERIES_A) {
  return buildBuckets(
    points.map((p, i) => ({ at: p[0], id: i, value: p[1] })),
    mode,
    range,
    NOW,
  )
}

function samplePayload(): ReportPayload {
  return {
    uid: 100000001,
    now: NOW,
    exports: 8,
    basis: text.materials.trendBasis("8", "2026-09-20"),
    initialPins: ["B", "Missing"],
    pinSvg: PIN_SVG,
    labels,
    items: {
      A: { name: "冒险家的经验", rarity: 2, end: 1_236_000, delta: 1_235_500, points: SERIES_A },
      B: { name: "精锻用魔矿", rarity: 3, end: 300, delta: -40, points: SERIES_A },
      C: { name: "无记录材料", rarity: 1, end: 50, delta: 5, points: [] },
      D: { name: "掉落素材", rarity: 4, end: 90, delta: -2, points: SERIES_A },
    },
  }
}

type Handler = (ev: Record<string, unknown>) => void

function camel(prop: string) {
  return prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
}

function parseStyle(style: Record<string, string>, css: string) {
  for (const rule of css.split(";")) {
    const colon = rule.indexOf(":")
    if (colon === -1) continue
    const key = rule.slice(0, colon).trim()
    if (key) style[camel(key)] = rule.slice(colon + 1).trim()
  }
}

class FakeEl {
  tagName: string
  className = ""
  attrs: Record<string, string> = {}
  style: Record<string, string> = {}
  hidden = false
  offsetWidth = 252
  offsetHeight = 120
  value = ""
  parentNode: FakeEl | null = null
  listeners: Record<string, Handler[]> = {}
  q: Record<string, unknown> = {}
  qAll: Record<string, FakeEl[]> = {}
  rect = { left: 0, top: 0, width: 600, height: 150, bottom: 150, right: 600 }
  byIdOwner: Map<string, FakeEl> | null = null
  private childIds: string[] = []
  private _innerHTML = ""
  classList: {
    add: (...names: string[]) => void
    remove: (...names: string[]) => void
    toggle: (name: string, force?: boolean) => boolean
    contains: (name: string) => boolean
  }

  constructor(tagName: string) {
    this.tagName = tagName
    this.classList = {
      add: (...names) => {
        const parts = this.className.split(/\s+/).filter(Boolean)
        for (const n of names) if (!parts.includes(n)) parts.push(n)
        this.className = parts.join(" ")
      },
      remove: (...names) => {
        this.className = this.className
          .split(/\s+/)
          .filter(p => p && !names.includes(p))
          .join(" ")
      },
      toggle: (name, force) => {
        const has = this.classList.contains(name)
        const next = force === undefined ? !has : force
        if (next) this.classList.add(name)
        else this.classList.remove(name)
        return next
      },
      contains: name => this.className.split(/\s+/).includes(name),
    }
  }

  get innerHTML() {
    return this._innerHTML
  }

  set innerHTML(value: string) {
    this._innerHTML = value
    if (this.byIdOwner) {
      for (const id of this.childIds) this.byIdOwner.delete(id)
      this.childIds = []
      const re = /<([a-zA-Z0-9]+)\b([^>]*\bid="([^"]+)"[^>]*)>/g
      for (const m of value.matchAll(re)) {
        const el = new FakeEl(m[1] ?? "div")
        el.byIdOwner = this.byIdOwner
        el.parentNode = this
        for (const a of (m[2] ?? "").matchAll(/([a-zA-Z-]+)(?:="([^"]*)")?/g)) {
          el.setAttribute(a[1] ?? "", a[2] ?? "")
        }
        const id = m[3] ?? ""
        this.byIdOwner.set(id, el)
        this.childIds.push(id)
      }
    }
  }

  setAttribute(name: string, value: string) {
    this.attrs[name] = String(value)
    if (name === "class") this.className = String(value)
    if (name === "style") parseStyle(this.style, String(value))
  }

  getAttribute(name: string) {
    if (name === "class") return this.className || null
    return this.attrs[name] ?? null
  }

  matches(sel: string) {
    if (sel.startsWith("[") && sel.endsWith("]")) {
      return this.getAttribute(sel.slice(1, -1)) !== null
    }
    if (sel.startsWith(".")) return this.classList.contains(sel.slice(1))
    if (sel.startsWith("#")) return this.attrs.id === sel.slice(1)
    return false
  }

  querySelector(sel: string) {
    return (this.q[sel] as FakeEl | null | undefined) ?? null
  }

  querySelectorAll(sel: string) {
    return this.qAll[sel] ?? []
  }

  getBoundingClientRect() {
    return this.rect
  }

  addEventListener(type: string, fn: Handler) {
    this.listeners[type] = [...(this.listeners[type] ?? []), fn]
  }
}

function emit(target: FakeEl, type: string, extra: Record<string, unknown> = {}) {
  const ev = {
    target,
    stopPropagation() {},
    preventDefault() {},
    ...extra,
  }
  for (const fn of target.listeners[type] ?? []) fn(ev)
}

function makeCard(key: string, delta: number, badge = false) {
  const card = new FakeEl("div")
  card.className = "card tile"
  card.setAttribute("data-k", key)
  card.setAttribute("data-f", delta > 0 ? "up" : "down")
  if (badge) card.setAttribute("data-b", "1")
  const ico = new FakeEl("span")
  ico.q.img = { outerHTML: `<img src="data:image/webp;base64,${key}">` }
  const pin = new FakeEl("button")
  pin.className = "cpin"
  card.q[".cico"] = ico
  card.q[".cpin"] = pin
  return { card, pin }
}

function runScript(payload: ReportPayload = samplePayload(), storageSeed?: Record<string, string>) {
  const byId = new Map<string, FakeEl>()
  const docListeners: Record<string, Handler[]> = {}
  const reg: Record<string, FakeEl[]> = {}
  const document = {
    body: new FakeEl("body"),
    querySelectorAll(sel: string) {
      return reg[sel] ?? []
    },
    getElementById(id: string) {
      return byId.get(id) ?? null
    },
    addEventListener(type: string, fn: Handler) {
      docListeners[type] = [...(docListeners[type] ?? []), fn]
    },
  }

  const a = makeCard("A", 10, true)
  const b = makeCard("B", -4)
  const c = makeCard("C", 5)
  const d = makeCard("D", -2, true)
  const allCards = [a.card, b.card, c.card, d.card]

  const branchA = new FakeEl("div")
  branchA.qAll = { ".card": [a.card, c.card] }
  const branchB = new FakeEl("div")
  branchB.qAll = { ".card": [b.card, d.card] }
  const sec1 = new FakeEl("section")
  sec1.qAll = { ".card": [a.card, c.card, b.card, d.card] }

  const btnAll = new FakeEl("button")
  btnAll.className = "stat on"
  btnAll.setAttribute("data-f", "all")
  const btnUp = new FakeEl("button")
  btnUp.className = "stat up"
  btnUp.setAttribute("data-f", "up")
  const btnDown = new FakeEl("button")
  btnDown.className = "stat down"
  btnDown.setAttribute("data-f", "down")
  const btnFull = new FakeEl("button")
  btnFull.className = "stat plain"
  btnFull.setAttribute("data-f", "full")

  reg[".card"] = allCards
  reg[".csec"] = [sec1]
  reg[".cbranch"] = [branchA, branchB]
  reg[".stats button"] = [btnAll, btnUp, btnDown, btnFull]

  const mk = (id: string) => {
    const el = new FakeEl("div")
    el.byIdOwner = byId
    byId.set(id, el)
    return el
  }
  mk("top")
  const tip = mk("rpt-tip")
  tip.hidden = true
  const mask = mk("rpt-mask")
  mask.hidden = true
  const modalBody = mk("rpt-modal-body")
  const dock = mk("rpt-pins")
  dock.hidden = true

  const store = new Map<string, string>(Object.entries(storageSeed ?? {}))
  const localStorage = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v))
    },
  }
  const windowObj = {
    innerWidth: 1280,
    innerHeight: 900,
    scrollY: 0,
    localStorage,
    addEventListener() {},
    scrollTo() {},
  }

  vm.runInNewContext(REPORT_SCRIPT, {
    document,
    window: windowObj,
    RPT_DATA: encodeReportData(payload),
    atob,
    TextDecoder,
  })

  return {
    document,
    a,
    b,
    c,
    d,
    branchA,
    branchB,
    sec1,
    btnAll,
    btnUp,
    btnDown,
    btnFull,
    tip,
    mask,
    modalBody,
    dock,
    store,
    pressKey(key: string) {
      for (const fn of docListeners.keydown ?? []) fn({ key })
    },
  }
}

const innerTarget = (attrs: Record<string, string>, value = "") => {
  const el = new FakeEl("button")
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  el.value = value
  return el
}

describe("the report's embedded script", () => {
  it("encodes UTF-8 names into plain base64 and decodes them back", () => {
    const payload = samplePayload()
    const encoded = encodeReportData(payload)
    expect(encoded).toMatch(/^[A-Za-z0-9+/=]+$/)
    expect(decodeReportData(encoded)).toEqual(payload)
  })

  it("keeps the script clear of the backend's placeholder syntax", () => {
    expect(REPORT_SCRIPT).not.toContain("{{")
    expect(REPORT_SCRIPT).not.toContain("${")
    expect(REPORT_SCRIPT.toLowerCase()).not.toContain("</script")
  })

  it("applies the plaque filter to cards, branches and sections", () => {
    const ctx = runScript()
    // Down plaque: only losses stay, so branch B (both losses) stays and branch A hides.
    emit(ctx.btnDown, "click")
    expect(ctx.btnDown.getAttribute("aria-pressed")).toBe("true")
    expect(ctx.btnAll.getAttribute("aria-pressed")).toBe("false")
    expect(ctx.b.card.classList.contains("hide")).toBe(false)
    expect(ctx.d.card.classList.contains("hide")).toBe(false)
    expect(ctx.a.card.classList.contains("hide")).toBe(true)
    expect(ctx.branchB.style.display).toBe("")
    expect(ctx.branchA.style.display).toBe("none")
    expect(ctx.sec1.style.display).toBe("")

    emit(ctx.btnUp, "click")
    expect(ctx.a.card.classList.contains("hide")).toBe(false)
    expect(ctx.branchA.style.display).toBe("")
    expect(ctx.branchB.style.display).toBe("none")

    // Full / warning plaque: only the two cards carrying a badge stay.
    emit(ctx.btnFull, "click")
    expect(ctx.btnFull.classList.contains("on")).toBe(true)
    expect(ctx.btnFull.getAttribute("aria-pressed")).toBe("true")
    expect(ctx.btnDown.getAttribute("aria-pressed")).toBe("false")
    expect(ctx.a.card.classList.contains("hide")).toBe(false)
    expect(ctx.d.card.classList.contains("hide")).toBe(false)
    expect(ctx.b.card.classList.contains("hide")).toBe(true)
    expect(ctx.c.card.classList.contains("hide")).toBe(true)
    expect(ctx.branchA.style.display).toBe("")
    expect(ctx.branchB.style.display).toBe("")

    emit(ctx.btnAll, "click")
    expect(ctx.branchA.style.display).toBe("")
    expect(ctx.branchB.style.display).toBe("")
    expect(ctx.a.card.classList.contains("hide")).toBe(false)
    expect(ctx.b.card.classList.contains("hide")).toBe(false)
  })

  it("starts from the app's pins, ignores pins of unlisted items and keeps the dock in sync", () => {
    const ctx = runScript()
    expect(ctx.a.card.classList.contains("pin")).toBe(false)
    expect(ctx.b.card.classList.contains("pin")).toBe(true)
    expect(ctx.dock.hidden).toBe(false)
    expect(ctx.document.body.classList.contains("rpt-has-dock")).toBe(true)
    expect(ctx.dock.innerHTML).toContain("精锻用魔矿")
    expect(ctx.dock.innerHTML).not.toContain("Missing")
    expect(ctx.dock.innerHTML).toContain('<img src="data:image/webp;base64,B">')

    emit(ctx.a.pin, "click")
    expect(ctx.a.card.classList.contains("pin")).toBe(true)
    expect(ctx.mask.hidden).toBe(true)
    expect(ctx.dock.innerHTML).toContain("冒险家的经验")
    expect(ctx.store.get("moongazer:rpt:pins:100000001")).toBe(JSON.stringify(["B", "A"]))

    emit(ctx.dock, "click", { target: innerTarget({ "data-unpin": "B" }) })
    expect(ctx.b.card.classList.contains("pin")).toBe(false)
    expect(ctx.dock.innerHTML).not.toContain("精锻用魔矿")
    expect(ctx.dock.hidden).toBe(false)

    emit(ctx.dock, "click", { target: innerTarget({ "data-fold": "1" }) })
    expect(ctx.dock.innerHTML).not.toContain("rpd-list")
    expect(ctx.dock.innerHTML).toContain('aria-expanded="false"')
    expect(ctx.document.body.classList.contains("rpt-has-dock")).toBe(false)
    emit(ctx.dock, "click", { target: innerTarget({ "data-fold": "1" }) })
    expect(ctx.dock.innerHTML).toContain("rpd-list")

    const again = runScript(samplePayload(), Object.fromEntries(ctx.store))
    expect(again.a.card.classList.contains("pin")).toBe(true)
    expect(again.b.card.classList.contains("pin")).toBe(false)

    emit(again.dock, "click", { target: innerTarget({ "data-unpin": "A" }) })
    expect(again.dock.hidden).toBe(true)
    expect(again.dock.innerHTML).toBe("")
  })

  it("scopes saved report pins to one report so another report keeps the app's pins", () => {
    const scoped = { ...samplePayload(), reportKey: "20261210-094946_20261211-111433_100000001" }
    const savedOld = { "moongazer:rpt:pins:100000001": JSON.stringify(["A"]) }
    const ctx = runScript(scoped, savedOld)
    // The old per-UID record is not read; the report starts from its own pins.
    expect(ctx.b.card.classList.contains("pin")).toBe(true)
    expect(ctx.a.card.classList.contains("pin")).toBe(false)
    emit(ctx.a.pin, "click")
    expect(ctx.store.get("moongazer:rpt:pins:20261210-094946_20261211-111433_100000001")).toBe(
      JSON.stringify(["B", "A"]),
    )
    expect(ctx.store.get("moongazer:rpt:pins:100000001")).toBe(JSON.stringify(["A"]))
  })

  it("opens the trend dialog on card click, matching the app's day buckets and plot", () => {
    const ctx = runScript()
    emit(ctx.a.card, "click")
    expect(ctx.mask.hidden).toBe(false)
    expect(ctx.document.body.style.overflow).toBe("hidden")
    const html = ctx.modalBody.innerHTML
    expect(html).toContain("冒险家的经验")
    expect(html).toContain('class="rseg-b on" data-mode="day"')
    expect(html).toContain('<option value="30" selected>30 天</option>')
    expect(html).toContain(text.trend.change.day)
    expect(html).not.toContain(text.trend.change.snapshot)
    expect(html).toContain(text.materials.trendBasis("8", "2026-09-20"))

    const buckets = expectedBuckets("day", 30)
    const plot = plotSeries(buckets)
    expect(html).toContain(`class="rct-line" d="${plot.line}"`)
    expect(html).toContain(`class="rct-area" d="${plot.area}"`)
    const strip = changeBars(buckets)
    expect(html).toContain(`${labels.maxPrefix}${signed(strip.gain)}`)
    const latest = buckets.at(-1)
    expect(latest).toBeDefined()
    if (!latest) return
    expect(html).toContain(grouped(latest.value))
    expect(html).toContain(labels.latest)
    expect(html).toContain(labels.inRange)
  })

  it("switches between 快照 and 日 and changes the range, matching the app's buckets", () => {
    const ctx = runScript()
    emit(ctx.a.card, "click")
    emit(ctx.modalBody, "click", { target: innerTarget({ "data-mode": "snapshot" }) })
    const snap30 = expectedBuckets("snapshot", 30)
    expect(ctx.modalBody.innerHTML).toContain(`class="rct-line" d="${plotSeries(snap30).line}"`)
    expect(ctx.modalBody.innerHTML).toContain(text.trend.change.snapshot)
    expect(ctx.modalBody.innerHTML).not.toContain(text.trend.change.day)

    for (const range of [7, 90, "all"] as const) {
      emit(ctx.modalBody, "change", {
        target: innerTarget({ id: "rmd-range" }, String(range)),
      })
      const expected = expectedBuckets("snapshot", range)
      expect(ctx.modalBody.innerHTML).toContain(`class="rct-line" d="${plotSeries(expected).line}"`)
      expect(ctx.modalBody.innerHTML).toContain(`<option value="${range}" selected>`)
    }

    emit(ctx.modalBody, "click", { target: innerTarget({ "data-mode": "day" }) })
    const dayAll = expectedBuckets("day", "all")
    expect(ctx.modalBody.innerHTML).toContain(`class="rct-line" d="${plotSeries(dayAll).line}"`)
  })

  it("tracks hover on the plot and change strip, showing that bucket and dimming other bars", () => {
    const ctx = runScript()
    emit(ctx.a.card, "click")
    const plotBox = innerTarget({ "data-plot": "1" })
    plotBox.rect = { left: 100, top: 0, width: 600, height: 150, bottom: 150, right: 700 }
    const buckets = expectedBuckets("day", 30)
    const targetIdx = buckets.findIndex(b => b.delta < 0)
    const hoverCol = targetIdx >= 0 ? targetIdx : 3
    emit(ctx.modalBody, "mousemove", {
      target: plotBox,
      clientX: 100 + (600 * (hoverCol + 0.5)) / buckets.length,
    })
    const sum = ctx.document.getElementById("rct-sum")
    const cross = ctx.document.getElementById("rct-cross")
    const bar = ctx.document.getElementById(`rct-bar-${hoverCol}`)
    const otherBar = ctx.document.getElementById(`rct-bar-${hoverCol === 0 ? 1 : 0}`)
    expect(sum?.innerHTML).not.toContain(labels.latest)
    expect(sum?.innerHTML).toContain(grouped(buckets[hoverCol]?.value ?? -1))
    expect(cross?.style.opacity).toBe("0.6")
    expect(bar?.style.opacity).not.toBe("0.4")

    emit(ctx.modalBody, "mouseout", { target: plotBox, relatedTarget: null })
    expect(cross?.style.opacity).toBe("0")
    expect(sum?.innerHTML).toContain(labels.latest)
    if (otherBar) expect(Number(otherBar.style.opacity)).toBeGreaterThan(0.4)
  })

  it("pins from the dialog, closes on Escape, backdrop and close button, and handles empty history", () => {
    const ctx = runScript()
    emit(ctx.b.card, "click")
    expect(ctx.mask.hidden).toBe(false)

    const pinMarkup = ctx.modalBody.innerHTML.match(
      /<button[^>]*id="rmd-pin"[^>]*>([\s\S]*?)<\/button>/,
    )?.[1]
    expect(pinMarkup).toContain(labels.unpin)
    emit(ctx.modalBody, "click", { target: innerTarget({ "data-pin-toggle": "B" }) })
    expect(ctx.b.card.classList.contains("pin")).toBe(false)
    expect(ctx.document.getElementById("rmd-pin")?.innerHTML).toContain(labels.pin)
    emit(ctx.modalBody, "click", { target: innerTarget({ "data-pin-toggle": "B" }) })
    expect(ctx.b.card.classList.contains("pin")).toBe(true)

    ctx.pressKey("Escape")
    expect(ctx.mask.hidden).toBe(true)
    expect(ctx.document.body.style.overflow).toBe("")

    emit(ctx.d.card, "click")
    emit(ctx.mask, "click", { target: ctx.mask })
    expect(ctx.mask.hidden).toBe(true)

    emit(ctx.d.card, "click")
    emit(ctx.modalBody, "click", { target: innerTarget({ "data-close": "1" }) })
    expect(ctx.mask.hidden).toBe(true)

    emit(ctx.c.card, "click")
    expect(ctx.mask.hidden).toBe(false)
    expect(ctx.modalBody.innerHTML).toContain(labels.empty)
    emit(ctx.modalBody, "click", { target: innerTarget({ "data-mode": "snapshot" }) })
    expect(ctx.modalBody.innerHTML).toContain(labels.empty)

    emit(ctx.dock, "click", { target: innerTarget({ "data-open": "B" }) })
    expect(ctx.mask.hidden).toBe(false)
    expect(ctx.modalBody.innerHTML).toContain("精锻用魔矿")
  })

  it("shows a 30-day trend tip on hover, a note when history is short, and hides it on leave", () => {
    const ctx = runScript()
    ctx.a.card.rect = { left: 200, top: 100, width: 100, height: 120, bottom: 220, right: 300 }
    emit(ctx.a.card, "mouseenter")
    expect(ctx.tip.hidden).toBe(false)
    expect(ctx.tip.innerHTML).toContain("冒险家的经验")
    expect(ctx.tip.innerHTML).toContain("rspark")
    const sparkBuckets = buildBuckets(
      SERIES_A.map((p, i) => ({ at: p[0], id: i, value: p[1] })),
      "day",
      30,
      NOW,
    )
    expect(ctx.tip.innerHTML).toContain(`d="${plotSeries(sparkBuckets).line}"`)
    expect(ctx.tip.style.left?.endsWith("px")).toBe(true)
    emit(ctx.a.card, "mouseleave")
    expect(ctx.tip.hidden).toBe(true)

    emit(ctx.c.card, "mouseenter")
    expect(ctx.tip.hidden).toBe(false)
    expect(ctx.tip.innerHTML).toContain(labels.empty)
    expect(ctx.tip.innerHTML).not.toContain("rspark")
  })

  it("does not break the report when RPT_DATA is absent", () => {
    const byId = new Map<string, FakeEl>()
    const top = new FakeEl("div")
    byId.set("top", top)
    const card = new FakeEl("div")
    card.setAttribute("data-f", "up")
    const sec = new FakeEl("section")
    sec.qAll = { ".card": [card] }
    const btn = new FakeEl("button")
    btn.setAttribute("data-f", "up")
    const reg: Record<string, FakeEl[]> = {
      ".card": [card],
      ".csec": [sec],
      ".cbranch": [],
      ".stats button": [btn],
    }
    const document = {
      body: new FakeEl("body"),
      querySelectorAll: (s: string) => reg[s] ?? [],
      getElementById: (id: string) => byId.get(id) ?? null,
      addEventListener() {},
    }
    vm.runInNewContext(REPORT_SCRIPT, {
      document,
      window: { addEventListener() {}, innerWidth: 1200, innerHeight: 800, scrollY: 0 },
      atob,
      TextDecoder,
    })
    emit(btn, "click")
    expect(btn.classList.contains("on")).toBe(true)
  })
})
