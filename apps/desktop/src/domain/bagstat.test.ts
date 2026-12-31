// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { collection, names } from "@/domain/gameData"
import namesTable from "@/generated/zh/names.json"
import {
  BAGSTAT_SECTIONS,
  type BagStatRules,
  regionOf,
  sectionOf,
  sectionRank,
  UNSORTED,
} from "./bagstat"
import { CHEF_DISHES } from "./names"

/**
 * The texts the rules match: the generated table carries them, and may hold
 * none here; BAGSTAT_RULES names another table to test, when set.
 */
const rules = (
  process.env.BAGSTAT_RULES === undefined
    ? namesTable
    : JSON.parse(readFileSync(process.env.BAGSTAT_RULES, "utf8"))
).bagStatRules as BagStatRules

/**
 * The chain's rules, checked one at a time and in the order they must run.
 * Each case names the rule that is expected to decide, so a reordering that
 * still lands on the same section cannot pass unnoticed.
 *
 * Text the rules match is Chinese; it is written as escapes because every
 * file outside the i18n directory must stay free of Chinese characters. A
 * comment gives each one's meaning.
 */
const hit = (item: Omit<Parameters<typeof sectionOf>[0], "rules">) => sectionOf({ ...item, rules })

/** Text the rules match, as escapes so this file holds no Chinese characters. */
const TEXT = {
  /** rye flour: an item the user filed by hand */
  ryeFlour: "\u9ED1\u9EA6\u7C89",
  /** a plain material */
  someMaterial: "\u67D0\u4E2A\u6750\u6599",
  /** cooking */
  cooking: "\u6599\u7406",
  /** ingredient and material */
  ingredient: "\u98DF\u6750 / \u7D20\u6750",
  /** processed ingredients */
  processed: "\u98DF\u6750\u52A0\u5DE5",
  /** regional specialty */
  specialty: "\u533A\u57DF\u7279\u4EA7",
  /** Mondstadt regional specialty */
  mondstadtSpecialty: "\u8499\u5FB7\u533A\u57DF\u7279\u4EA7",
  /** monster material */
  monster: "\u602A\u7269\u6750\u6599",
  /** character and weapon enhancement material */
  enhance: "\u89D2\u8272\u4E0E\u6B66\u5668\u57F9\u517B\u7D20\u6750",
  /** character talent material */
  talentMat: "\u89D2\u8272\u5929\u8D4B\u7D20\u6750",
  /** sigil */
  sigil: "\u4E03\u56FD\u5FBD\u5370",
  /** the ascended sample */
  ascendedSample: "\u5347\u626C\u6837\u672C\u00B7\u738B\u65CF",
  /** broken mask */
  brokenMask: "\u7834\u635F\u7684\u9762\u5177",
  /** a talent book */
  talentBook: "\u300C\u575A\u5FCD\u300D\u7684\u54F2\u5B66",
  /** a talent book that is not one */
  notTalentBook: "\u300C\u575A\u5FCD\u300D\u7684\u4E66",
  /** a tea party dish */
  teaParty: "\u8336\u4F1A\u5E8F\u66F2\u00B7\u62C9\u82B1\u5496\u5561",
  /** a chef's dish */
  chefDish: "\u76DB\u4E16\u592A\u5E73",
  /** a finished dish */
  dishType: "food",
  /** a cooked dish's name, with the game's quality prefix */
  seasonedDish: "\u7F8E\u5473\u7684\u9EC4\u91D1\u87F9",
  /** raw ingredient */
  rawIngredient: "\u98DF\u7269",
  /** the broad word for material */
  materialWord: "\u7D20\u6750",
  /** forging ore */
  oreType: "\u953B\u9020\u7528\u77FF\u77F3",
  /** ingredient type */
  ingredientType: "\u98DF\u6750",
  /** layering */
  layering: "\u5C42\u53E0",
} as const

