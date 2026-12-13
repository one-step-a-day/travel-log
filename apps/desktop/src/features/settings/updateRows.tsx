// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Switch } from "@/components/Switch"
import { text } from "@/i18n"
import { UPDATE_ROUTES } from "@/lib/backend"
import { useUpdateStore } from "@/stores/updateStore"
import { Row, Segments } from "./parts"

const t = text.settings

const ROUTES = UPDATE_ROUTES.map(route => ({ value: route, label: t.updateRoutes[route] }))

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

/** Where updates come from; the welcome guide shows it too. */
export function UpdateRouteRow() {
  const route = useUpdateStore(s => s.route)
  return (
    <Segments
      label={t.updateRoute}
      hint={t.updateRouteHint}
      value={route}
      options={ROUTES}
      onPick={picked => useUpdateStore.getState().setRoute(picked)}
    />
  )
}
