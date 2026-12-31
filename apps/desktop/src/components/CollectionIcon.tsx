// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { cn } from "@/lib/cn"
import { GameIcon } from "./GameIcon"

/** What stands for each part of the collection: a thing of its own in the game, by its icon. */
const ICONS = {
  // The emblem of Mortal Travails: Series I.
  achievements: "UI_AchievementIcon_A001",
  // The Serenitea Pot.
  furnishings: "UI_ItemIcon_220026",
  // A traveler's notebook.
  anecdotes: "UI_ItemIcon_121727",
  // The Story Key.
  quests: "UI_ItemIcon_107",
  // The first card.
  arcana: "UI_RoleCombat_Tarot_01",
  spincrystals: "UI_ItemIcon_BGM_Common",
  // Sticky Honey Roast.
  cooking: "UI_ItemIcon_Recipe_2005",
  // A Glaze Medaka.
  fishing: "UI_ItemIcon_131001",
  outfits: "UI_ItemIcon_193",
  // The Gliding Manual: no host has the gliders' own.
  gliders: "UI_ItemIcon_100236",
  // King of Invokations, the novel of the card game.
  tcgCards: "UI_ItemIcon_120336",
  livingBeings: "UI_AnimalIcon_Fox_01",
} as const

type Props = {
  of: keyof typeof ICONS
  /** The name beside it, whose first character shows until the icon loads. */
  label: string
  className?: string
}

/** A part of the collection as a thing from the game. For the eye only: its name is beside it. */
export function CollectionIcon({ of, label, className }: Props) {
  return (
    <span aria-hidden className="contents">
      <GameIcon
        icon={ICONS[of]}
        label={label}
        // An emblem drawn for the game's dark panels, unlike the rest.
        glyph={of === "achievements"}
        className={cn("[&_img]:object-contain", className)}
      />
    </span>
  )
}