describe("sectionOf: the order of the chain", () => {
  it("leaves out the currencies that are not counted", () => {
    expect(hit({ key: "OriginalResin" })).toEqual({ section: UNSORTED, source: "excluded" })
    expect(hit({ key: "CondensedResin" })).toEqual({ section: UNSORTED, source: "excluded" })
    expect(hit({ key: "TransientResin" })).toEqual({ section: UNSORTED, source: "excluded" })
  })

  it("leaves out furnishings", () => {
    expect(hit({ key: "StableSupport" })).toEqual({ section: UNSORTED, source: "excluded" })
  })

  it("counts Mora and Primogem as currency", () => {
    expect(hit({ key: "Mora" })).toEqual({ section: "currency", source: "trackedCurrency" })
    expect(hit({ key: "Primogem" })).toEqual({ section: "currency", source: "trackedCurrency" })
  })

  it("takes the user's own sections before the table", () => {
    const item = {
      key: "RyeFlour",
      name: TEXT.ryeFlour,
      sectionMap: { [TEXT.ryeFlour]: "ingredient" },
    }
    expect(hit(item)).toEqual({ section: "processed", source: "userOverride" })
  })

  it("takes the table before the name and type rules", () => {
    const item = {
      key: "Unknown",
      name: TEXT.someMaterial,
      type: TEXT.cooking,
      sectionMap: { [TEXT.someMaterial]: "weaponDevelop" },
    }
    expect(hit(item)).toEqual({ section: "weaponDevelop", source: "table" })
  })

  it("falls through a table that names a section it does not know", () => {
    const item = {
      key: "Unknown",
      name: TEXT.someMaterial,
      type: TEXT.ingredient,
      sectionMap: { [TEXT.someMaterial]: "not-a-section" },
    }
    expect(hit(item)).toEqual({ section: "ingredient", source: "typeFallback" })
  })

  it("takes monster drops by the id range, before any type text", () => {
    const item = {
      key: "Mask",
      name: TEXT.brokenMask,
      type: TEXT.enhance,
      id: 112005,
    }
    expect(hit(item)).toEqual({ section: "monster", source: "monsterIdRange" })
  })

  it("keeps the id range's boundaries", () => {
    expect(hit({ key: "a", id: 112000, type: TEXT.cooking }).section).toBe("dish")
    expect(hit({ key: "b", id: 112001 }).section).toBe("monster")
    expect(hit({ key: "c", id: 112999 }).section).toBe("monster")
    expect(hit({ key: "d", id: 113000, type: TEXT.cooking }).section).toBe("dish")
  })

  it("takes the game's own category before the type fallback", () => {
    const item = {
      key: "Sigil",
      name: TEXT.sigil,
      type: TEXT.sigil,
    }
    expect(hit(item)).toEqual({ section: "currency", source: "officialCategory" })
  })

  it("takes the wiki's category when the type text cannot place the item", () => {
    const item = {
      key: "CryoSigil",
      name: TEXT.sigil,
      type: "cityStatesSigil",
      officialCat: TEXT.sigil,
    }
    expect(hit(item)).toEqual({ section: "currency", source: "officialCategory" })
  })

  it("recognises a talent book by its name", () => {
    const item = { key: "PhilosophiesOfFortitude", name: TEXT.talentBook }
    expect(hit(item)).toEqual({ section: "charDevelop", source: "talentBook" })
  })

  it("keeps a name that only looks like a talent book out", () => {
    const item = { key: "Book", name: TEXT.notTalentBook }
    expect(hit(item).section).toBe(UNSORTED)
  })

  it("tells raw ingredients from finished dishes by the quality prefix first", () => {
    // ★ The id alone is not enough: four cooked dishes sit below 108000, beside
    //   the raw food, so an id-only rule files them as ingredients. A cooked
    //   dish always carries the game's quality prefix, an ingredient never does.
    const seasoned = {
      key: "DeliciousGoldenCrab",
      name: TEXT.seasonedDish,
      type: TEXT.dishType,
      id: 100244,
    }
    expect(hit(seasoned)).toEqual({ section: "dish", source: "typeFallback" })

    // A plainly-named dish in the dish range is a dish too.
    const plain = { key: "Dish", name: TEXT.someMaterial, type: TEXT.dishType, id: 108001 }
    expect(hit(plain)).toEqual({ section: "dish", source: "typeFallback" })

    // And a raw ingredient, which carries no prefix and sits low, stays one.
    const raw = { key: "Apple", name: TEXT.rawIngredient, type: TEXT.dishType, id: 100001 }
    expect(hit(raw)).toEqual({ section: "ingredient", source: "typeFallback" })
  })

  it("tells raw ingredients from finished dishes by the id when no prefix says", () => {
    const low = { key: "a", name: TEXT.someMaterial, type: TEXT.dishType, id: 101230 }
    const high = { key: "b", name: TEXT.someMaterial, type: TEXT.dishType, id: 132001 }
    expect(hit(low).section).toBe("ingredient")
    expect(hit(high).section).toBe("dish")
  })

  it("takes the region from the type text, in both spellings", () => {
    expect(regionOf(TEXT.mondstadtSpecialty, rules)).toBe("mondstadt")
    expect(regionOf("localSpecialtyMondstadt", rules)).toBe("mondstadt")
    expect(hit({ key: "a", name: TEXT.brokenMask, type: TEXT.mondstadtSpecialty })).toEqual({
      section: "specialty",
      source: "typeFallback",
    })
  })

  it("leaves out the development type words", () => {
    const item = { key: "a", name: TEXT.ascendedSample, type: TEXT.enhance }
    expect(hit(item).section).toBe(UNSORTED)
  })

  it("places the broad material word last, matching it exactly", () => {
    expect(hit({ key: "a", name: TEXT.brokenMask, type: TEXT.materialWord }).section).toBe(
      "ingredient",
    )
    // A word containing it must not be taken for it.
    expect(hit({ key: "b", name: TEXT.brokenMask, type: TEXT.enhance }).section).toBe(UNSORTED)
  })

  it("places an item nothing matches as unsorted, with no rule named", () => {
    expect(hit({ key: "a", name: TEXT.brokenMask })).toEqual({ section: UNSORTED })
  })

  it("makes a tea party dish a chef dish, before any other fallback", () => {
    const item = { key: "a", name: TEXT.teaParty, type: TEXT.dishType }
    expect(hit(item)).toEqual({ section: "chefDish", source: "chefDish" })
  })

  it("makes a chef's dish a chef dish, and one the table filed elsewhere stays put", () => {
    const chefMap = { [TEXT.chefDish]: "zhongli" }
    expect(hit({ key: "a", name: TEXT.chefDish, chefMap })).toEqual({
      section: "chefDish",
      source: "chefDish",
    })
    const filed = {
      key: "b",
      name: TEXT.chefDish,
      sectionMap: { [TEXT.chefDish]: "weaponDevelop" },
      chefMap,
    }
    expect(hit(filed)).toEqual({ section: "weaponDevelop", source: "table" })
  })

  it("lets a chef's dish that the table called a dish become a chef dish", () => {
    const chefMap = { [TEXT.chefDish]: "zhongli" }
    const item = {
      key: "a",
      name: TEXT.chefDish,
      type: TEXT.cooking,
      sectionMap: { [TEXT.chefDish]: "dish" },
      chefMap,
    }
    expect(hit(item)).toEqual({ section: "chefDish", source: "chefDish" })
  })
})

