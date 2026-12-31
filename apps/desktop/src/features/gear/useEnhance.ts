// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useMemo } from "react"
import { settleOf } from "@/domain/gearEnhance"
import { type Marks, markDropped, withoutDropped } from "@/domain/gearMarks"
import type { CharacterSeeds } from "@/domain/gearSeeds"
import { useEnhanceStore } from "@/stores/enhanceStore"
import { useGearSeedStore } from "@/stores/gearSeedStore"
import { useGearStore } from "@/stores/gearStore"
import { useGearReachStore, useGearUsedStore } from "@/stores/gearTidyStore"
import type { GearProps } from "@/stores/useSolo"
import { useGearKeys } from "./CharacterTab"
import type { TidyRow } from "./useTidy"

/** Every character's pieces worth levelling as worked out so far, without those marked to let go. */
export function useEveryonesSeeds(marks: Marks) {
  const found = useGearSeedStore(s => s.found)
  return useMemo(
    () => [...found.values()].map(seeds => withoutDropped(seeds, marks)),
    [found, marks],
  )
}

/**
 * Decides the mark of the pieces levelling stopped at, while the job's end is shown: once the
 * account has them as they were left and everything is worked out for it, a piece tidying does not
 * keep, worth levelling for no one by the least chance the job went by, is marked to let go. The
 * others keep what they had.
 */
export function useSettled(
  { account, gear, uid }: GearProps & { uid: number },
  tidy: { rows: readonly TidyRow[] | null; isComplete: boolean },
  all: readonly CharacterSeeds[],
) {
  const job = useEnhanceStore(s => s.asked)
  const toSettle = useEnhanceStore(s => s.toSettle)
  const keys = useGearKeys(account, gear)
  const { rows, isComplete } = tidy
  useEffect(() => {
    if (job?.uid !== uid || toSettle.length === 0 || !rows || !isComplete) return
    // As the stores are by now: a new account's questions are asked by the effects before this one.
    const { ready, error } = useGearSeedStore.getState()
    const others = [useGearUsedStore.getState(), useGearReachStore.getState()]
    if (error !== null || !keys.every(key => ready.has(key))) return
    if (others.some(each => each.working || each.error !== null)) return
    const { settle } = useEnhanceStore.getState()
    for (const stopped of toSettle) {
      const outcome = settleOf(stopped, rows, all, job.least)
      // The snapshot with the level it was left at is still to come.
      if (outcome === "wait") continue
      const piece = account.artifacts.find(({ guid }) => guid === stopped.guid)
      if (outcome === "dropped" && piece) {
        useGearStore.getState().change(data => ({
          ...data,
          marks: markDropped(data.marks, account.artifacts, piece),
        }))
      }
      settle(stopped.guid, outcome === "gone" ? undefined : outcome)
    }
  }, [job, toSettle, rows, isComplete, all, keys, account, uid])
}
