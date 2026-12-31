// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Lock } from "lucide-react"
import { EmptyLine } from "@/components/EmptyState"
import { GameIcon } from "@/components/GameIcon"
import { iconTone, RarityChip } from "@/components/RarityChip"
import { Tip } from "@/components/Tip"
import { WeaponTooltip } from "@/components/WeaponTooltip"
import { formatStat, levelCap } from "@/domain/builds"
import type { Weapon } from "@/domain/good"
import { statName, weaponData, weaponPassive } from "@/domain/names"
import { weaponStats } from "@/domain/stats"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"

const t = text.characterDetail
const REFINEMENTS = [1, 2, 3, 4, 5]

/** The equipped weapon: icon, name, rarity, lock, level, ascension, stats, passive and refinement. */
export function WeaponCard({ weapon }: { weapon?: Weapon }) {
  return (
    <DetailCard title={t.weapon}>
      {weapon ? (
        <Equipped weapon={weapon} />
      ) : (
        <EmptyLine className="p-0">{text.characters.noWeapon}</EmptyLine>
      )}
    </DetailCard>
  )
}

function Equipped({ weapon }: { weapon: Weapon }) {
  const { key, level, ascension, refinement } = weapon
  const data = weaponData(key)
  const stats = weaponStats(weapon)
  const passive = weaponPassive(key, refinement)
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        {/* Hidden: the name next to it says the same. */}
        <span aria-hidden className="contents">
          <WeaponTooltip weaponKey={key} refinement={refinement}>
            <GameIcon
              icon={data.icon}
              label={data.name}
              className={cn("size-[52px] rounded-[12px] text-[20px]", iconTone(data.rarity))}
            />
          </WeaponTooltip>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <Tip whenCut content={data.name} className="truncate font-semibold text-[16px]">
              {data.name}
            </Tip>
            {data.rarity !== undefined && <RarityChip rarity={data.rarity} />}
          </div>
          <span className="tabular text-[12px] text-muted">
            {t.weaponLine(level, levelCap(ascension), ascension)}
          </span>
        </div>
        {weapon.lock && (
          <Tip content={t.locked} className="flex flex-none text-muted">
            <Lock role="img" aria-label={t.locked} className="size-[15px]" />
          </Tip>
        )}
      </div>
      {stats && (
        <div className="grid grid-cols-2 gap-2">
          <Stat name={text.weapons.baseAtk} value={formatStat("atk", stats.atk)} />
          {stats.sub && (
            <Stat
              name={statName(stats.sub.key)}
              value={formatStat(stats.sub.key, stats.sub.value)}
            />
          )}
        </div>
      )}
      {passive && (
        <WeaponTooltip
          weaponKey={key}
          refinement={refinement}
          className="items-center gap-2 text-[12px]"
        >
          <span className="flex-none text-muted">{t.passive}</span>
          <span className="min-w-0 truncate text-[13px]">{passive.name}</span>
          <span aria-hidden className="ml-auto flex flex-none gap-[3px]">
            {REFINEMENTS.map(n => (
              <span
                key={n}
                className={cn(
                  "size-2 rotate-45 rounded-[2px]",
                  n <= refinement
                    ? "bg-(--accent-text)"
                    : "border border-(--field-border) bg-surface-secondary",
                )}
              />
            ))}
          </span>
          <span className="tabular flex-none">{t.refinementRank(refinement)}</span>
        </WeaponTooltip>
      )}
    </div>
  )
}

function Stat({ name, value }: { name: string; value: string }) {
  return (
    <span className="glass-inset flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 rounded-[10px] bg-surface-secondary px-2.5 py-1.5 text-[12px] text-muted">
      <Tip whenCut content={name} className="min-w-0 truncate">
        {name}
      </Tip>
      <span className="tabular ml-auto font-semibold text-[14px] text-foreground">{value}</span>
    </span>
  )
}
