// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button, toast } from "@heroui/react"
import { useCallback, useEffect, useState } from "react"
import { Notice } from "@/components/Notice"
import { text } from "@/i18n"
import { toBackendError } from "@/lib/backend"
import {
  type BetterGiSchedule,
  bettergiScheduleGet,
  bettergiScheduleSave,
} from "@/lib/backend/bettergi"
import { WINDOWS } from "@/lib/platform"
import {
  acknowledgeBetterGiRisk,
  BetterGiRiskDialog,
  useBetterGiRiskStore,
} from "./BetterGiRiskDialog"
import { scheduleCountdownLines } from "./scheduleCountdown"

const t = text.bettergi

function scheduleError(e: unknown) {
  const why = toBackendError(e).message
  if (why.includes("administrator rights are required")) return t.scheduleNeedsAdmin
  if (why.includes("Always run as administrator")) return t.scheduleNeedsGrant
  return why
}

/** A schedule saved before risk confirmation was required stays paused until the user confirms it. */
export function BetterGiScheduleRecovery() {
  const told = useBetterGiRiskStore(s => s.told)
  const [paused, setPaused] = useState<BetterGiSchedule | null>(null)
  const [ask, setAsk] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    if (!WINDOWS) return
    bettergiScheduleGet()
      .then(config => setPaused(config.launchEnabled && !config.riskAccepted ? config : null))
      .catch(() => setPaused(null))
  }, [])

  useEffect(() => {
    load()
    window.addEventListener("focus", load)
    return () => window.removeEventListener("focus", load)
  }, [load])

  const resume = async () => {
    if (!paused || saving) return
    setSaving(true)
    try {
      const saved = await bettergiScheduleSave({ ...paused, riskAccepted: true })
      setPaused(null)
      const countdown = scheduleCountdownLines(saved)
      toast(t.scheduleRestored, {
        description: countdown.length > 0 ? countdown.join(t.scheduleListSeparator) : undefined,
        timeout: 6000,
        variant: "success",
      })
    } catch (e: unknown) {
      toast(text.withReason(t.scheduleRestoreFailed, scheduleError(e)), {
        variant: "danger",
        timeout: 0,
      })
    } finally {
      setSaving(false)
    }
  }

  if (!paused) return null
  return (
    <>
      <Notice
        tone="warn"
        title={t.schedulePausedTitle}
        detail={t.schedulePausedDetail(paused.launchTime)}
        actions={
          <Button
            variant="primary"
            size="sm"
            isDisabled={saving}
            onPress={() => {
              if (told) void resume()
              else setAsk(true)
            }}
          >
            {t.schedulePausedResume}
          </Button>
        }
      />
      <BetterGiRiskDialog
        open={ask}
        onCancel={() => setAsk(false)}
        onConfirm={() => {
          acknowledgeBetterGiRisk()
          setAsk(false)
          void resume()
        }}
      />
    </>
  )
}
