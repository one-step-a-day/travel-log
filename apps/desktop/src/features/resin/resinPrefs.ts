// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useState } from "react"
import { REST_USES, type ResinPrefs } from "@/domain/resinDay"
import { BURST_MODES } from "@/domain/resinPlan"
import { readStored, writeStored } from "@/lib/storage"

const KEYS = {
  condensed: "moongazer:resinPlan:condensed",
  allHalves: "moongazer:resinPlan:allHalves",
  fullPrice: "moongazer:resinPlan:fullPrice",
  rest: "moongazer:resinPlan:rest",
  burst: "moongazer:resinPlan:burstMode",
} as const satisfies Record<keyof ResinPrefs, string>

function readPrefs(): ResinPrefs {
  return {
    condensed: readStored(KEYS.condensed) !== "false",
    allHalves: readStored(KEYS.allHalves) !== "false",
    fullPrice: readStored(KEYS.fullPrice) !== "false",
    rest: REST_USES.find(use => use === readStored(KEYS.rest)) ?? "none",
    burst: BURST_MODES.find(mode => mode === readStored(KEYS.burst)) ?? "all",
  }
}

/** How the resin card spends the day's resin, saved in this browser as it changes. */
export function useResinPrefs() {
  const [prefs, setPrefs] = useState(readPrefs)
  const change = (next: Partial<ResinPrefs>) => {
    setPrefs({ ...prefs, ...next })
    for (const key of Object.keys(next) as (keyof ResinPrefs)[]) {
      writeStored(KEYS[key], String(next[key]))
    }
  }
  return [prefs, change] as const
}
