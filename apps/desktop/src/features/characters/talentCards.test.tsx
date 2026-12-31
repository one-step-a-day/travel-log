// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import type { Character } from "@/domain/good"
import { constellations, questPassive } from "@/domain/names"
import { questName } from "@/domain/quests"
import { text } from "@/i18n"
import { ConstellationPreview, TalentPreview, TalentsCard } from "./TalentCards"

const t = text.characterDetail
const hero = (key: string, constellation = 0): Character => ({
  key,
  level: 90,
  ascension: 6,
  constellation,
  talent: { auto: 1, skill: 1, burst: 1 },
})
const VENTI = questPassive("Venti")?.quest ?? 0
const DONE = new Set([VENTI])
const name = questName(VENTI) ?? ""

describe("what a quest adds to a constellation or a talent", () => {
  const second = (quests: ReadonlySet<number> | undefined, constellation = 6) =>
    renderToStaticMarkup(
      <ConstellationPreview character={hero("Venti", constellation)} quests={quests} n={2} />,
    )

  it("follows the plain text under the game's name for it, and counts once the quest is done", () => {
    const { text: plain = "", enhanced = "" } = constellations("Venti")[1] ?? {}
    const html = second(DONE)
    expect(html.indexOf(enhanced)).toBeGreaterThan(html.indexOf(plain))
    expect(html).toContain(questPassive("Venti")?.name)
    expect(html).toContain(t.enhancedWhole)
    expect(html).toContain(t.enhancedOn)
    expect(html).not.toContain(t.enhancedAfter(name))
    expect(html).toContain("border-(--ok)")
  })

  it("does not count for a constellation not activated, and asks for that too", () => {
    const done = second(DONE, 1)
    expect(done).toContain(t.enhancedOnce.activated)
    expect(done).not.toContain("--ok")
    expect(second(new Set(), 1)).toContain(t.enhancedAfterBoth.activated(name))
  })

  it("names the quest while it is not done, or the quests were not read", () => {
    for (const quests of [new Set<number>(), undefined]) {
      expect(second(quests)).toContain(t.enhancedAfter(name))
      expect(second(quests)).not.toContain(t.enhancedOn)
    }
  })

  it("is there for a talent, and not for a character no quest changes", () => {
    const auto = (key: string) =>
      renderToStaticMarkup(<TalentPreview character={hero(key)} quests={DONE} talent="auto" />)
    expect(auto("Venti")).toContain(t.enhancedOn)
    expect(auto("HuTao")).not.toContain(t.enhancedOn)
  })
})

describe("TalentsCard", () => {
  it("lists the passive talent a quest unlocks", () => {
    const card = (key: string) =>
      renderToStaticMarkup(<TalentsCard character={hero(key)} quests={undefined} />)
    expect(card("Venti")).toContain(questPassive("Venti")?.name)
    expect(card("HuTao").split("line-clamp-2")).toHaveLength(4)
    expect(card("Venti").split("line-clamp-2")).toHaveLength(5)
  })
})
