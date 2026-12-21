// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Row } from "@/components/SettingRow"
import { Switch } from "@/components/Switch"
import { text } from "@/i18n"
import { useUpdateStore } from "@/stores/updateStore"

export function AutoCheckRow() {
  const autoCheck = useUpdateStore(s => s.autoCheck)
  const disabled = useUpdateStore(s => s.status === "disabled")
  return (
    <Row title={text.update.autoCheck} hint={text.update.autoCheckHint}>
      <Switch
        checked={autoCheck}
        label={text.update.autoCheck}
        disabled={disabled}
        onChange={on => useUpdateStore.getState().setAutoCheck(on)}
      />
    </Row>
  )
}
