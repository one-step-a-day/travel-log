// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { listen, type UnlistenFn } from "@tauri-apps/api/event"
import {
  call,
  isNullableNumber,
  isNullableString,
  isNumber,
  isOneOf,
  isRecord,
  isStrings,
  protocolError,
} from "@/lib/backend/shared"

/** A local BetterGI install and the lists its user folder keeps. */
export type BetterGiStatus = {
  exe: string | null
  source: string | null
  bundled: boolean
  oneDragon: string[]
  groups: string[]
}

export function parseBetterGiStatus(value: unknown): BetterGiStatus | null {
  if (!isRecord(value)) return null
  const { exe, source, bundled, oneDragon, groups } = value
  if (
    !isNullableString(exe) ||
    !isNullableString(source) ||
    typeof bundled !== "boolean" ||
    !isStrings(oneDragon) ||
    !isStrings(groups)
  ) {
    return null
  }
  return { exe, source, bundled, oneDragon, groups }
}

export async function bettergiStatus(): Promise<BetterGiStatus> {
  const status = parseBetterGiStatus(await call("bettergi_status"))
  if (!status) throw protocolError("BetterGI status")
  return status
}

/** Asks for BetterGI.exe and remembers it; null when the picker is cancelled. */
export async function bettergiChoose(): Promise<BetterGiStatus | null> {
  const value = await call("bettergi_choose")
  if (value === null) return null
  const status = parseBetterGiStatus(value)
  if (!status) throw protocolError("BetterGI status")
  return status
}

export const BETTERGI_MODES = ["ui", "start", "oneDragon", "groups", "taskProgress"] as const
export type BetterGiMode = (typeof BETTERGI_MODES)[number]

export async function bettergiLaunch(mode: BetterGiMode, config: string | null, groups: string[]) {
  await call("bettergi_launch", { mode, config, groups })
}

export type EmbedBounds = { x: number; y: number; width: number; height: number }

/** Shows BetterGI's window inside the main window's content area. */
export async function bettergiEmbedOpen(bounds: EmbedBounds) {
  await call("bettergi_embed_open", bounds)
}

export async function bettergiEmbedBounds(bounds: EmbedBounds) {
  await call("bettergi_embed_bounds", bounds)
}

export async function bettergiEmbedDetach() {
  await call("bettergi_embed_detach")
}

export async function bettergiEmbedAlive(): Promise<boolean> {
  return (await call("bettergi_embed_alive")) === true
}

export type BetterGiSchedule = {
  launchEnabled: boolean
  launchTime: string
  groups: string[]
  oneDragon: string | null
  shutdownEnabled: boolean
  shutdownTime: string
  riskAccepted: boolean
}

export function parseBetterGiSchedule(value: unknown): BetterGiSchedule | null {
  if (!isRecord(value)) return null
  const {
    launchEnabled,
    launchTime,
    groups,
    oneDragon,
    shutdownEnabled,
    shutdownTime,
    riskAccepted,
  } = value
  if (
    typeof launchEnabled !== "boolean" ||
    typeof launchTime !== "string" ||
    !isStrings(groups) ||
    !isNullableString(oneDragon) ||
    typeof shutdownEnabled !== "boolean" ||
    typeof shutdownTime !== "string" ||
    !(riskAccepted === undefined || typeof riskAccepted === "boolean")
  ) {
    return null
  }
  return {
    launchEnabled,
    launchTime,
    groups,
    oneDragon,
    shutdownEnabled,
    shutdownTime,
    riskAccepted: riskAccepted === true,
  }
}

export async function bettergiScheduleGet(): Promise<BetterGiSchedule> {
  const schedule = parseBetterGiSchedule(await call("bettergi_schedule_get"))
  if (!schedule) throw protocolError("BetterGI schedule")
  return schedule
}

export async function bettergiScheduleSave(schedule: BetterGiSchedule): Promise<BetterGiSchedule> {
  const saved = parseBetterGiSchedule(await call("bettergi_schedule_save", { config: schedule }))
  if (!saved) throw protocolError("BetterGI schedule")
  return saved
}

export const BETTERGI_SETUP_PHASES = ["downloading", "verifying", "extracting"] as const
export type BetterGiSetupPhase = (typeof BETTERGI_SETUP_PHASES)[number]
export type BetterGiSetupProgress = {
  phase: BetterGiSetupPhase
  downloaded: number
  total: number | null
}

export function parseBetterGiSetup(value: unknown): BetterGiSetupProgress | null {
  if (!isRecord(value)) return null
  const { phase, downloaded, total } = value
  if (!isOneOf(BETTERGI_SETUP_PHASES, phase) || !isNumber(downloaded) || !isNullableNumber(total)) {
    return null
  }
  return { phase, downloaded, total }
}

/** Progress while the bundled BetterGI is downloaded and unpacked on first use. */
export function onBetterGiSetup(
  handler: (progress: BetterGiSetupProgress) => void,
): Promise<UnlistenFn> {
  return listen<unknown>("bettergi-setup", event => {
    const progress = parseBetterGiSetup(event.payload)
    if (progress) handler(progress)
  })
}
