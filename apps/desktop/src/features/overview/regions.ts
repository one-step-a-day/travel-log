// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Exploration } from "@/domain/account"
import { CITIES, type CityArea, cityAreas, cityExploration } from "@/domain/overviewData"
import { text } from "@/i18n"

export type Region = {
  id: number
  name: string
  /** Explored share from 0 to 1; null when the file has no points for the city. */
  fraction: number | null
  statue: number
  /** 0 where the city has no reputation, or none yet. */
  reputation: number
  /** The city's offerings above level 0; Leyline also lists those still at level 0. */
  offerings: { id: number; name: string; level: number }[]
  /** Empty where the file has no exploration points for the region. */
  areas: CityArea[]
  /** The game's white emblem of the region. */
  emblem?: string
  /** The region's color, a CSS value. */
  hue: string
  /** The wide art of the name card that stands for the region. */
  art: string
}

/** The emblem and the color of each region, by city; the color is its Archon's element. */
const LOOKS: Record<number, { emblem: string; hue: string }> = {
  1: { emblem: "UI_ChapterIcon_Mengde", hue: "var(--el-anemo)" },
  2: { emblem: "UI_ChapterIcon_Liyue", hue: "var(--el-geo)" },
  3: { emblem: "UI_ChapterIcon_Inazuma", hue: "var(--el-electro)" },
  4: { emblem: "UI_ChapterIcon_Sumeru", hue: "var(--el-dendro)" },
  5: { emblem: "UI_ChapterIcon_Fontaine", hue: "var(--el-hydro)" },
  6: { emblem: "UI_ChapterIcon_Natlan", hue: "var(--el-pyro)" },
  7: { emblem: "UI_ChapterIcon_NodKrai", hue: "var(--region-nod-krai)" },
  8: { emblem: "UI_ChapterIcon_Snezhnaya", hue: "var(--el-cryo)" },
}

/** "97.2%", rounded down so that only a fully explored city or area reads 100%. */
export function formatExploration(fraction: number | null) {
  if (fraction === null) return text.regions.unknownPercent
  if (fraction >= 1) return "100%"
  return `${(Math.floor(fraction * 1000) / 10).toFixed(1)}%`
}

/** A region for each city with a statue, reputation or exploration points, in game order. */
export function regions(exploration: Exploration): Region[] {
  const { explore } = exploration
  return CITIES.flatMap(city => {
    const statue = exploration.statues.get(city.id) ?? 0
    const reputation = exploration.reputation.get(city.id) ?? 0
    const fraction = explore ? cityExploration(city.id, explore) : null
    if (statue === 0 && reputation === 0 && !fraction) return []
    const look = LOOKS[city.id]
    return [
      {
        id: city.id,
        name: city.name,
        fraction,
        statue,
        reputation,
        offerings: city.offerings.flatMap(({ id, name }) => {
          const level = exploration.offerings.get(id) ?? 0
          return level > 0 ? [{ id, name, level }] : []
        }),
        // None where the file has no points for the region, as its share is unknown too.
        areas: explore && fraction !== null ? cityAreas(city.id, explore) : [],
        emblem: look?.emblem,
        hue: look?.hue ?? "var(--accent-hover)",
        art: city.card,
      },
    ]
  })
}

/**
 * Where the open region's details go in a grid of `per` cards a row, the cards ordered by twice
 * their place: after the last card of the row the card at `at` is in.
 */
export function detailOrder(at: number, per: number, cards: number) {
  const last = Math.min(Math.floor(at / per) * per + per - 1, cards - 1)
  return last * 2 + 1
}
