// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { beforeEach, describe, expect, it, vi } from "vitest"

const invoke = vi.hoisted(() => vi.fn())
vi.mock("@tauri-apps/api/core", () => ({ invoke }))

import { BackendError, call } from "./shared"

/** What was reported of `command` failing with `error`, which the caller gets all the same. */
async function reported(command: string, error: unknown) {
  invoke.mockReset().mockResolvedValue(null).mockRejectedValueOnce(error)
  await expect(call(command)).rejects.toBeInstanceOf(BackendError)
  return invoke.mock.calls.slice(1)
}

describe("a command that fails", () => {
  beforeEach(() => {
    invoke.mockReset()
  })

  it("is reported by its name with its error", async () => {
    const storage = { kind: "storage", message: "made up" }
    expect(await reported("save_tasks_data", storage)).toEqual([
      ["report_failed_command", { command: "save_tasks_data", message: "storage: made up" }],
    ])
    expect(await reported("launch_game", { kind: "scanFailed" })).toEqual([
      ["report_failed_command", { command: "launch_game", message: "scanFailed" }],
    ])
    // Tauri's own, of arguments that do not fit.
    expect(await reported("gear_data", "invalid args")).toEqual([
      ["report_failed_command", { command: "gear_data", message: "unknown: invalid args" }],
    ])
  })

  it("is not when that is the player's choice, or the Rust side logged it", async () => {
    expect(await reported("restart_elevated", { kind: "declined" })).toEqual([])
    expect(await reported("read_wish_file", { kind: "notUigf" })).toEqual([])
    expect(await reported("import_snapshot", { kind: "invalid", message: "made up" })).toEqual([])
    expect(await reported("check_update", { kind: "check", message: "made up" })).toEqual([])
    // Elsewhere the same kind is a fault.
    expect(await reported("mark_radiance", { kind: "invalid", message: "made up" })).toHaveLength(1)
  })

  it("still gives its own error when it cannot be reported", async () => {
    invoke.mockRejectedValue({ kind: "storage", message: "made up" })
    await expect(call("gear_data")).rejects.toThrow("made up")
    expect(invoke).toHaveBeenCalledTimes(2)
  })
})
