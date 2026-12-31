// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; does not replace any upstream module.

/**
 * The bag statistics page's section system and judgement chain.
 *
 * Coexists with `domain/names.ts`'s `MATERIAL_TABS` (7 tabs) rather than
 * replacing it: that page browses by the game's own categories, this one
 * aggregates for the report's sections. Two sets of wording, no interference.
 *
 * ★ The order of the chain below must not be rearranged. The first hit
 *   returns and the rest of the rules never run; any reordering changes which
 *   section an item falls in. The chain is ported from this project's own
 *   verified report (`daily_report.py`'s `build_rows`), not guessed.
 *
 * Wording lives in `i18n`: this file keeps stable keys only, so a section
 * keeps its identity across languages and versions. The Chinese texts the
 * rules must match arrive as `BagStatRules`, they are not written here: this
 * module stays a pure function of its input, so it can be checked without the
 * bundled game data, and no file outside the i18n directory holds Chinese.
 */

/**
 * The report's sections, in their order on the page and in the tables.
 *
 * The first eight follow the icon library's own material taxonomy, which the
 * user built by hand over 832 entries: one item, one section, decided by use
 * and source rather than by region or rarity. Its "角色养成", "武器养成" and
 * "圣遗物养成" are three sections here rather than one, because a bag report
 * that lumps them cannot say whether a drop feeds a character or a weapon.
 * The last three are this report's own: dishes split off their speciality,
 * currencies are tracked for counting, and anything unplaced stays apart.
 *
 * ★ The icon library also keeps 19 wind gliders (装扮·风之翼), and they are not
 *   a section here. A glider is not a bag material at all — the snapshot's
 *   `materials` never holds one, the wardrobe's `gliders` counts them instead
 *   (see `domain/account.ts`) — so a section for them would print 0 rows
 *   forever. What the game's own `角色装扮` type does hold is 6 badges and
 *   companion decorations, which are ordinary items.
 */
export const BAGSTAT_SECTIONS = [
  "ingredient",
  "processed",
  "specialty",
  "ore",
  "wood",
  "furnish",
  "monster",
  "quest",
  "charDevelop",
  "weaponDevelop",
  "artifactDevelop",
  "dish",
  "chefDish",
  "item",
  "currency",
] as const
export type BagStatSection = (typeof BAGSTAT_SECTIONS)[number]

/**
 * Which classification the page groups by: this fork's own sections, or the
 * author's broad tabs (`domain/names.ts`'s `MATERIAL_TABS`). The rows are the
 * same either way; only the blocks they are drawn in change.
 */
export type BagStatGrouping = "sections" | "tabs"

/** Where an item no rule can place goes: a section of its own, never mixed into the totals. */
export const UNSORTED = "unsorted"

/** A specialty's region, in the order the game's regions opened. */
export const REGION_ORDER = [
  "mondstadt",
  "liyue",
  "inazuma",
  "sumeru",
  "fontaine",
  "natlan",
  "nodkrai",
  "snezhnaya",
] as const
export type Region = (typeof REGION_ORDER)[number]

const isRegion = (value: string): value is Region =>
  (REGION_ORDER as readonly string[]).includes(value)

/**
 * The texts the rules match, kept by hand in the data generator's `manual.ts`
 * (the one place Chinese is allowed) and handed in by the caller. A section key
 * is one of `BAGSTAT_SECTIONS`.
 */
export type BagStatRules = {
  /** A specialty's region, by the game's type text in Chinese. */
  regionTypes: Record<string, string>
  /** The wiki's item categories mapped onto sections. */
  officialCategories: Record<string, string>
  /** Sections fixed by hand, by display name. */
  sectionOverrides: Record<string, string>
  /** Fallbacks by the game's type text, in order; the broad word comes last. */
  typeWords: [string, string][]
  /** Development type words that are out of scope. */
  excludedTypeWords: string[]
  /** A talent book's family, as a source pattern. */
  talentBookPattern: string
  /** The prefix of the tea party series. */
  teaPartyPrefix: string
  /** The type texts that mean a finished dish rather than an ingredient. */
  foodTypeWords: string[]
  /** The one broad type word that means an ingredient, matched exactly. */
  ingredientTypeWord: string
}

