// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const invoke = vi.hoisted(() => vi.fn())
vi.mock("@tauri-apps/api/core", () => ({ invoke }))

/** A window that takes events, and what it did not handle itself. */
let page: EventTarget
const unhandled = vi.fn()

beforeEach(async () => {
  page = new EventTarget()
  vi.stubGlobal("window", page)
  vi.resetModules()
  invoke.mockReset().mockResolvedValue(null)
  process.on("unhandledRejection", unhandled)
  await import("./uiErrors")
})

afterEach(() => {
  process.off("unhandledRejection", unhandled)
  vi.unstubAllGlobals()
})

const thrown = (error: unknown) => page.dispatchEvent(Object.assign(new Event("error"), { error }))
const rejected = (reason: unknown) =>
  page.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }))

describe("errors nothing handles", () => {
  it("go to the Rust side with their stack", () => {
    const error = new TypeError("made up")
    error.stack = "TypeError: made up\n    at a (http://tauri.localhost/assets/index-a.js:1:2)"
    thrown(error)
    rejected(error)
    const sent = ["report_ui_error", { message: "TypeError: made up", stack: error.stack }]
    expect(invoke.mock.calls).toEqual([sent, sent])
  })

  it("need not be errors", () => {
    rejected("made up")
    rejected(undefined)
    expect(invoke.mock.calls.map(([, told]) => told)).toEqual([
      { message: "made up", stack: "" },
      { message: "undefined", stack: "" },
    ])
  })

  it("are not the browser's own notes", () => {
    thrown(undefined)
    expect(invoke).not.toHaveBeenCalled()
  })

  it("cause no others when they cannot be told", async () => {
    invoke.mockRejectedValue(new Error("no Rust side"))
    thrown(new Error("made up"))
    invoke.mockImplementationOnce(() => {
      throw new Error("no Rust side at all")
    })
    thrown(new Error("made up"))
    rejected({
      toString() {
        throw new Error("no text either")
      },
    })
    await new Promise(resolve => setTimeout(resolve))
    expect(invoke).toHaveBeenCalledTimes(2)
    expect(unhandled).not.toHaveBeenCalled()
  })
})
