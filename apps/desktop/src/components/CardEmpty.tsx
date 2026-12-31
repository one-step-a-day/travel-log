// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

type Props = {
  icon: LucideIcon
  title?: string
  children?: ReactNode
  /** A link to where to do something about it. */
  action?: ReactNode
}

/** A card with nothing in it yet, in its middle: an icon, what is missing and what fills it. */
export function CardEmpty({ icon: Icon, title, children, action }: Props) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-6 text-center">
      <Icon aria-hidden size={24} strokeWidth={1.5} className="text-muted" />
      {title && <p className="font-semibold text-[13px]">{title}</p>}
      {children && <p className="max-w-[360px] text-[12px] text-muted">{children}</p>}
      {action}
    </div>
  )
}
