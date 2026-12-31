// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { UNSORTED } from "@/domain/bagstat"
import { text } from "@/i18n"
import { BagStatCard } from "./BagStatCard"
import { fontOptions } from "./BagStatPage"
import type { BagStatRow } from "./compare"
import { MOST_USED_FONT, resolveFont, SYSTEM_FONT } from "./fontUsage"
import { spanOptions } from "./spanRows"

const t = text.bagstat
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2026, 11, day, hour, minute, second).getTime()

// The weekday a day of the fixtures falls on, as the page writes it: the list
// runs Monday to Sunday, so Wednesday is its third.
const weekday = (index: number) => t.weekday(text.planner.weekdays[index] ?? "")
const WEDNESDAY = weekday(2)
const TUESDAY = weekday(1)

// Newest first, as the account's snapshots are listed.
const rows = spanOptions([
  { id: 3, takenAt: at(9, 13, 0, 7) },
  { id: 2, takenAt: at(9, 11, 45, 46) },
  { id: 1, takenAt: at(8, 10, 16, 12) },
])

describe("the span selects' rows", () => {
  it("write a day's date and weekday once, as the heading its rows sit under", () => {
    expect(rows.map(row => row.group)).toEqual([
      `2026-12-09 ${WEDNESDAY}`,
      `2026-12-09 ${WEDNESDAY}`,
      `2026-12-08 ${TUESDAY}`,
    ])
  })

  it("leave a row its time alone, to the second", () => {
    expect(rows.map(row => row.label)).toEqual(["13:00:07", "11:45:46", "10:16:12"])
  })

  it("keep the whole date and time for the frame, which has no heading", () => {
    expect(rows.map(row => row.frame)).toEqual([
      `2026-12-09 ${WEDNESDAY} 13:00:07`,
      `2026-12-09 ${WEDNESDAY} 11:45:46`,
      `2026-12-08 ${TUESDAY} 10:16:12`,
    ])
  })

  it("still mark which of its day a row is", () => {
    expect(rows.map(row => row.badge)).toEqual([t.lastOfDay, t.firstOfDay, t.onlyOfDay])
  })
})

describe("the font picker's rows", () => {
  it("put the device's own fonts and most-used first, then the installed families under one heading", () => {
    const rows = fontOptions(["Arial", "Consolas"], "system")
    expect(rows.map(row => row.label)).toEqual([
      t.report.fontSystem,
      t.report.fontMostUsed,
      "Arial",
      "Consolas",
    ])
    expect(rows.map(row => row.group)).toEqual([
      undefined,
      undefined,
      t.report.fontInstalled(2),
      t.report.fontInstalled(2),
    ])
    // Without any history most-used points at the device's own fonts.
    expect(rows[1]?.hint).toBe(t.report.fontSystem)
    expect(rows[1]?.frame).toBe(t.report.fontMostUsedFrame(t.report.fontSystem))
  })

  it("name the family most-used points at, and resolve it to that family", () => {
    const uses = { Arial: 2, Consolas: 5 }
    const rows = fontOptions(["Arial", "Consolas"], MOST_USED_FONT, uses)
    expect(rows[1]?.hint).toBe("Consolas")
    expect(rows[1]?.frame).toBe(t.report.fontMostUsedFrame("Consolas"))
    expect(resolveFont(MOST_USED_FONT, uses, ["Arial", "Consolas"])).toBe("Consolas")
  })

  it("keep showing a picked family the list no longer holds", () => {
    const rows = fontOptions(["Arial"], "SimSun")
    expect(rows.map(row => row.label)).toEqual([
      t.report.fontSystem,
      t.report.fontMostUsed,
      "SimSun",
      "Arial",
    ])
    expect(rows.map(row => row.value)).toEqual(["system", "most-used", "SimSun", "Arial"])
  })

  it("list only the device's own fonts and most-used until the installed list arrives", () => {
    expect(fontOptions(null, "system").map(row => row.label)).toEqual([
      t.report.fontSystem,
      t.report.fontMostUsed,
    ])
  })
})

describe("the most-used font", () => {
  it("falls back to the device's own without history or when the family is gone", () => {
    expect(resolveFont(MOST_USED_FONT, {}, ["Arial"])).toBe(SYSTEM_FONT)
    expect(resolveFont(MOST_USED_FONT, { Consolas: 4 }, ["Arial"])).toBe(SYSTEM_FONT)
    expect(resolveFont(MOST_USED_FONT, { Consolas: 4, Arial: 1 }, ["Arial"])).toBe("Arial")
    expect(resolveFont(MOST_USED_FONT, { Arial: 1 }, null)).toBe("Arial")
  })

  it("leaves concrete choices as they are", () => {
    expect(resolveFont("Arial", { Consolas: 5 }, ["Arial"])).toBe("Arial")
    expect(resolveFont(SYSTEM_FONT, { Arial: 5 }, ["Arial"])).toBe(SYSTEM_FONT)
  })

  it("breaks ties the same way every run, preferring the device's own", () => {
    expect(resolveFont(MOST_USED_FONT, { Consolas: 2, Arial: 2 }, ["Arial", "Consolas"])).toBe(
      "Arial",
    )
    expect(resolveFont(MOST_USED_FONT, { Arial: 2, system: 2 }, ["Arial"])).toBe(SYSTEM_FONT)
    expect(resolveFont(MOST_USED_FONT, { system: 2, Arial: 2 }, ["Arial"])).toBe(SYSTEM_FONT)
  })
})

describe("the bag statistics card", () => {
  const row: BagStatRow = {
    key: "TestItem",
    name: "Test item",
    rarity: 4,
    section: UNSORTED,
    tab: "develop",
    start: 10,
    end: 20,
    delta: 10,
  }
  const noop = () => {}

  it("draws a square tile with the name under the icon and the span's change beside the count", () => {
    const html = renderToStaticMarkup(
      <BagStatCard row={row} pinned={false} onOpen={noop} onPin={noop} />,
    )
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain("aspect-square")
    expect(html.indexOf("aspect-square")).toBeLessThan(html.indexOf("Test item"))
    expect(html).toContain("20")
    expect(html).toContain("+10")
  })

  it("draws a change whenever one happened and leaves a still row's count alone", () => {
    const still = renderToStaticMarkup(
      <BagStatCard
        row={{ ...row, start: 20, delta: 0 }}
        pinned={false}
        onOpen={noop}
        onPin={noop}
      />,
    )
    expect(still).not.toContain("+")
    expect(still).toContain("20")
  })

  it("shows its pin state, and omits the pin when no UID keeps one", () => {
    const pinnedHtml = renderToStaticMarkup(
      <BagStatCard row={row} pinned onOpen={noop} onPin={noop} />,
    )
    expect(pinnedHtml).toContain('aria-pressed="true"')
    expect(pinnedHtml).toContain(`aria-label="${text.materials.unpin}"`)

    const unpinnedHtml = renderToStaticMarkup(
      <BagStatCard row={row} pinned={false} onOpen={noop} onPin={noop} />,
    )
    expect(unpinnedHtml).toContain('aria-pressed="false"')
    expect(unpinnedHtml).toContain(`aria-label="${text.materials.pin}"`)

    const noPinHtml = renderToStaticMarkup(
      <BagStatCard row={row} pinned={null} onOpen={noop} onPin={noop} />,
    )
    expect(noPinHtml).not.toContain("aria-pressed")
  })
})
