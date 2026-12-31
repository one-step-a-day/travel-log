// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { GameIcon } from "@/components/GameIcon"
import { materialData } from "@/domain/names"

type Props = { of: "OriginalResin" | "CondensedResin"; className: string }

/** The game's icon of a resin, beside its number. */
export function ResinIcon({ of, className }: Props) {
  const { name, icon } = materialData(of)
  return <GameIcon icon={icon} label={name} className={className} />
}
