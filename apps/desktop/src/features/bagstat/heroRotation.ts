// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The report's page header rotation: every generated report moves on to the
 * next of the eighteen headers, so two reports of the same span look
 * different.
 */

import { readStored, writeStored } from "@/lib/storage"

/** How many page headers the report rotates through. */
export const HERO_COUNT = 18

const HERO_KEY = "moongazer:bagstat:hero"

/** The header (1..18) a generation takes: the one after `last`, from 1 without one. */
export function nextHero(last: number | null): number {
  if (last === null || !Number.isInteger(last) || last < 1 || last > HERO_COUNT) return 1
  return (last % HERO_COUNT) + 1
}

/** The header the last generated report took, if any. */
export function loadLastHero(): number | null {
  const raw = readStored(HERO_KEY)
  if (raw === null) return null
  const value = Number(raw)
  return Number.isInteger(value) && value >= 1 && value <= HERO_COUNT ? value : null
}

/** Remembers the header a generated report took, so the next one moves on. */
export function saveLastHero(hero: number) {
  writeStored(HERO_KEY, String(hero))
}
