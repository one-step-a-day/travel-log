// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The fonts the travel log has been written with: the page remembers how many
 * reports each choice has written so "most used" can stand for the one the
 * reader reaches for, even after the app restarts.
 */

import { readStored, writeStored } from "@/lib/storage"

/** The device's own fonts, the default choice. */
export const SYSTEM_FONT = "system"
/** The choice that stands for whichever font has written the most reports. */
export const MOST_USED_FONT = "most-used"

/** Reports written per font: `system`, or an installed family's name. */
export type FontUses = Readonly<Record<string, number>>

const USES_KEY = "moongazer:bagstat:font-uses"

/** The counts saved by earlier runs; anything unreadable counts as none. */
export function loadFontUses(): FontUses {
  const raw = readStored(USES_KEY)
  if (raw === null) return {}
  try {
    const saved: unknown = JSON.parse(raw)
    if (saved === null || typeof saved !== "object" || Array.isArray(saved)) return {}
    const uses: Record<string, number> = {}
    for (const [font, count] of Object.entries(saved)) {
      if (typeof count === "number" && Number.isInteger(count) && count > 0) uses[font] = count
    }
    return uses
  } catch {
    return {}
  }
}

/** Counts one more report under `font`, and saves the counts. */
export function recordFontUse(uses: FontUses, font: string): FontUses {
  const next = { ...uses, [font]: (uses[font] ?? 0) + 1 }
  writeStored(USES_KEY, JSON.stringify(next))
  return next
}

/**
 * The font a choice stands for. `most-used` picks the family with the most
 * reports behind it, counting only the device's own and families installed
 * here now; with no history, or nothing it names still installed, it is the
 * device's own.
 */
export function resolveFont(
  chosen: string,
  uses: FontUses,
  installed: readonly string[] | null,
): string {
  if (chosen !== MOST_USED_FONT) return chosen
  const present = installed === null ? null : new Set(installed)
  let best = SYSTEM_FONT
  let bestCount = 0
  for (const [font, count] of Object.entries(uses)) {
    if (count <= 0) continue
    if (font !== SYSTEM_FONT && present !== null && !present.has(font)) continue
    if (count > bestCount) {
      best = font
      bestCount = count
      continue
    }
    if (count < bestCount) continue
    // A tie keeps a deterministic choice: the device's own first, else alphabetical.
    if (font === SYSTEM_FONT) best = font
    else if (best !== SYSTEM_FONT && font.localeCompare(best, "en") < 0) best = font
  }
  return best
}