/** The English enums the other source gives, for the same items. */
const TYPE_EN: Record<string, BagStatSection> = {
  food: "dish",
  cookingIngredient: "ingredient",
  material: "ingredient",
  forgingOre: "ore",
  weaponAscensionMaterial: "weaponDevelop",
  potion: "item",
}

const TYPE_EN_PREFIX: readonly (readonly [string, BagStatSection])[] = [
  ["localSpecialty", "specialty"],
]

const TYPE_EN_EXCLUDE = [
  "characterandweapon",
  "characterlevelup",
  "charactertalent",
  "characterascension",
  "weaponlevelup",
  "gadget",
  "questitem",
  "consumable",
  "adventureitem",
  "specialcurrency",
  "citystatessigil",
  "wishingitem",
  "challengeresultitem",
  "systemaccess",
]

/** Currencies left out of the statistics. Resin in all four grades is not counted. */
const CURRENCY = new Set([
  "OriginalResin",
  "RealmCurrency",
  "GenesisCrystal",
  "FragileResin",
  "LuckyCoin",
  "Resin",
  "CondensedResin",
  "TransientResin",
])

/** Currencies the user asked to track. */
const TRACKED_CURRENCY: Record<string, BagStatSection> = {
  Mora: "currency",
  Primogem: "currency",
}

/**
 * Furnishings are out of scope. Add a key here whenever another furnishing
 * starts moving.
 */
const EXCLUDE_FURNITURE = new Set([
  "FlowingSweetness",
  "WarmthWithinTheGrainTrough",
  "StableSupport",
  "NightWindsRoamWithEveningStars",
  "SteadySteps",
])

/** Quest items the same rule leaves out, which no type text tells apart. */
const EXCLUDE_UNTRACKED = new Set(["IntricatelyPatternedButton"])

/** Monster drops all sit in 112001~112999; judged by id, not by type text. */
const MONSTER_ID_MIN = 112001
const MONSTER_ID_MAX = 112999

/**
 * Ingredients and finished dishes share one food type, and the id does not
 * tell them apart on its own: four cooked dishes sit below 108000, beside the
 * raw food, while the seasoned grades of a dish are separate ids entirely.
 *
 * What does tell them apart is the quality prefix the game puts on a cooked
 * dish's name — 奇怪的 / 美味的. Every one of the 576 names carrying one is a
 * dish, and the 7 food names without one are every raw ingredient the game
 * types as food. So the prefix decides first, and only a name without one falls
 * back to the id range.
 */
const DISH_QUALITY_PREFIXES = ["奇怪的", "美味的", "好吃的"]

/** Where raw ingredients sit, for a food name that carries no quality prefix. */
const INGREDIENT_ID_MIN = 100000
const INGREDIENT_ID_MAX = 108000

/** What one judgement came to, with the rule that decided it, for checking. */
export type SectionHit = {
  section: BagStatSection | typeof UNSORTED
  /** The name of the rule that hit; undefined when nothing did. */
  source?: string
}

/** Whether every character is ASCII, which tells the English enums from the Chinese type texts. */
function isAscii(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 0x7f) return false
  }
  return true
}

/** A specialty's region from the game's type text, in either spelling. */
export function regionOf(type: string | undefined, rules: BagStatRules): Region | undefined {
  if (type === undefined) return undefined
  const zh = rules.regionTypes[type]
  if (zh !== undefined && isRegion(zh)) return zh
  // The same data spells a region with an English enum too.
  if (type.startsWith("localSpecialty")) {
    const rest = type.slice("localSpecialty".length)
    const key = rest.charAt(0).toLowerCase() + rest.slice(1)
    const at = ["mondstadt", "liyue", "inazuma", "sumeru", "fontaine", "natlan", "snezhnaya"].find(
      region => (region === "nodkrai" ? "nodKrai" : region) === key,
    )
    if (at !== undefined) return at as Region
    if (key === "nodKrai") return "nodkrai"
  }
  return undefined
}