describe("the sections and their order", () => {
  it("ranks sections in their printed order, unsorted last", () => {
    expect(sectionRank("ingredient")).toBe(0)
    // Every section takes the rank of its own place, with no gap: the order the
    // page prints is the order the rows sort by.
    const ranks = BAGSTAT_SECTIONS.map(section => sectionRank(section))
    expect(ranks).toEqual(BAGSTAT_SECTIONS.map((_section, i) => i))
    // Unsorted ranks past the last printed section, so it always sorts last
    // however the list grows.
    expect(sectionRank(UNSORTED)).toBe(BAGSTAT_SECTIONS.length)
  })

  it("lists the sections once each", () => {
    expect(new Set(BAGSTAT_SECTIONS).size).toBe(BAGSTAT_SECTIONS.length)
  })
})

describe("the chef dish table", () => {
  it("maps every speciality dish the recipes list to its character", () => {
    const materials = names.materials as Record<string, { name: string }>
    const characters = names.characters as Record<string, { name: string }>
    const specials = collection.recipes.flatMap(recipe =>
      "special" in recipe && recipe.special ? [recipe.special] : [],
    )
    expect(specials.length).toBeGreaterThan(100)
    for (const special of specials) {
      const dish = materials[special.dish]?.name
      const chef = characters[special.character]?.name
      expect(dish, special.dish).toBeDefined()
      expect(chef, special.character).toBeDefined()
      expect(CHEF_DISHES[dish ?? ""], dish).toBe(chef)
    }
  })
})
