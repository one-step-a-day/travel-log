// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import logoUrl from "@logo/icon.png?url"
import { cn } from "@/lib/cn"
import "./brand.css"

/** The Travel Log logo: a compass star rising from an open travel journal. Decorative. */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt=""
      aria-hidden
      draggable={false}
      className={cn("brand-logo", className)}
    />
  )
}
