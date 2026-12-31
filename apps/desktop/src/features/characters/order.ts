// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { MAX_FRIENDSHIP } from "@/domain/friendship"
import { type Character, passesMaxFilter } from "@/domain/good"
import { characterData } from "@/domain/names"
import { lang } from "@/i18n"
import type { CharacterFilters, CharacterSort } from "@/stores/characterListStore"
import type { CardInfo } from "./cardInfo"

/** A character counts as fully leveled from here on; some go on to 95 and 100. */
export const MAX_LEVEL = 90
export const MAX_CONSTELLATION = 6

/** The card values the filters and sort read, by character key. */
export type ListInfos = ReadonlyMap<string, Pick<CardInfo, "friendship" | "mark">>

function passes(character: Character, filters: CharacterFilters, infos: ListInfos) {
  const { element, weapon, rarity, name } = characterData(character.key)
  const friendship = infos.get(character.key)?.friendship
  return (
    (filters.element === null || element === filters.element) &&
    (filters.weapon === null || weapon === filters.weapon) &&
    (filters.rarity === null || rarity === filters.rarity) &&
    passesMaxFilter(character.level >= MAX_LEVEL, filters.level) &&
    // One whose friendship the export lacks is neither at 10 nor below it.
    (friendship === undefined
      ? filters.friendship === null
      : passesMaxFilter(friendship >= MAX_FRIENDSHIP, filters.friendship)) &&
    passesMaxFilter(character.constellation >= MAX_CONSTELLATION, filters.constellation) &&
    name.toLowerCase().includes(filters.query.trim().toLowerCase())
  )
}

/** How many characters are left with one of the filters changed and the others as they are. */
export function countWith(
  characters: readonly Character[],
  filters: CharacterFilters,
  infos: ListInfos,
  change: Partial<CharacterFilters>,
) {
  const changed = { ...filters, ...change }
  return characters.filter(character => passes(character, changed, infos)).length
}

/**
 * The characters the list shows, in its order: those that pass every filter and hold the search
 * in their name, sorted by the chosen value, then by rarity or level, then by name, all highest
 * first. Characters without an artifact score come after every scored one.
 */
export function visibleCharacters(
  characters: readonly Character[],
  filters: CharacterFilters,
  sort: CharacterSort,
  infos: ListInfos,
) {
  const rows = characters
    .filter(character => passes(character, filters, infos))
    .map(character => ({ character, data: characterData(character.key) }))
  const rarity = (row: (typeof rows)[number]) => row.data.rarity ?? 0
  // Scores are never negative, so -1 puts the unscored last.
  const mark = (row: (typeof rows)[number]) => infos.get(row.character.key)?.mark?.total ?? -1
  const by: Record<CharacterSort, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> =
    {
      level: (a, b) => b.character.level - a.character.level || rarity(b) - rarity(a),
      rarity: (a, b) => rarity(b) - rarity(a) || b.character.level - a.character.level,
      constellation: (a, b) =>
        b.character.constellation - a.character.constellation || rarity(b) - rarity(a),
      mark: (a, b) => mark(b) - mark(a) || rarity(b) - rarity(a),
    }
  return rows
    .sort((a, b) => by[sort](a, b) || a.data.name.localeCompare(b.data.name, lang))
    .map(row => row.character)
}
