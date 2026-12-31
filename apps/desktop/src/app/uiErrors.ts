// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** Reports the errors nothing handles; ErrorBoundary.tsx reports those of drawing the page. */

import { reportUiError } from "@/lib/backend/uiErrors"

window.addEventListener("error", event => {
  // Without an error no code threw: the browser says so that ResizeObservers wait for a frame.
  if (event.error) void reportUiError(event.error)
})
window.addEventListener("unhandledrejection", event => {
  void reportUiError(event.reason)
})
