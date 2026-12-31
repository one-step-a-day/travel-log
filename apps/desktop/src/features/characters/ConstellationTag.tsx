// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { tagClass } from "@/components/Tag"
import { text } from "@/i18n"
import { MAX_CONSTELLATION } from "./order"

/** The constellation level as a small tag: gold at 6, plain at 0. */
export function ConstellationTag({ constellation }: { constellation: number }) {
  const tone =
    constellation >= MAX_CONSTELLATION ? "gold" : constellation > 0 ? "accent" : "default"
  return (
    <span className={tagClass({ tone })}>{text.characters.constellationValue(constellation)}</span>
  )
}
