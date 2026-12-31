// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useEffect, useState } from "react"
import { Row } from "@/components/SettingRow"
import { Switch } from "@/components/Switch"
import { text } from "@/i18n"
import { getReportEnabled, setReportEnabled, toBackendError } from "@/lib/backend"

/** The device ID and error reports to the app's own server: on until turned off. */
export function ReportRow() {
  const [on, setOn] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getReportEnabled().then(setOn, (e: unknown) => setError(toBackendError(e).message))
  }, [])
  const save = async (next: boolean) => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await setReportEnabled(next)
      setOn(next)
    } catch (e) {
      setError(text.withReason(text.settings.saveFailed, toBackendError(e).message))
    }
    setSaving(false)
  }
  const t = text.settings
  return (
    <Row title={t.report} hint={t.reportHint} error={error}>
      <Switch
        checked={on === true}
        label={t.report}
        disabled={on === null}
        onChange={next => void save(next)}
      />
    </Row>
  )
}
