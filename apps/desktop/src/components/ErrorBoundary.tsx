// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { CircleAlert } from "lucide-react"
import { Component, type ReactNode } from "react"
import { CardEmpty } from "@/components/CardEmpty"
import { Panel } from "@/components/Panel"
import { text } from "@/i18n"
import { reportUiError } from "@/lib/backend/uiErrors"
import type { Route } from "@/lib/route"

type Props = {
  children: ReactNode
  /** Where the user is, as useRoute has it, while that is in here. */
  at?: Route | undefined
}
type State = { failed: boolean }

/**
 * Shows that its children failed to draw, in their place; without one React empties the window.
 * A class, the only kind of component React lets do this.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  /** Caught here, the error does not reach the window, where uiErrors.ts listens. */
  override componentDidCatch(error: unknown) {
    void reportUiError(error)
  }

  /**
   * Draws them once more when the user goes somewhere in here, or comes back: another place may
   * work. Not where they just failed, which would go on for ever.
   */
  override componentDidUpdate(before: Props, was: State) {
    const { at } = this.props
    if (was.failed && at && at !== before.at) this.setState({ failed: false })
  }

  override render() {
    return this.state.failed ? <Failed /> : this.props.children
  }
}

function Failed() {
  const t = text.failed
  return (
    <div role="alert" className="flex h-full items-center justify-center p-6">
      <Panel className="w-full max-w-[420px]">
        <CardEmpty
          icon={CircleAlert}
          title={t.title}
          action={
            <Button size="sm" className="mt-2" onPress={() => location.reload()}>
              {t.reload}
            </Button>
          }
        >
          {t.detail}
        </CardEmpty>
      </Panel>
    </div>
  )
}