/**
 * The fallback by the game's type text. The ingredient word must come last and
 * match exactly, or weapon and character materials would be misfiled.
 */
function sectionByType(
  type: string | undefined,
  id: number | undefined,
  name: string | undefined,
  rules: BagStatRules,
): BagStatSection | undefined {
  if (type === undefined || type === "") return undefined

  // The source files both raw ingredients and finished dishes under one food
  // type. A cooked dish carries a quality prefix; a raw ingredient does not.
  if (rules.foodTypeWords.includes(type)) {
    if (name !== undefined && DISH_QUALITY_PREFIXES.some(prefix => name.startsWith(prefix))) {
      return "dish"
    }
    if (id !== undefined && id >= INGREDIENT_ID_MIN && id < INGREDIENT_ID_MAX) return "ingredient"
    return "dish"
  }

  // The other source's English enums. A type text with no character outside
  // ASCII is that source's enum; the other source's type texts are Chinese.
  if (isAscii(type)) {
    const low = type.toLowerCase()
    if (TYPE_EN_EXCLUDE.some(kw => low.startsWith(kw))) return undefined
    for (const [prefix, section] of TYPE_EN_PREFIX) {
      if (low.startsWith(prefix.toLowerCase())) return section
    }
    return TYPE_EN[type]
  }

  if (rules.excludedTypeWords.some(kw => type.includes(kw))) return undefined
  for (const [kw, section] of rules.typeWords) {
    if (type.includes(kw)) return section as BagStatSection
  }
  if (type === rules.ingredientTypeWord) return "ingredient"
  return undefined
}

/** What a judgement is given. */
export type SectionInput = {
  /** The GOOD key, such as `Mora` or `Primogem`. */
  key: string
  /** The display name; the key stands in when the table lacks one. */
  name?: string
  /** The game's type text. */
  type?: string
  /** The wiki's own category, for items the game's data leaves untyped. */
  officialCat?: string | null
  /** The item id; rules that need it skip when it is missing. */
  id?: number
  /** Display name to section, the table this fork carries. */
  sectionMap?: Readonly<Record<string, string>>
  /** Dish to the character whose speciality it is. */
  chefMap?: Readonly<Record<string, string>>
  /** The texts the rules match. */
  rules: BagStatRules
}

/**
 * Which section an item falls in. The order of the steps is the chain's order
 * and must not be rearranged; see the note at the top of this file.
 */
