// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useState } from "react"
import { Switch } from "@/components/Switch"
import {
  acknowledgeBetterGiRisk,
  BetterGiRiskDialog,
  useBetterGiRiskStore,
} from "@/features/bettergi/BetterGiRiskDialog"
import { text } from "@/i18n"
import { useLauncherStore } from "@/stores/launcherStore"

/** Launch BetterGI together with the game started from the sidebar. */
export function BetterGiLaunchToggle() {
  const checked = useLauncherStore(s => s.launchBetterGi)
  const setChecked = useLauncherStore(s => s.setLaunchBetterGi)
  const told = useBetterGiRiskStore(s => s.told)
  const [riskOpen, setRiskOpen] = useState(false)
  const change = (next: boolean) => {
    if (!next) {
      setChecked(false)
      return
    }
    if (told) {
      setChecked(true)
      return
    }
    setRiskOpen(true)
  }
  return (
    <>
      <div
        className="mt-1.5 flex items-center justify-between gap-2 px-2 text-[12px] text-muted leading-none"
        title={text.launcher.bettergiTogetherHint}
      >
        <span className="min-w-0 truncate">{text.launcher.bettergiTogether}</span>
        <Switch checked={checked} label={text.launcher.bettergiTogether} onChange={change} />
      </div>
      <BetterGiRiskDialog
        open={riskOpen}
        onCancel={() => setRiskOpen(false)}
        onConfirm={() => {
          acknowledgeBetterGiRisk()
          setChecked(true)
          setRiskOpen(false)
        }}
      />
    </>
  )
}
