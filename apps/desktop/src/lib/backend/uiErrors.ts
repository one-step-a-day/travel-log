// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { invoke } from "@tauri-apps/api/core"

/**
 * Commands' errors that are no fault of the app's: the player's own no or choice, or something
 * they have to see to first. With a command before it, only that command's.
 */
const EXPECTED = new Set([
  // The elevation prompt or a dialog answered no.
  "declined",
  "cancelled",
  // A folder the data cannot go to.
  "notMovable",
  "same",
  "nested",
  "notEmpty",
  "unwritable",
  // A file that is not one of the kind asked for.
  "import_snapshot invalid",
  "notGood",
  "notLeyline",
  "unsupportedVersion",
  "notJson",
  "notUigf",
  "oldVersion",
  "invalidGame",
  // Not now, or not on this PC.
  "notKept",
  "running",
  "changed",
  "unavailable",
  "unsupported",
  "notElevated",
  "notReading",
  "busy",
  "unlocked",
  "notRead",
])

/** Commands whose failures the Rust side logs itself, with more of the reason. */
const LOGGED = new Set(["check_update", "install_npcap", "public_index"])

/**
 * Hands an error the page did not handle to the Rust side, which takes out what may be the
 * player's, logs it and counts it for the error report. Never throws or rejects: its own error
 * would come back here.
 */
export async function reportUiError(error: unknown) {
  try {
    const { message, stack } =
      error instanceof Error
        ? { message: `${error.name}: ${error.message}`, stack: error.stack ?? "" }
        : { message: String(error), stack: "" }
    await invoke("report_ui_error", { message, stack })
  } catch {
    // Outside the app window there is no Rust side to tell; and a thrown object may not turn
    // into text.
  }
}

/** The same for a command that failed, which the page shows the player and handles. */
export async function reportFailedCommand(command: string, kind: string, reason: string) {
  if (EXPECTED.has(kind) || EXPECTED.has(`${command} ${kind}`) || LOGGED.has(command)) return
  try {
    const message = reason === kind ? kind : `${kind}: ${reason}`
    await invoke("report_failed_command", { command, message })
  } catch {
    // As above.
  }
}
