// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Lock, Sword } from "lucide-react"
import { memo, type ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { GameIcon, initial } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { tagClass } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { WeaponTooltip } from "@/components/WeaponTooltip"
import { formatStat, levelCap } from "@/domain/builds"
import { statName, statShort } from "@/domain/names"
import { weaponStats } from "@/domain/stats"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { MAX_REFINEMENT, maxLevel, type WeaponRow } from "./order"

const t = text.weapons

/** The rarity's color, faint, from the card's top right corner; five stars take it on the edge too. */
const TINTS: Record<number, string> = {
  5: "border-[color-mix(in_srgb,var(--tint)_26%,var(--border))] [--tint:var(--rarity-5-tint)]",
  4: "[--tint:var(--rarity-4-tint)]",
  3: "[--tint:var(--rarity-3-tint)]",
}

/** The weapons as a grid of cards, the other view of the table. */
export function WeaponCards({ rows }: { rows: readonly WeaponRow[] }) {
  return (
    <section
      aria-label={t.cards}
      className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3"
    >
      {rows.map(row => (
        <Card key={row.id} row={row} />
      ))}
    </section>
  )
}

/** Cards whose row is unchanged are skipped when a filter changes. */
const Card = memo(WeaponCard)

function WeaponCard({ row }: { row: WeaponRow }) {
  const { weapon, rarity, wielder } = row
  const top = maxLevel(row)
  const tint = rarity !== undefined && TINTS[rarity]
  return (
    // Cards out of view skip layout and paint, as the artifact cards do.
    <article
      className={cn(
        "glass flex h-[78px] min-w-0 items-center gap-3 soft-12 border border-border bg-surface px-3 [contain-intrinsic-size:auto_78px] [content-visibility:auto]",
        tint,
        tint &&
          "bg-[image:radial-gradient(110%_150%_at_100%_0%,color-mix(in_srgb,var(--tint)_20%,transparent),transparent_62%)]",
      )}
    >
      <span className="relative flex-none">
        {/* Hidden: the name next to it says the same. */}
        <span aria-hidden className="contents">
          <WeaponTooltip weaponKey={weapon.key} refinement={weapon.refinement}>
            <GameIcon
              icon={row.icon}
              label={row.name}
              className={cn("size-14 rounded-[12px] text-[20px]", iconTone(rarity))}
            />
          </WeaponTooltip>
        </span>
        {wielder && (
          <GameIcon
            icon={wielder.icon}
            label={text.artifacts.wielder(wielder.name)}
            placeholder={initial(wielder.name)}
            className="-right-1.5 -bottom-[5px] absolute size-[26px] rounded-full bg-overlay text-[11px] text-foreground ring-2 ring-(--overlay)"
          />
        )}
      </span>
      <div className="flex h-14 min-w-0 flex-1 flex-col justify-between">
        <div className="flex min-w-0 items-center gap-1.5">
          <Tip
            as="h2"
            whenCut
            content={row.name}
            className="min-w-0 truncate font-semibold text-[14px] leading-[21px]"
          >
            {row.name}
          </Tip>
          <span
            className={tagClass({
              tone:
                weapon.refinement >= MAX_REFINEMENT
                  ? "gold"
                  : weapon.refinement > 1
                    ? "accent"
                    : "default",
            })}
          >
            {text.characters.refinement(weapon.refinement)}
          </span>
          {weapon.lock && (
            <Tip content={t.locked} className="ml-auto flex flex-none text-muted">
              <Lock role="img" aria-label={t.locked} className="size-3.5" />
            </Tip>
          )}
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-muted leading-[17px]">
          <span className="text-[11px]">{t.columns.level}</span>
          <span className="tabular">
            <span className="font-semibold text-[14px] text-foreground">{weapon.level}</span>
            {t.levelCap(levelCap(weapon.ascension))}
          </span>
          <Bar
            value={weapon.level / top}
            tone={weapon.level >= top ? "gold" : "accent"}
            faint
            className="h-[3px] min-w-0 flex-1"
          />
        </div>
        <Stats row={row} />
      </div>
    </article>
  )
}

/** The base ATK and the substat at the weapon's level; none for weapons the data lacks. */
function Stats({ row }: { row: WeaponRow }) {
  const stats = weaponStats(row.weapon)
  if (!stats) return null
  const { atk, sub } = stats
  return (
    <div className="flex items-center gap-3 whitespace-nowrap text-[12px] text-muted leading-[18px]">
      <Stat name={t.baseAtk} value={formatStat("atk", atk)}>
        <Sword aria-hidden size={13} />
      </Stat>
      {sub && (
        <Stat name={statName(sub.key)} value={formatStat(sub.key, sub.value)}>
          <span aria-hidden>{statShort(sub.key, true)}</span>
        </Stat>
      )}
    </div>
  )
}

function Stat({ name, value, children }: { name: string; value: string; children: ReactNode }) {
  return (
    <Tip content={name} className="flex items-center gap-1">
      {children}
      <span className="sr-only">{name}</span>
      <span className="tabular font-semibold text-foreground">{value}</span>
    </Tip>
  )
}
