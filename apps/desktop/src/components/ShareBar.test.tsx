// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { ShareBar, ShareLegend, shareParts } from "./ShareBar"

const SHARES = [
  { key: "base", amount: 200 },
  { key: "atk", amount: 500 },
  { key: "enerRech_", amount: 0.1 },
  { key: "sets", amount: 100 },
  { key: "elemental", amount: 199.9 },
] as const

describe("shareParts", () => {
  it("puts the parts in one order and leaves out what is too small to see", () => {
    const parts = shareParts(SHARES, "HuTao")
    expect(parts.map(({ key }) => key)).toEqual(["base", "atk", "elemental", "sets"])
    expect(parts[1]?.share).toBeCloseTo(0.5)
  })

  it("has none for a number that is 0", () => {
    expect(shareParts([{ key: "base", amount: 0 }], "HuTao")).toEqual([])
  })
})

describe("ShareBar", () => {
  it("tells screen readers each part's name, amount and share", () => {
    const parts = shareParts(SHARES, "HuTao")
    const html = renderToStaticMarkup(<ShareBar parts={parts} label="All" amountText={String} />)
    expect(html).toContain('<ul aria-label="All"')
    expect(html).toMatch(/sr-only">[^<]* 500[^<]*50\.0%</)
    expect(html).not.toContain(">50%<")
  })

  it("names a part of two bars once", () => {
    const parts = shareParts(SHARES, "HuTao")
    const html = renderToStaticMarkup(<ShareLegend parts={[...parts, ...parts]} />)
    expect(html.match(/--stat-atk/g)).toHaveLength(1)
  })

  it("never says a part that is there is 0%", () => {
    const shares = [{ key: "base", amount: 997 } as const, { key: "atk", amount: 3 } as const]
    const parts = shareParts(shares, "HuTao")
    expect(renderToStaticMarkup(<ShareLegend parts={parts} showShares />)).toContain("&lt;1%")
  })
})
