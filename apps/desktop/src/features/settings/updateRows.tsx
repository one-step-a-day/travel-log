// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { text } from "@/i18n"
import { UPDATE_ROUTES } from "@/lib/backend"
import { useUpdateStore } from "@/stores/updateStore"
import { Segments } from "./parts"

const t = text.settings

const ROUTES = UPDATE_ROUTES.map(route => ({ value: route, label: t.updateRoutes[route] }))

/** Where updates come from; the About page's update card and the welcome guide both show it. */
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
