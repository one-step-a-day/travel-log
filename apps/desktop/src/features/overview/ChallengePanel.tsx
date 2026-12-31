// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Swords } from "lucide-react"
import { CardHeader } from "@/components/CardHeader"
import { Panel } from "@/components/Panel"
import type { Account } from "@/domain/account"
import { serverZone } from "@/domain/gameTime"
import { text } from "@/i18n"
import { AbyssCard } from "./AbyssCard"
import { StygianCard } from "./StygianCard"
import { TheaterCard } from "./TheaterCard"

const t = text.challenges

/**
 * The snapshot's Spiral Abyss and Imaginarium Theater periods and the Stygian Onslaught season
 * running now, a card each in its own color: one under another in one column, else side by side.
 */
export function ChallengePanel({ account, takenAt }: { account: Account; takenAt: number }) {
  const zone = serverZone(account.player?.uid)
  return (
    <Panel aria-label={t.title} className="min-w-0">
      <CardHeader title={t.title} icon={Swords} />
      <div className="grid grid-cols-1 gap-3 @[760px]/overview:grid-cols-3">
        <AbyssCard account={account} takenAt={takenAt} zone={zone} />
        <TheaterCard account={account} zone={zone} />
        <StygianCard account={account} takenAt={takenAt} zone={zone} />
      </div>
    </Panel>
  )
}
