// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { createContext, type ReactNode, useContext } from "react"
import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"

/** The group a jump has just landed on, which shows its outline a moment. */
export const FlashContext = createContext<string | undefined>(undefined)

type SectionProps = {
  title: string
  /** Its group in the page's column, and in links straight to it: #/settings/<link>. */
  link: string
  children: ReactNode
}

export function Section({ title, link, children }: SectionProps) {
  const flash = useContext(FlashContext) === link
  return (
    <Panel
      aria-label={title}
      data-link={link}
      data-flash={flash || undefined}
      // Focused by a jump to it, so the keyboard carries on from the card.
      tabIndex={-1}
      className="scroll-mt-6 gap-0 pt-4 pb-1.5 outline-none"
    >
      <CardHeader title={title} />
      {children}
    </Panel>
  )
}
