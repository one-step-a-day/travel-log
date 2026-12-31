// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { cn } from "@/lib/cn"

/** The four-pointed star the game marks Spiral Abyss stars with. */
export function AbyssStar({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("inline-block flex-none text-(--gold-fg)", className)}
    >
      <path
        fill="currentColor"
        d="M12 0Q13.2 10.8 24 12Q13.2 13.2 12 24Q10.8 13.2 0 12Q10.8 10.8 12 0Z"
      />
    </svg>
  )
}
