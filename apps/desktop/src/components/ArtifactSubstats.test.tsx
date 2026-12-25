// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import type { Artifact } from "@/domain/good"
import { text } from "@/i18n"
import { ArtifactSubstats } from "./ArtifactSubstats"
import { SubstatHitBadge } from "./SubstatHitBadge"

const base: Artifact = {
  setKey: "FakeSet",
  slotKey: "flower",
  level: 20,
  rarity: 5,
  mainStatKey: "hp",
  location: "",
  lock: false,
  substats: [
    { key: "critRate_", value: 17.5 },
    { key: "critDMG_", value: 7.8 },
    { key: "hp", value: 299 },
    { key: "def_", value: 5.8 },
  ],
  unactivatedSubstats: [],
  astralMark: false,
  elixirCrafted: false,
}

describe("SubstatHitBadge", () => {
  it("shows the hit count with its meaning on hover, and nothing for zero or unknown", () => {
    const hit = renderToStaticMarkup(<SubstatHitBadge hits={5} />)
    expect(hit).toContain(text.artifacts.upgradeHits(5))
    expect(hit).toContain(">5<")
    expect(renderToStaticMarkup(<SubstatHitBadge hits={0} />)).toBe("")
    expect(renderToStaticMarkup(<SubstatHitBadge hits={undefined} />)).toBe("")
  })
})

describe("ArtifactSubstats", () => {
  it("marks the hit substats when the roll record is present", () => {
    const html = renderToStaticMarkup(
      <ArtifactSubstats artifact={{ ...base, rolls: "041424340403040401" }} />,
    )
    expect(html).toContain(text.artifacts.upgradeHits(5))
    expect(html).not.toContain(text.artifacts.upgradeHits(0))
    const plain = renderToStaticMarkup(<ArtifactSubstats artifact={base} />)
    expect(plain).not.toContain("rounded-full bg-(--gold-fg)")
  })
})
