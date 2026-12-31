// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { toast } from "@heroui/react"
import { useEffect } from "react"
import { text } from "@/i18n"
import { usePage } from "@/lib/route"

const t = text.gear.team
/** Work done sooner than this is not told of. */
const QUIET_MS = 300

/**
 * Tells that pieces are being picked, once it takes a while, and why it failed. Not on the way to
 * another page, which may have the same picked: a character's details do.
 */
export function useWorking(working: boolean, error: string | null) {
  const isHere = usePage() === "gear"
  useEffect(() => {
    if (!working || !isHere) return
    let shown: string | undefined
    const timer = setTimeout(() => {
      shown = toast(t.working, { isLoading: true, timeout: 0 })
    }, QUIET_MS)
    return () => {
      clearTimeout(timer)
      if (shown !== undefined) toast.close(shown)
    }
  }, [working, isHere])
  useEffect(() => {
    if (error !== null && isHere)
      toast(t.failed, { description: error, variant: "danger", timeout: 0 })
  }, [error, isHere])
}
