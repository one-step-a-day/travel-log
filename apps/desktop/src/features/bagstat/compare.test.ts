// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// The page's own entry point against the two snapshots of the real database:
// `bagstatRows` must classify every material, sort the rows, and keep every
// item that was used up (its key is only in the start's bag). The oracle test
// judges `sectionOf` item by item; this judges the page's wiring of it.

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { BagStatSection, UNSORTED } from "@/domain/bagstat"
import { MATERIAL_TABS, type MaterialTab } from "@/domain/names"
import {
  bagstatGroups,
  bagstatRows,
  bagstatTotals,
  groupCounts,
  showsDelta,
  visibleBagstatRows,
} from "./compare"

type Held = { takenAt: number; materials: Record<string, number> }
// The fixture is a snapshot export that is not part of this repository: point
// BAGSTAT_SNAPSHOTS at one to run these checks; without it the suite is skipped.
const path = process.env.BAGSTAT_SNAPSHOTS
const snapshots = (path === undefined ? {} : JSON.parse(readFileSync(path, "utf8"))) as Record<
  string,
  Held
>

/** The account keeps the bag as a Map; JSON holds it as an object. */
const asHeld = (held: Held) => ({ materials: new Map(Object.entries(held.materials)) })

const first = snapshots["1"]
const last = snapshots["18"]
const runnable = first !== undefined && last !== undefined

