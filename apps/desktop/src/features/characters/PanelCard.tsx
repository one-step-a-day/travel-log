// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Info } from "lucide-react"
import { EmptyLine } from "@/components/EmptyState"
import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { Tip } from "@/components/Tip"
import { WeaponTooltip } from "@/components/WeaponTooltip"
import { formatStat } from "@/domain/builds"
import type { Weapon } from "@/domain/good"
import { characterData, statName, statShort, weaponData } from "@/domain/names"
import { type CharacterStats, weaponStats } from "@/domain/stats"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"
import { type StatRow, statRows } from "./detail"

const t = text.characterDetail

type Props = {
  characterKey: string
  /** None for a character the game data has no stats of. */
  stats: CharacterStats | undefined
  weapon: Weapon | undefined
}

/** The panel's stats, worked out from game data, over the weapon: two columns in narrow windows. */
export function PanelCard({ characterKey, stats, weapon }: Props) {
  const rows = stats && statRows(stats, characterData(characterKey).element)
  return (
    <DetailCard
      title={t.panel}
      lead={
        rows && (
          <Tip content={t.statsHint} className="flex rounded-full">
            <Info role="img" aria-label={t.statsHint} size={13} />
          </Tip>
        )
      }
      className="min-w-0"
    >
      {rows ? (
        <ul className="grid flex-1 auto-rows-[minmax(28px,1fr)] grid-cols-2 gap-x-6 min-[1000px]:grid-cols-1">
          {rows.map(row => (
            <Stat key={row.key} row={row} />
          ))}
        </ul>
      ) : (
        <EmptyLine className="flex-1 items-start p-0">{t.noStats}</EmptyLine>
      )}
      <div className="pt-2.5">
        {weapon ? (
          <Equipped weapon={weapon} />
        ) : (
          <EmptyLine className="p-0">{text.characters.noWeapon}</EmptyLine>
        )}
      </div>
    </DetailCard>
  )
}

function Stat({ row: { key, total, base, bonus } }: { row: StatRow }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5 border-(--separator) border-b text-[13px]">
      <Tip content={statName(key)} className="flex-none text-muted">
        {statShort(key, true)}
      </Tip>
      {base !== undefined && (
        <span className="tabular min-w-0 truncate text-[11px] text-muted">
          {base}
          {bonus !== undefined && <span className="ml-1 text-(--ok)">{t.statBonus(bonus)}</span>}
        </span>
      )}
      <span className="tabular ml-auto flex-none font-semibold">{total}</span>
    </li>
  )
}

function Equipped({ weapon }: { weapon: Weapon }) {
  const { key, level, refinement } = weapon
  const { name, icon, rarity } = weaponData(key)
  const stats = weaponStats(weapon)
  const amounts = stats && [
    `${statShort("atk")} ${formatStat("atk", stats.atk)}`,
    ...(stats.sub
      ? [`${statShort(stats.sub.key, true)} ${formatStat(stats.sub.key, stats.sub.value)}`]
      : []),
  ]
  return (
    <WeaponTooltip weaponKey={key} refinement={refinement} className="w-full items-center gap-2.5">
      {/* Hidden: the name beside it says the same. */}
      <span aria-hidden className="contents">
        <GameIcon
          icon={icon}
          label={name}
          className={cn("size-11 rounded-[8px] text-[16px]", iconTone(rarity))}
        />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate font-semibold text-[13px]">{name}</span>
          <span className="tabular flex-none text-[12px] text-muted">
            {`${t.talentLevel(level)} · ${text.characters.refinement(refinement)}`}
          </span>
        </span>
        {amounts && (
          <span className="tabular truncate text-[12px] text-muted">{amounts.join(" · ")}</span>
        )}
      </span>
    </WeaponTooltip>
  )
}
