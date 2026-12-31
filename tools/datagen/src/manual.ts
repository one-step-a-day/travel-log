// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// How the game's Chinese text marks test and retired items.
export const unusedItem = /^\(test\)|（废弃）/

// The bag statistics page sections live in ./bagstatSections.ts, generated from the
// icon library's own taxonomy (832 entries, one section each). They are not kept here:
// the library is the source of truth, and its `材料分类清单.csv` is the file to edit.

// Dishes that are one character's speciality and that no recipe lists. The recipes name every
// other speciality dish and its character (cooking.ts, read in main.ts); this list keeps only
// what falls outside them — Escoffier's event dishes. The bag statistics page files these under
// chef dishes too.
export const chefDishes: Record<string, string> = {
  一捧绿野: "爱可菲",
  白浪拂沙: "爱可菲",
  鎏金殿堂: "爱可菲",
  雾凇秋分: "爱可菲",
}

// The bag statistics page's rules that must match the game's own Chinese text: a region's type text,
// the wiki's item categories, the fallback type words, and the names that mark a talent book or the
// tea party series. Kept here because the rest of the source must stay free of Chinese; the rules
// themselves live in domain/bagstat.ts and read these.

/** A specialty's region, by the game's type text in Chinese. */
export const regionTypes: Record<string, string> = {
  蒙德区域特产: "mondstadt",
  璃月区域特产: "liyue",
  稻妻区域特产: "inazuma",
  须弥区域特产: "sumeru",
  枫丹区域特产: "fontaine",
  纳塔区域特产: "natlan",
  // ★ Upstream v0.6.0's own game tables held two regions this fork's rules did not
  //   name, so 10 specialities in the real snapshots came back with no region and
  //   were listed in a block of their own: 至冬's 4 and 挪德卡莱's 6. `REGION_ORDER`
  //   and both `i18n` files already knew both regions — only this table was behind.
  至冬区域特产: "snezhnaya",
  挪德卡莱区域特产: "nodkrai",
}

/** The wiki's item categories mapped onto the page's sections. */
export const officialCategories: Record<string, string> = {
  // A talent book feeds a character, never a weapon: the section says which of
  // the three ascension families it is, so the report can answer that question.
  角色天赋素材: "charDevelop",
  角色经验素材: "charDevelop",
  角色突破素材: "charDevelop",
  角色培养素材: "charDevelop",
  武器强化素材: "weaponDevelop",
  武器突破素材: "weaponDevelop",
  圣遗物强化素材: "artifactDevelop",
  七国徽印: "currency",
  消耗品: "item",
  冒险道具: "item",
  任务道具: "item",
  // The other source names these with the English enum `potion`, and the report this fork
  // reproduces files them under 道具. The game's own bag page puts them under food, so the
  // type's own tab cannot decide this one: the established report wins.
  药剂: "item",
}

/** Section overrides by display name: items no rule can place, decided by hand. */
export const sectionOverrides: Record<string, string> = {
  黑麦粉: "processed",
  // The seven sigils: six arrive through the icon library's table, and the
  // seventh has no row there yet. Its type text is 徽印, which the fallback
  // turns away, so it is placed here rather than by loosening a shared word.
  月之印: "currency",
  // A billet casket holds a weapon billet, and the library files every billet
  // under 武器养成. The three caskets carry no type text at all; 北陆 is already
  // placed by the library's table, these two are not.
  央陆原胚之匣: "weaponDevelop",
  垠土原胚之匣: "weaponDevelop",
  // A mask that holds a memory is a forging blueprint, not a monster drop: the
  // three masks the library files under 怪物材料 are dropped ones (不祥的/污秽的/
  // 破损的面具), and this one is not among them.
  附有记忆的面具: "item",
}

/** The fallback by the game's type text, in this order; a broad word must come last. */
export const typeWords: [string, string][] = [
  ["区域特产", "specialty"],
  ["怪物", "monster"],
  ["料理", "dish"],
  ["锻造用矿石", "ore"],
  ["食材", "ingredient"],
  // The icon library's "小道具与消耗品" covers usable and event items, the
  // adeptal familiars, treasure compasses, fishing gear and fireworks. These
  // game types have no other home, and leaving them unsorted hid them.
  ["小道具", "item"],
  ["贵重物品", "item"],
  ["精炼材料", "item"],
  ["鱼竿", "item"],
  ["鱼饵", "item"],
  ["鱼", "item"],
  ["烟花", "item"],
  // The game files these under types of their own, and the icon library keeps
  // every one of them: a recipe or a furnishing blueprint is a usable item, a
  // furnishing print is not a furnishing being held, and a character outfit is
  // decoration rather than material. A crafting blueprint is not the craft
  // itself, so 图纸 never means 武器养成 on its own — the four-grade weapon
  // families are already placed by name in the icon library's table.
  ["摆设图纸", "item"],
  ["摆设套装图纸", "item"],
  ["锻造图纸", "item"],
  ["合成图纸", "item"],
  ["食谱", "item"],
  ["任务物品", "quest"],
  // A festival material is an event item, not a local specialty: it is handed
  // out by the event rather than gathered in a region.
  ["海灯节材料", "item"],
  // ★ 角色装扮 is not a glider. The type holds 6 items in this data — 徽章·宿影花 /
  //   虹滴晶 / 豚兽, 伙伴·独占 / 共享, 无装饰 — and not one of them is a wind glider.
  //   The 19 gliders are placed by name in the icon library's table instead, so
  //   filing this type as outfit put the badges and companions under 装扮·风之翼
  //   beside them, which is what the user saw and asked about. An outfit is a
  //   decoration the bag carries like any other item.
  ["角色装扮", "item"],
]

/**
 * Development material type words are out of scope.
 *
 * Each names a whole ascension family rather than its family word alone: every
 * ascension type text contains its full family name (角色天赋素材, 武器突破素材),
 * while 角色装扮 contains none of them — the broad word 角色 would turn the
 * outfits away as well.
 */
export const excludedTypeWords: string[] = [
  "角色培养",
  "角色经验",
  "角色突破",
  "角色天赋",
  "武器强化",
  "武器突破",
  "圣遗物强化",
  "冒险道具",
]

/** A talent book's family, by its name. */
export const talentBookPattern = "^「.+」的(教导|指引|哲学)$"

/** The tea party series belongs to one character's chef dishes as a whole. */
export const teaPartyPrefix = "茶会序曲"

/** The two type texts that mean a finished dish rather than an ingredient. */
export const foodTypeWords: string[] = ["food", "食物"]

/** The one broad type word that means an ingredient, matched exactly. */
export const ingredientTypeWord = "素材"

/**
 * Every Chinese text the bag statistics page's rules must match, in one place: the data generator
 * writes it into `names.json`, so the app itself never has to hold Chinese outside `i18n`.
 */
export const bagStatRules = {
  regionTypes,
  officialCategories,
  sectionOverrides,
  typeWords,
  excludedTypeWords,
  talentBookPattern,
  teaPartyPrefix,
  foodTypeWords,
  ingredientTypeWord,
}
