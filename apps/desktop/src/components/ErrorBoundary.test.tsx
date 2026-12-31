// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Activity, act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { text } from "@/i18n"
import type { Route } from "@/lib/route"

const reportUiError = vi.hoisted(() => vi.fn())
vi.mock("@/lib/backend/uiErrors", () => ({ reportUiError }))
vi.mock("@heroui/react", () => ({ Button: () => null }))

import { ErrorBoundary } from "./ErrorBoundary"

/** As much of the DOM as React needs to draw into. */
class FakeNode {
  readonly nodeType: number = 1
  readonly namespaceURI = "http://www.w3.org/1999/xhtml"
  readonly style = { setProperty() {} }
  readonly nodeName: string
  readonly tagName: string
  readonly ownerDocument: unknown
  nodeValue = ""
  parentNode: FakeNode | null = null
  childNodes: FakeNode[] = []
  constructor(nodeName: string, ownerDocument: unknown) {
    this.nodeName = nodeName
    this.tagName = nodeName
    this.ownerDocument = ownerDocument
  }
  get textContent(): string {
    return this.nodeValue + this.childNodes.map(node => node.textContent).join("")
  }
  set textContent(value: string) {
    this.childNodes = []
    this.nodeValue = value
  }
  insertBefore(node: FakeNode, before: FakeNode | null) {
    node.parentNode?.removeChild(node)
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length
    this.childNodes.splice(at, 0, node)
    node.parentNode = this
  }
  appendChild(node: FakeNode) {
    this.insertBefore(node, null)
  }
  removeChild(node: FakeNode) {
    this.childNodes = this.childNodes.filter(child => child !== node)
    node.parentNode = null
  }
  setAttribute() {}
  removeAttribute() {}
  addEventListener() {}
}

let page: FakeNode
let root: ReturnType<typeof createRoot>
/** How often the page was drawn, and whether that fails. */
let drawn = 0
let broken = true

function Page() {
  drawn++
  if (broken) throw new Error("made up")
  return "the page"
}

/** The page as AppShell has it: shown at `at`, or kept hidden while the user is on another. */
async function show(at?: Route) {
  await act(() =>
    root.render(
      <ErrorBoundary at={at}>
        <Activity mode={at ? "visible" : "hidden"}>
          <Page />
        </Activity>
      </ErrorBoundary>,
    ),
  )
}

const failed = () => page.textContent.includes(text.failed.title)
const at = (param?: string): Route => ({ page: "characters", param })

beforeEach(() => {
  const document = {
    nodeType: 9,
    addEventListener() {},
    createElement: (name: string) => new FakeNode(name, document),
    createElementNS: (_: string, name: string) => new FakeNode(name, document),
    createTextNode(value: string) {
      const node = new FakeNode("#text", document)
      node.nodeValue = value
      return node
    },
  }
  vi.stubGlobal("window", { document, HTMLIFrameElement: class {} })
  vi.stubGlobal("document", document)
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  // React writes what a boundary caught to the console.
  vi.spyOn(console, "error").mockReturnValue()
  reportUiError.mockReset()
  broken = true
  page = new FakeNode("DIV", document)
  root = createRoot(page as unknown as Element)
})

afterEach(async () => {
  await act(() => root.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("the error boundary", () => {
  it("shows that the page failed, and reports the error once", async () => {
    await show(at("a"))
    expect(failed()).toBe(true)
    expect(reportUiError).toHaveBeenCalledTimes(1)
    expect(reportUiError.mock.calls[0]?.[0]).toEqual(new Error("made up"))
  })

  it("draws the page again at another place of it", async () => {
    await show(at("a"))
    broken = false
    await show(at())
    expect(page.textContent).toBe("the page")
    expect(reportUiError).toHaveBeenCalledTimes(1)
  })

  it("draws it again when the user comes back, not while they are away", async () => {
    await show(at("a"))
    broken = false
    await show()
    await show()
    expect(failed()).toBe(true)
    await show(at("a"))
    expect(page.textContent).toBe("the page")
  })

  it("tries once a place, and stays where it fails again", async () => {
    const place = at("a")
    await show(place)
    const once = drawn
    await show(place)
    expect(drawn).toBe(once)
    await show(at("b"))
    expect(failed()).toBe(true)
    expect(reportUiError).toHaveBeenCalledTimes(2)
    await show()
    expect(reportUiError).toHaveBeenCalledTimes(2)
    await show(at("b"))
    expect(failed()).toBe(true)
    expect(reportUiError).toHaveBeenCalledTimes(3)
  })
})
