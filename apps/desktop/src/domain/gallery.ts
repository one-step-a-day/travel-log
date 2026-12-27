// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { GalleryItem } from "@/lib/backend/gallery"

export type GalleryFilters = {
  /** Index into the index's categories; null for all. */
  category: number | null
  /** A subcategory of the picked category; null for all of it. */
  sub: string | null
  query: string
}

/** The icons under the category, subcategory and search, in the index's order. */
export function filterGallery(
  items: readonly GalleryItem[],
  { category, sub, query }: GalleryFilters,
): GalleryItem[] {
  const needle = query.trim().toLowerCase()
  return items.filter(item => {
    if (category !== null && item.category !== category) return false
    if (sub !== null && item.sub !== sub) return false
    if (needle === "") return true
    return (
      item.name.toLowerCase().includes(needle) ||
      item.iconName.toLowerCase().includes(needle) ||
      item.gameId.toLowerCase().includes(needle) ||
      item.sub.toLowerCase().includes(needle) ||
      item.kind.toLowerCase().includes(needle)
    )
  })
}

export function categoryCounts(items: readonly GalleryItem[], categories: number): number[] {
  const counts = new Array<number>(categories).fill(0)
  for (const item of items) {
    if (item.category >= 0 && item.category < categories) {
      counts[item.category] = (counts[item.category] ?? 0) + 1
    }
  }
  return counts
}

/** A category's non-empty subcategories in the index's order, with how many each holds. */
export function subOptions(
  items: readonly GalleryItem[],
  category: number,
): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    if (item.category !== category || item.sub === "") continue
    counts.set(item.sub, (counts.get(item.sub) ?? 0) + 1)
  }
  return [...counts].map(([name, count]) => ({ name, count }))
}

/** A file size as KB or MB, for the detail dialog. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}
