// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { listen } from "@tauri-apps/api/event"
import type { EquipJob } from "@/domain/ingameEquip"
import { call, isNullableString, isRecord } from "./shared"

/**
 * An artifact with the lock or the star to give it: `star` goes before `lock`. With `lock` null and
 * no `star` it is only selected in the bag, both left as the game has them.
 */
export type LockTarget = { guid: string; lock: boolean | null; star?: boolean }
/**
 * How a job ended: `failure` null when every target is done. `unsure` when a lock or a star may be
 * left changed, of the weapon or artifact `changed` (null when not known); `star` when that had a
 * star.
 */
export type IngameFinished = {
  failure: string | null
  unsure: boolean
  changed: string | null
  star: boolean
}

function readFinished(value: unknown): IngameFinished | null {
  if (!isRecord(value) || !isNullableString(value.failure) || !isNullableString(value.changed))
    return null
  return {
    failure: value.failure,
    unsure: value.unsure === true,
    changed: value.changed,
    star: value.star === true,
  }
}

/**
 * Starts setting each target's lock or star in the game; the job reports through the listeners below.
 * `order` is the 5-star pieces as the bag lists them, `total` all the account's artifacts.
 */
export async function ingameLock(
  uid: number,
  order: string[],
  total: number,
  targets: LockTarget[],
) {
  await call("ingame_lock", { uid, order, total, targets })
}

export async function ingameCancel() {
  await call("ingame_cancel")
}

/** Each target done, by guid. */
export function onIngameDone(handler: (guid: string) => void) {
  return listen<unknown>("ingame://done", event => {
    if (typeof event.payload === "string") handler(event.payload)
  })
}

export function onIngameFinished(handler: (finished: IngameFinished) => void) {
  return listen<unknown>("ingame://finished", event => {
    const finished = readFinished(event.payload)
    if (finished) handler(finished)
  })
}

/**
 * Starts putting each job's pieces on its character in the game, in turn; it reports through the
 * listeners below. The jobs are of one account.
 */
export async function ingameEquip(uid: number, jobs: readonly EquipJob[]) {
  const outfits = jobs.map(({ weapon, element, weaponType, card, cards, pieces }) => ({
    weapon,
    element,
    weaponType,
    card,
    cards,
    pieces,
  }))
  await call("ingame_equip", { uid, outfits })
}

/** Each piece put on, by guid. */
export function onEquipDone(handler: (guid: string) => void) {
  return listen<unknown>("ingame://equip-done", event => {
    if (typeof event.payload === "string") handler(event.payload)
  })
}

export function onEquipFinished(handler: (finished: IngameFinished) => void) {
  return listen<unknown>("ingame://equip-finished", event => {
    const finished = readFinished(event.payload)
    if (finished) handler(finished)
  })
}

/** A piece to level: its level now, and whether the page says, substat by substat, if it goes on. */
export type EnhancePiece = { guid: string; level: number; asked: boolean }
/**
 * A press of "Enhance" the game took: the piece's level after it, the piece as the export has it
 * as JSON, the weapons and artifacts it used up, and whether the job waits for
 * `ingameEnhanceVerdict` before it goes on.
 */
export type EnhanceStep = {
  guid: string
  level: number
  piece: string
  used: number
  ask: boolean
}
/** How levelling may fail, where it is told in words of its own: other failures are as for locking. */
export type EnhanceFailure =
  | "notBag"
  | "notInOrder"
  | "notEnhance"
  | "unstaged"
  | "otherStars"
  | "settingsUnread"
  | "notTurnedOn"
  | "notTurnedOff"
  | "settingsOpen"
  | "noLevel"
  | "otherLevelled"
  | "noVerdict"
/**
 * How levelling ended. `pending` when the game may be left on the enhance screen with materials put
 * in and not used; `unread` when the last press of "Enhance" got no reply read and may have used
 * them all the same; `other` the artifact the game levelled in place of the one meant;
 * `nextTierOn` whether the game's "Enhance to Next Tier" was seen to be on after a click on its
 * switch, null when that was not clicked; `fiveStarsOff` the same for the setting that lets 5-star
 * artifacts be materials, seen to be off.
 */
export type EnhanceFinished = IngameFinished & {
  pending: boolean
  unread: boolean
  other: string | null
  nextTierOn: boolean | null
  fiveStarsOff: boolean | null
}

/**
 * Starts levelling each piece in the game, in turn; it reports through the listeners below. `order`
 * and `total` are as for `ingameLock`. It is refused, with their number as the error's message:
 * as `notRead` while any of `pieces` is not read from the game; as `unlocked` while any of `kept`
 * is not either, or not locked as the game has it now, as the game puts in what is not locked.
 */
export async function ingameEnhance(
  uid: number,
  order: string[],
  total: number,
  pieces: EnhancePiece[],
  kept: string[],
) {
  await call("ingame_enhance", { uid, job: { order, total, pieces, kept } })
}

/** Answers a step that asked: whether the piece goes on. */
export async function ingameEnhanceVerdict(guid: string, go: boolean) {
  await call("ingame_enhance_verdict", { guid, go })
}

/** The piece levelling turns to, by guid. */
export function onEnhanceNow(handler: (guid: string) => void) {
  return listen<unknown>("ingame://enhance-now", event => {
    if (typeof event.payload === "string") handler(event.payload)
  })
}

export function onEnhanceStep(handler: (step: EnhanceStep) => void) {
  return listen<unknown>("ingame://enhance-step", event => {
    const step = event.payload
    if (
      !isRecord(step) ||
      typeof step.guid !== "string" ||
      typeof step.level !== "number" ||
      typeof step.piece !== "string" ||
      typeof step.used !== "number"
    )
      return
    const { guid, level, piece, used } = step
    handler({ guid, level, piece, used, ask: step.ask === true })
  })
}

export function onEnhanceFinished(handler: (finished: EnhanceFinished) => void) {
  return listen<unknown>("ingame://enhance-finished", event => {
    const finished = readFinished(event.payload)
    const { payload } = event
    if (!finished || !isRecord(payload) || !isNullableString(payload.other)) return
    handler({
      ...finished,
      pending: payload.pending === true,
      unread: payload.unread === true,
      other: payload.other,
      nextTierOn: typeof payload.nextTierOn === "boolean" ? payload.nextTierOn : null,
      fiveStarsOff: typeof payload.fiveStarsOff === "boolean" ? payload.fiveStarsOff : null,
    })
  })
}
