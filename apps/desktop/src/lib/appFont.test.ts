// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import indexCss from "@/index.css?raw"
import {
  APP_FONT_DEFAULT,
  APP_FONT_SYSTEM,
  appFontChoices,
  appFontPreviewStack,
  appFontStack,
  applyAppFontTo,
  BUILTIN_FONT_STACK,
  DEVICE_FONT_STACK,
  loadAppFont,
} from "./appFont"

const labels = {
  defaultLabel: "App default",
  systemLabel: "Device default",
  installedLabel: (count: number) => `Installed (${count})`,
}

describe("the interface font's stack", () => {
  it("leaves the app's own default to the stylesheet and uses the OS stack for device default", () => {
    expect(appFontStack(APP_FONT_DEFAULT)).toBeNull()
    expect(appFontStack(APP_FONT_SYSTEM)).toBe(DEVICE_FONT_STACK)
  })

  it("puts a chosen family first with the device stack behind it for missing glyphs", () => {
    expect(appFontStack("Consolas")).toBe(`"Consolas",${DEVICE_FONT_STACK}`)
    expect(appFontStack("LXGW WenKai")).toBe(`"LXGW WenKai",${DEVICE_FONT_STACK}`)
  })

  it("strips characters that could break out of a quoted CSS family name", () => {
    expect(appFontStack('Ev"il;{}\\<>  Font')).toBe(`"Evil Font",${DEVICE_FONT_STACK}`)
    expect(appFontStack('"";;{}')).toBe(DEVICE_FONT_STACK)
  })

  it("previews the default row in the built-in face, never the currently applied override", () => {
    expect(appFontPreviewStack(APP_FONT_DEFAULT)).toBe(BUILTIN_FONT_STACK)
    expect(appFontPreviewStack(APP_FONT_SYSTEM)).toBe(DEVICE_FONT_STACK)
    expect(appFontPreviewStack("Arial")).toBe(`"Arial",${DEVICE_FONT_STACK}`)
  })

  it("sets or removes --font-sans on the given element", () => {
    const vars = new Map<string, string>()
    const fake = {
      style: {
        setProperty: (key: string, value: string) => vars.set(key, value),
        removeProperty: (key: string) => vars.delete(key),
      },
    } as unknown as HTMLElement
    applyAppFontTo(fake, "KaiTi")
    expect(vars.get("--font-sans")).toBe(`"KaiTi",${DEVICE_FONT_STACK}`)
    applyAppFontTo(fake, APP_FONT_DEFAULT)
    expect(vars.has("--font-sans")).toBe(false)
  })

  it("falls back to default when storage is unavailable, as in a test runner", () => {
    expect(loadAppFont()).toBe(APP_FONT_DEFAULT)
  })

  it("disables synthetic bold on body, as the report does for heavy single-weight fonts", () => {
    const css = indexCss.replace(/\/\*[\s\S]*?\*\//g, "")
    const body = css.match(/body\s*\{([^}]*)\}/)
    expect(body?.[1]).toContain("font-synthesis-weight: none")
  })
})

describe("the interface font's picker rows", () => {
  it("lists app default and device default without the report's most-used choice", () => {
    const rows = appFontChoices(["Arial", "Consolas"], APP_FONT_DEFAULT, labels)
    expect(rows.map(row => row.value)).toEqual([
      APP_FONT_DEFAULT,
      APP_FONT_SYSTEM,
      "Arial",
      "Consolas",
    ])
    expect(rows.map(row => row.label)).toEqual([
      "App default",
      "Device default",
      "Arial",
      "Consolas",
    ])
    expect(rows.map(row => row.group)).toEqual([
      undefined,
      undefined,
      "Installed (2)",
      "Installed (2)",
    ])
    expect(rows.some(row => row.value === "most-used")).toBe(false)
  })

  it("keeps showing a picked family the installed list no longer holds", () => {
    const rows = appFontChoices(["Arial"], "SimSun", labels)
    expect(rows.map(row => row.value)).toEqual([
      APP_FONT_DEFAULT,
      APP_FONT_SYSTEM,
      "SimSun",
      "Arial",
    ])
    expect(rows[2]?.group).toBeUndefined()
  })

  it("lists only the two defaults until the installed list arrives", () => {
    expect(appFontChoices(null, APP_FONT_SYSTEM, labels).map(row => row.value)).toEqual([
      APP_FONT_DEFAULT,
      APP_FONT_SYSTEM,
    ])
  })
})
