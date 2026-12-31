// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"

export type FilterOption = {
  id: string
  label: string
  /** Its name among those picked on the bar, where the label alone does not say what it is of. */
  token?: string
  /** Fills the box it is put in. */
  icon?: ReactNode
  /** How many are left with it picked and the other groups as they are. */
  count: number
  picked: boolean
  /** Picks it, or lets it go when it is picked. */
  onPress: () => void
}

/**
 * Makes the options of a filter bar's groups from a list's `filters`: `count` says how many a
 * change to them leaves, `setFilters` makes it.
 */
export function filterOptions<F extends object>(
  filters: F,
  count: (change: Partial<F>) => number,
  setFilters: (change: Partial<F>) => void,
) {
  const change = <K extends keyof F>(key: K, value: F[K]) => {
    const changed: Partial<F> = {}
    changed[key] = value
    return changed
  }
  /** One that sets a filter to `value` and, pressed again, back to `none`. */
  return <K extends keyof F>(key: K, value: F[K], label: string, none: F[K]) => {
    const picked = filters[key] === value
    return {
      id: String(value),
      label,
      count: count(change(key, value)),
      picked,
      onPress: () => setFilters(change(key, picked ? none : value)),
    }
  }
}
