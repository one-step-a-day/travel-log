// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { lookup } from "@/domain/names"
import { cn } from "@/lib/cn"
import { GameIcon } from "./GameIcon"

/** Characters' faces, each over the edge of the one before; `gold` rings them as guests. */
export function Faces({ keys, gold = false }: { keys: readonly string[]; gold?: boolean }) {
  return (
    <span className="flex flex-none">
      {keys.map(key => (
        <Face
          key={key}
          of={key}
          className={cn("-ml-1.5 size-6 text-[11px] first:ml-0", gold && "border-(--gold-fg)")}
        />
      ))}
    </span>
  )
}

/** One character's face in a ring, by key; `className` sets its size. */
export function Face({ of, className }: { of: string; className?: string }) {
  const { icon, name } = lookup("characters", of)
  return (
    <GameIcon
      icon={icon}
      label={name}
      className={cn("rounded-full border border-border bg-surface-secondary", className)}
    />
  )
}
