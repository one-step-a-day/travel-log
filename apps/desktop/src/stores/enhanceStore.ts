// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { create } from "zustand"
import type { GearData } from "@/domain/gear"
import { askGoesOn, endGoesOn } from "@/domain/gearAsk"
import type { Source } from "@/domain/gearTeam"
import { type Artifact, artifacts as readArtifacts } from "@/domain/good"
import { toBackendError } from "@/lib/backend"
import {
  type EnhanceFinished,
  type EnhanceStep,
  ingameCancel,
  ingameEnhance,
  ingameEnhanceVerdict,
} from "@/lib/backend/ingame"

/** What a job levels, and what the page goes by to say whether each piece goes on. */
export type EnhanceJob = {
  uid: number
  /** The character the pieces are levelled for, by key, and the least chance to go on with one. */
  character: string
  least: number
  /** As they were when asked: each step tells the piece levelled anew. */
  account: Source
  gear: GearData
  order: string[]
  /** Every artifact the bag lists. */
  total: number
  /** In the order they are levelled; `asked` as the backend takes it. */
  pieces: { artifact: Artifact & { guid: string }; asked: boolean }[]
  /** The pieces below 5 stars that have to be locked in the game still as it starts, by guid. */
  kept: string[]
  /** The Mora before; none where the file does not tell. */
  mora: number | undefined
}

/** A piece stopped whose mark is still to decide, once the account has it at this level. */
export type ToSettle = { guid: string; level: number }

type EnhanceState = {
  /** Whether the tab shows what to tick. */
  panel: boolean
  /** What the player ticked or unticked, by character key and guid; the rest is as first shown. */
  ticks: Readonly<Record<string, Readonly<Record<string, boolean>>>>
  /** Asked for and waiting on the user's go-ahead. */
  asked: EnhanceJob | null
  running: boolean
  /** The piece at work, by guid. */
  now: string | null
  /** Whether the page is working out if the piece at work goes on. */
  judging: boolean
  /** The pieces levelled as the game last told them, by guid. */
  levelled: Readonly<Record<string, Artifact>>
  /** The pieces the page stopped, by guid. */
  stopped: readonly string[]
  /** The weapons and artifacts used up. */
  used: number
  finished: EnhanceFinished | null
  /** Why the job did not start. */
  startError: { kind: string; message: string } | null
  /** Of the job whose end is shown: closing it leaves their marks as they are. */
  toSettle: readonly ToSettle[]
  /** What became of the pieces stopped: marked to let go, or left for whom they still suit. */
  settled: Readonly<Record<string, "dropped" | "useful">>
  setPanel: (panel: boolean) => void
  tick: (character: string, guid: string, ticked: boolean) => void
  ask: (job: EnhanceJob) => void
  close: () => void
  start: () => Promise<void>
  stop: () => Promise<void>
  /** From the backend's events. */
  noteNow: (guid: string) => void
  noteStep: (step: EnhanceStep) => void
  noteFinished: (finished: EnhanceFinished) => void
  settle: (guid: string, outcome?: "dropped" | "useful") => void
}

function read(piece: string) {
  try {
    return readArtifacts([JSON.parse(piece)])[0]
  } catch {
    // Not a piece the page can read: it is stopped.
    return undefined
  }
}

/** A job that has not run yet. */
const FRESH = {
  now: null,
  judging: false,
  levelled: {},
  stopped: [],
  used: 0,
  finished: null,
  startError: null,
  toSettle: [],
  settled: {},
}

/** Levelling a character's artifacts in the game. */
export const useEnhanceStore = create<EnhanceState>((set, get) => ({
  panel: false,
  ticks: {},
  asked: null,
  running: false,
  now: null,
  judging: false,
  levelled: {},
  stopped: [],
  used: 0,
  finished: null,
  startError: null,
  toSettle: [],
  settled: {},
  setPanel(panel) {
    set({ panel })
  },
  tick(character, guid, ticked) {
    const { ticks } = get()
    set({ ticks: { ...ticks, [character]: { ...ticks[character], [guid]: ticked } } })
  },
  ask(job) {
    if (get().running || job.pieces.length === 0) return
    set({ asked: job, ...FRESH })
  },
  close() {
    if (get().running) return
    set({ asked: null, finished: null, startError: null, toSettle: [] })
  },
  async start() {
    const job = get().asked
    if (!job || get().running) return
    set({ running: true, ...FRESH })
    const pieces = job.pieces.map(({ artifact: { guid, level }, asked }) => ({
      guid,
      level,
      asked,
    }))
    try {
      await ingameEnhance(job.uid, job.order, job.total, pieces, job.kept)
    } catch (e) {
      const { kind, message } = toBackendError(e)
      set({ running: false, startError: { kind, message } })
    }
  },
  async stop() {
    try {
      await ingameCancel()
    } catch {
      // The job ends on its own anyway: the user can stop it in the game too.
    }
  },
  noteNow(guid) {
    set({ now: guid })
  },
  noteStep(step) {
    const job = get().asked
    if (!job) return
    const piece = read(step.piece)
    const levelled = piece ? { ...get().levelled, [step.guid]: piece } : get().levelled
    set({ levelled, used: get().used + step.used })
    if (!step.ask) return
    const artifacts = job.account.artifacts.map(
      each => (each.guid !== undefined && levelled[each.guid]) || each,
    )
    const { account, gear, character, least } = job
    const ask = { account: { ...account, artifacts }, gear, character, least }
    const place = artifacts.findIndex(each => each.guid === step.guid)
    set({ judging: true })
    // Without an answer the piece is stopped: nothing more is spent on it.
    const answer = piece
      ? askGoesOn({ ...ask, piece: place }).answer.then(
          ({ go }) => go,
          () => false,
        )
      : Promise.resolve(false)
    void answer.then(async go => {
      if (get().asked !== job || !get().running) return
      set({ judging: false, stopped: go ? get().stopped : [...get().stopped, step.guid] })
      try {
        await ingameEnhanceVerdict(step.guid, go)
      } catch {
        // The job gives up waiting on its own and says so when it ends.
      }
    })
  },
  noteFinished(finished) {
    const { stopped, levelled } = get()
    endGoesOn()
    const toSettle = stopped.flatMap((guid): ToSettle[] => {
      const level = levelled[guid]?.level
      return level !== undefined ? [{ guid, level }] : []
    })
    set({ running: false, judging: false, now: null, finished, toSettle })
  },
  settle(guid, outcome) {
    const { toSettle, settled } = get()
    set({
      toSettle: toSettle.filter(each => each.guid !== guid),
      settled: outcome ? { ...settled, [guid]: outcome } : settled,
    })
  },
}))