describe.skipIf(!runnable)("the bag statistics page over the real snapshots", () => {
  if (first === undefined || last === undefined) return
  it("reads both snapshots", () => {
    expect(first.takenAt).toBeLessThan(last.takenAt)
    expect(Object.keys(first.materials).length).toBeGreaterThan(1500)
    expect(Object.keys(last.materials).length).toBeGreaterThan(1500)
  })

  it("classifies everything the source tables can classify", () => {
    const rows = bagstatRows(asHeld(last), asHeld(first))
    expect(rows.length).toBeGreaterThan(1500)
    const unsorted = rows.filter(row => row.section === "unsorted")
    // The section a row lands in can be checked against the report this fork reproduces;
    // how many rows the tables leave unsorted cannot. That report prints a count of items
    // it knows by name yet cannot place, and its number for these two snapshots is 207.
    // Most of the rows left open here are among them: the game's own type text for them
    // (the gadget, firework, fish, bait and fishing-rod words, and their kin) is mapped by
    // neither source, so both reports file those under the same "other" heading. Only the
    // count is asserted, because that is the one number the two sides can be held to.
    // ★ The bound is a tripwire, not a target: a rule that stops matching shows up as a
    //   jump here. It is set at the report's own number so the port cannot be worse.
    expect(unsorted.length).toBeLessThanOrEqual(207)
  })

  it("files a changed item the way the report does", () => {
    const rows = bagstatRows(asHeld(last), asHeld(first))
    // The frost oil went 14 → 2000 across these two snapshots: the only changed row whose
    // section the tables had left open. It is the case that made the missing potion rule
    // visible. Without it the change vanished from the item section into the "other" heading.
    const frost = rows.find(row => row.key === "FrostingEssentialOil")
    expect(frost?.section).toBe("item")
    expect(frost?.start).toBe(14)
    expect(frost?.end).toBe(2000)
    expect(frost?.delta).toBe(1986)
  })

  it("keeps items the end snapshot no longer holds", () => {
    const rows = bagstatRows(asHeld(last), asHeld(first))
    // An item used up entirely is gone from the end's bag, shown as 0, and its
    // negative change must still count: dropping it would hide the spend.
    const usedUp = rows.filter(row => row.end === 0 && row.start > 0)
    expect(usedUp.length).toBeGreaterThan(0)
    expect(usedUp.every(row => row.delta === -row.start)).toBe(true)
  })

  it("sorts the rows and groups them the same way every run", () => {
    const once = bagstatRows(asHeld(last), asHeld(first)).map(row => `${row.section}/${row.name}`)
    const twice = bagstatRows(asHeld(last), asHeld(first)).map(row => `${row.section}/${row.name}`)
    expect(once).toEqual(twice)
  })

  it("puts the biggest gain first inside each block, when the page is a change report", () => {
    // The user reads a block top-down as "what went up most": the largest
    // increase must be the first card, not a row that happens to sort first by
    // name or rarity. Within a block a gain always sits above a loss.
    const rows = bagstatRows(asHeld(last), asHeld(first), { byChange: true })
    for (const group of bagstatGroups(rows)) {
      const before = group.rows.map(row => row.delta)
      const sorted = [...before].sort((x, y) => y - x)
      // Unchanged rows keep their own order at the end, so compare only the
      // changed ones: those must be in strictly descending movement.
      const changed = before.filter(delta => delta !== 0)
      const expected = sorted.filter(delta => delta !== 0)
      expect(changed).toEqual(expected)
      // And no unchanged row may stand above a changed one.
      const firstZero = before.indexOf(0)
      if (firstZero !== -1) {
        expect(before.slice(firstZero).every(delta => delta === 0)).toBe(true)
      }
    }
  })

  it("reads a plain inventory by rarity then name, ignoring the change", () => {
    // With 仅显示有变化 clear the page is the bag itself: every item, no change
    // to sort by. The user asked for these two views not to be mixed, so a block
    // must not open on "what went up most" when nothing was asked about changes.
    const rows = bagstatRows(asHeld(last), asHeld(first))
    for (const group of bagstatGroups(rows)) {
      const rarities = group.rows.map(row => row.rarity ?? 0)
      const descending = [...rarities].sort((x, y) => y - x)
      expect(rarities).toEqual(descending)
      // Equal rarity falls back to the name, so two runs agree.
      for (let i = 1; i < group.rows.length; i += 1) {
        const before = group.rows[i - 1]
        const after = group.rows[i]
        if (!before || !after) continue
        if ((before.rarity ?? 0) !== (after.rarity ?? 0)) continue
        expect(before.name.localeCompare(after.name, "zh")).toBeLessThanOrEqual(0)
      }
    }
    // And the change report and the inventory are genuinely two orders: if they
    // matched everywhere, the flag would be doing nothing.
    const inventory = rows.map(row => `${row.section}/${row.name}`)
    const report = bagstatRows(asHeld(last), asHeld(first), { byChange: true }).map(
      row => `${row.section}/${row.name}`,
    )
    expect(inventory).not.toEqual(report)
  })

  it("adds the groups up to the totals", () => {
    const rows = bagstatRows(asHeld(last), asHeld(first))
    const groups = bagstatGroups(rows)
    const totals = bagstatTotals(rows)
    expect(groups.flatMap(group => group.rows)).toHaveLength(rows.length)
    expect(groups.reduce((sum, group) => sum + group.net, 0)).toBe(totals.net)
    expect(groups.reduce((sum, group) => sum + group.up, 0)).toBe(totals.up)
    expect(groups.reduce((sum, group) => sum + group.down, 0)).toBe(totals.down)
  })

  it("counts each section's rows for the chips", () => {
    const rows = bagstatRows(asHeld(last), asHeld(first))
    const counts = groupCounts(rows)
    const total = [...counts.values()].reduce((sum, n) => sum + n, 0)
    expect(total).toBe(rows.length)
  })

  it("keeps every chip's count when one section is chosen", () => {
    // The page counts with the section left out, so pressing a chip shows what
    // that chip holds; counting the filtered rows would zero the others.
    const rows = bagstatRows(asHeld(last), asHeld(first))
    const all = groupCounts(visibleBagstatRows(rows, {}))
    // An empty section keeps its chip and shows 0; those are not counted here.
    const filled = [...all].filter(([, count]) => count > 0)
    expect(filled.length).toBeGreaterThan(1)
    for (const [section, count] of filled) {
      // `groupCounts` keys by section name; the filter takes the same key.
      const only = section as BagStatSection | typeof UNSORTED
      expect(visibleBagstatRows(rows, { section: only })).toHaveLength(count)
    }
    // The counts and the rows agree on the whole: no row falls outside a chip.
    expect(filled.reduce((sum, [, count]) => sum + count, 0)).toBe(rows.length)
  })

  it("files every row under one of the author's tabs as well", () => {
    // The other classification only regroups the same rows: none is lost, the
    // blocks come in the author's own tab order, and each tab's count is what
    // its chip would show.
    const rows = bagstatRows(asHeld(last), asHeld(first), { grouping: "tabs" })
    const counts = groupCounts(rows, "tabs")
    expect([...counts.keys()]).toEqual([...MATERIAL_TABS])
    expect([...counts.values()].reduce((sum, n) => sum + n, 0)).toBe(rows.length)
    for (const [tab, count] of counts) {
      expect(visibleBagstatRows(rows, { tab: tab as MaterialTab })).toHaveLength(count)
    }
    const groups = bagstatGroups(rows, "tabs")
    expect(groups.map(group => group.tab)).toEqual(
      MATERIAL_TABS.filter(tab => (counts.get(tab) ?? 0) > 0),
    )
    // No tab is split further: a block is the whole tab, whatever regions its rows have.
    expect(groups.every(group => group.region === undefined)).toBe(true)
    expect(groups.flatMap(group => group.rows)).toHaveLength(rows.length)
  })

  it("opens each tab's block on its biggest gain, as the sections do", () => {
    // A tab holds rows of several sections at once, some of them a specialty
    // with a region. The region must not hold a block's rows back from the
    // order a change report is read in.
    const rows = bagstatRows(asHeld(last), asHeld(first), { grouping: "tabs", byChange: true })
    for (const group of bagstatGroups(rows, "tabs")) {
      const before = group.rows.map(row => row.delta)
      const changed = before.filter(delta => delta !== 0)
      expect(changed).toEqual([...changed].sort((x, y) => y - x))
      const firstZero = before.indexOf(0)
      if (firstZero !== -1) {
        expect(before.slice(firstZero).every(delta => delta === 0)).toBe(true)
      }
    }
  })

  it("draws a change on a card only when the page was asked for changes", () => {
    // 全部 must be the bag itself: every item with the count it holds. The user
    // caught +100 / -14 mixed into that plain list, because a change was drawn
    // regardless of the box. Two separate conditions keep it out.
    const rows = bagstatRows(asHeld(last), asHeld(first))
    const moved = rows.find(row => row.delta !== 0)
    const still = rows.find(row => row.delta === 0)
    if (!moved || !still) throw new Error("the fixture must hold a moved and a still row")
    // Box clear: no figure, whatever the row did.
    expect(showsDelta(moved, false)).toBe(false)
    // Box ticked: a moved row draws its figure …
    expect(showsDelta(moved, true)).toBe(true)
    // … and one that did not move has nothing to draw.
    expect(showsDelta(still, true)).toBe(false)
    // 仅显示有变化 already drops unchanged rows, so under the box every card shown
    // carries a figure: the two views never disagree about what is on screen.
    const changed = visibleBagstatRows(rows, { onlyChanged: true })
    expect(changed.length).toBeGreaterThan(0)
    expect(changed.every(row => showsDelta(row, true))).toBe(true)
  })
})