export function sectionOf(item: SectionInput): SectionHit {
  const { key, name, type, id, rules } = item
  const zh = name

  // 1. Excluded: currencies not counted, furnishings, quest items
  if (CURRENCY.has(key) || EXCLUDE_FURNITURE.has(key) || EXCLUDE_UNTRACKED.has(key)) {
    return { section: UNSORTED, source: "excluded" }
  }

  // 2. Currencies the user asked to track
  const tracked = TRACKED_CURRENCY[key]
  if (tracked !== undefined) return { section: tracked, source: "trackedCurrency" }

  // 3. Sections the user fixed by hand
  if (zh !== undefined) {
    const fixed = rules.sectionOverrides[zh]
    if (fixed !== undefined && (BAGSTAT_SECTIONS as readonly string[]).includes(fixed)) {
      return { section: fixed as BagStatSection, source: "userOverride" }
    }
  }

  // 4. The table this fork carries
  let section: BagStatSection | undefined
  let source: string | undefined
  if (zh !== undefined && item.sectionMap !== undefined) {
    const found = item.sectionMap[zh]
    if (found !== undefined && (BAGSTAT_SECTIONS as readonly string[]).includes(found)) {
      section = found as BagStatSection
      source = "table"
    }
  }

  // 5. Talent books by name: a character's own, never a weapon's.
  if (section === undefined && zh !== undefined) {
    if (new RegExp(rules.talentBookPattern).test(zh)) {
      section = "charDevelop"
      source = "talentBook"
    }
  }

  // 6. Monster drops by id range
  if (section === undefined && id !== undefined && id >= MONSTER_ID_MIN && id <= MONSTER_ID_MAX) {
    section = "monster"
    source = "monsterIdRange"
  }

  // 7. The game's own category. The wiki's category counts first: the sigil
  // item's type is the enum `cityStatesSigil`, which the fallback below turns
  // away, and only its wiki category places it.
  if (section === undefined) {
    const cat = item.officialCat ?? type
    if (cat !== undefined && cat !== null && cat !== "") {
      const mapped = rules.officialCategories[cat]
      if (mapped !== undefined && (BAGSTAT_SECTIONS as readonly string[]).includes(mapped)) {
        section = mapped as BagStatSection
        source = "officialCategory"
      }
    }
  }

  // 8. The game type fallback
  if (section === undefined) {
    const fallback = sectionByType(type, id, zh, rules)
    if (fallback !== undefined) {
      section = fallback
      source = "typeFallback"
    }
  }

  // 9. Chef dishes. A table that says the item is something else is not overruled.
  let chef = chefFor(zh, item.chefMap)
  if (chef === "" && zh !== undefined && zh.startsWith(rules.teaPartyPrefix)) chef = "teaParty"
  if (chef !== "" && (section === undefined || section === "dish" || section === "chefDish")) {
    return { section: "chefDish", source: "chefDish" }
  }

  return section === undefined ? { section: UNSORTED } : { section, source }
}

/**
 * The character whose speciality a dish is, or "" when no table says.
 *
 * ★ The two sources spell the middle dot of a dish's name with different
 *   characters: the hand-kept table uses U+00B7, the game's own
 *   `MaterialExcelConfigData` uses U+30FB. The two look alike, so a plain
 *   lookup misses and a speciality silently falls back to the ordinary dish
 *   section instead of its chef. Both spellings are tried here rather than
 *   rewriting every name, so nothing else is touched.
 */
export function chefFor(
  zh: string | undefined,
  chefMap: Readonly<Record<string, string>> | undefined,
): string {
  if (zh === undefined || chefMap === undefined) return ""
  const direct = chefMap[zh]
  if (direct !== undefined) return direct
  const swapped = swapMiddleDot(zh)
  return swapped === zh ? "" : (chefMap[swapped] ?? "")
}

/** The same name with its middle dot in the other of the two spellings. */
export function swapMiddleDot(text: string): string {
  if (text.includes(MIDDLE_DOT_KATAKANA))
    return text.replaceAll(MIDDLE_DOT_KATAKANA, MIDDLE_DOT_LATIN)
  if (text.includes(MIDDLE_DOT_LATIN)) return text.replaceAll(MIDDLE_DOT_LATIN, MIDDLE_DOT_KATAKANA)
  return text
}

/** U+00B7, the spelling the hand-kept tables use. */
const MIDDLE_DOT_LATIN = "\u00B7"
/** U+30FB, the spelling the game's own data uses. */
const MIDDLE_DOT_KATAKANA = "\u30FB"

/** Whether the section splits further by region. */
export function isRegionSection(section: BagStatSection | typeof UNSORTED): boolean {
  return section === "specialty"
}

/** A section's rank; unsorted comes last. */
export function sectionRank(section: BagStatSection | typeof UNSORTED): number {
  const i = (BAGSTAT_SECTIONS as readonly string[]).indexOf(section)
  return i === -1 ? BAGSTAT_SECTIONS.length : i
}
