// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import logoSvg from "@logo/logo.svg?raw"
import { cn } from "@/lib/cn"
import { useScopedSvg } from "./scopeSvg"
import "./brand.css"

/** The Travel Log logo: a compass star rising from an open travel journal. Decorative. */
export function Logo({ className }: { className?: string }) {
  const svg = useScopedSvg(logoSvg)
  return (
    <span
      aria-hidden
      className={cn("brand-logo", className)}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own bundled SVG, not user input
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
