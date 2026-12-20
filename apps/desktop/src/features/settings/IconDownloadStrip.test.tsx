// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { IconDownloadBar } from "./IconDownloadStrip"

describe("IconDownloadBar", () => {
  it("shows the counts, the share done and a bar while icons download", () => {
    const html = renderToStaticMarkup(
      <IconDownloadBar progress={{ total: 8000, done: 4000, failed: 0, running: true }} />,
    )
    expect(html).toContain('role="status"')
    expect(html).toContain("4,000 / 8,000")
    expect(html).toContain("50%")
    expect(html).toContain("width:50%")
    expect(html).toContain("text-(--info)")
  })

  it("rounds the share down, so 100% only shows when done", () => {
    const html = renderToStaticMarkup(
      <IconDownloadBar progress={{ total: 8000, done: 7999, failed: 0, running: true }} />,
    )
    expect(html).toContain("99%")
    expect(html).not.toContain("100%")
  })
})
