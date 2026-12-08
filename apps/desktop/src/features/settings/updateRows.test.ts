// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it, vi } from "vitest"
import { checkUpdate } from "@/lib/backend"
import { useUpdateStore } from "@/stores/updateStore"

vi.mock("@/lib/backend", async original => ({
  ...(await original<typeof import("@/lib/backend")>()),
  checkUpdate: vi.fn(),
}))

describe("update sources", () => {
  it("checks the route picked, whatever the interface language", async () => {
    useUpdateStore.setState({ route: "auto", status: "idle" })
    vi.mocked(checkUpdate).mockResolvedValueOnce(null)
    await useUpdateStore.getState().check()
    expect(checkUpdate).toHaveBeenLastCalledWith("auto")
    expect(useUpdateStore.getState().status).toBe("upToDate")
  })
})

describe("update route", () => {
  it("drops a failed check when the route changes, since it was on the other route", () => {
    useUpdateStore.setState({ status: "error", failed: "check", error: "timed out" })
    useUpdateStore.getState().setRoute("github")
    expect(useUpdateStore.getState()).toMatchObject({
      route: "github",
      status: "idle",
      error: null,
    })
    useUpdateStore.setState({ status: "error", failed: "download", error: "403" })
    useUpdateStore.getState().setRoute("cnb")
    expect(useUpdateStore.getState()).toMatchObject({
      route: "cnb",
      status: "error",
      failed: "download",
    })
  })

  it("keeps a failure when the route picked is the one it was on", () => {
    useUpdateStore.setState({
      route: "github",
      status: "error",
      failed: "check",
      error: "timed out",
    })
    useUpdateStore.getState().setRoute("github")
    expect(useUpdateStore.getState()).toMatchObject({ status: "error", error: "timed out" })
  })

  it.each([
    ["idle", "idle"],
    ["upToDate", "upToDate"],
    ["error", "idle"],
  ] as const)(
    "does not show a failure from a route left during the check (from %s)",
    async (from, to) => {
      useUpdateStore.setState({
        route: "github",
        status: from,
        failed: from === "error" ? "check" : null,
        error: null,
      })
      let fail = (_: unknown) => {}
      vi.mocked(checkUpdate).mockReturnValueOnce(
        new Promise((_, reject) => {
          fail = reject
        }),
      )
      const checking = useUpdateStore.getState().check()
      useUpdateStore.getState().setRoute("cnb")
      fail(new Error("timed out"))
      await checking
      expect(useUpdateStore.getState()).toMatchObject({ status: to, failed: null, error: null })
    },
  )

  it("keeps the earlier failure when an automatic check fails too", async () => {
    useUpdateStore.setState({
      route: "github",
      status: "error",
      failed: "check",
      error: "timed out",
    })
    vi.mocked(checkUpdate).mockRejectedValueOnce(new Error("refused"))
    await useUpdateStore.getState().check(false)
    expect(useUpdateStore.getState()).toMatchObject({
      status: "error",
      failed: "check",
      error: "timed out",
    })
  })
})
