// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useMemo } from "react"
import type { Account } from "@/domain/account"
import { materialTotals, planCards, withClaims } from "@/domain/plan"
import { plannerBag } from "@/domain/planner"
import type { Snapshot } from "@/lib/backend"
import { useCurrentAccount } from "@/stores/accountStore"
import { usePlannerStore } from "@/stores/plannerStore"

/** The shown account's plan worked out, as usePlanOf does, with its snapshot. */
export function usePlannerCards() {
  const { snapshot, account, list } = useCurrentAccount()
  const newest = snapshot !== undefined && snapshot.id === list.find(s => s.hasRaw)?.id
  return { snapshot, account, ...usePlanOf(snapshot, account, newest) }
}

/**
 * An account's plan worked out against its bag: the cards in order,
 * and every card's materials added up. Loads the plan of the snapshot's account;
 * `ready` once it is that account's. No cards till then, or without an
 * account to read. The weekday is left to the page, so it keeps one clock.
 * Goals for weapons owned since they were made are saved with their copies, from
 * the newest snapshot alone: an older one may have copies gone since.
 */
export function usePlanOf(
  snapshot: Snapshot | undefined,
  account: Account | undefined,
  newest: boolean,
) {
  const uid = snapshot?.uid ?? null
  const storeUid = usePlannerStore(s => s.uid)
  const status = usePlannerStore(s => s.status)
  const plan = usePlannerStore(s => s.plan)
  useEffect(() => {
    if (uid !== null) void usePlannerStore.getState().load(uid)
  }, [uid])
  const ready = status === "ready" && storeUid === uid && uid !== null
  const failed = status === "failed" && storeUid === uid
  useEffect(() => {
    if (!account || !ready || !newest || withClaims(plan, account) === plan) return
    usePlannerStore.getState().change(p => withClaims(p, account))
  }, [account, plan, ready, newest])
  const cards = useMemo(
    () => (account && ready ? planCards(plan, account, plannerBag(account.materials)) : []),
    [account, plan, ready],
  )
  const totals = useMemo(() => materialTotals(cards), [cards])
  return { uid, plan, ready, failed, cards, totals }
}
