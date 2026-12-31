// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Gem, type LucideIcon, Sword, Users } from "lucide-react"
import { Fragment, type ReactNode } from "react"
import { CardHeader } from "@/components/CardHeader"
import { ElementIcon } from "@/components/ElementIcon"
import { GlyphIcon } from "@/components/GlyphIcon"
import { LinkButton } from "@/components/LinkButton"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import { WEAPON_TYPE_ICONS } from "@/domain/elements"
import { SLOT_ICONS } from "@/domain/good"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { navigate, type PageKey } from "@/lib/route"
import { artifactRoster, characterRoster, type Roster, weaponRoster } from "./roster"

const t = text.roster

/** A rarity's color where its count is written. */
const STARS: Record<number, string> = {
  5: "text-(--gold-fg)",
  4: "text-(--purple-fg)",
  3: "text-(--accent-hover)",
}
/** The four bands' colors, the best first. */
const FILLS = [
  "bg-(--gold-fill)",
  "bg-(--accent-hover)",
  "bg-[color-mix(in_oklab,var(--accent-hover)_45%,var(--surface-tertiary))]",
  "bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)]",
]

/**
 * What the account has, a card each for characters, weapons and artifacts: the count, by rarity,
 * one more number, a bar of four bands by level, and a row by element, type or slot. A snapshot
 * that kept only its summary has the counts alone.
 */
export function RosterCards({ account, snapshot }: { account?: Account; snapshot: Snapshot }) {
  const characters = account && characterRoster(account)
  const weapons = account && weaponRoster(account)
  const artifacts = account && artifactRoster(account)
  const { summary } = snapshot
  return (
    <section aria-label={t.label} className="grid grid-cols-3 gap-4">
      <RosterCard
        title={t.characters}
        icon={Users}
        link={t.allCharacters}
        page="characters"
        total={characters?.total ?? summary.characters}
        roster={characters}
        side={t.maxFriendship}
        tiers={t.levels}
        kinds={characters?.kinds.map(({ kind, count }) => ({
          key: kind,
          count,
          // The icon names itself in a tip of its own.
          icon: <ElementIcon element={kind} className="size-5 text-[12px]" />,
        }))}
      />
      <RosterCard
        title={t.weapons}
        icon={Sword}
        link={t.allWeapons}
        page="weapons"
        total={weapons?.total ?? summary.weapons}
        roster={weapons}
        side={t.refinementFive}
        tiers={t.weaponLevels}
        kinds={weapons?.kinds.map(({ kind, count }) => ({
          key: kind,
          count,
          name: text.game.weaponTypes[kind],
          icon: <GlyphIcon icon={WEAPON_TYPE_ICONS[kind]} className="size-5" />,
        }))}
      />
      <RosterCard
        title={t.artifacts}
        icon={Gem}
        link={t.allArtifacts}
        page="artifacts"
        total={artifacts?.total ?? summary.artifacts}
        roster={artifacts}
        note={
          artifacts?.lowerLeftOut && (
            <Tip content={t.lowerLeftOutHint} className="underline decoration-dotted">
              {t.lowerLeftOut}
            </Tip>
          )
        }
        side={t.equipped}
        tiers={t.enhanced}
        kinds={artifacts?.kinds.map(({ kind, count }) => ({
          key: kind,
          count,
          name: text.game.slots[kind],
          icon: <GlyphIcon icon={SLOT_ICONS[kind]} className="size-5" />,
        }))}
      />
    </section>
  )
}

type Kind = { key: string; count: number; icon: ReactNode; name?: string }

type CardProps = {
  title: string
  icon: LucideIcon
  link: string
  page: PageKey
  total: number
  /** Missing when the snapshot kept only its summary. */
  roster?: Roster<string>
  /** After the counts by rarity, in the same muted line. */
  note?: ReactNode
  /** What the roster's side number counts. */
  side: string
  /** The four bands' names. */
  tiers: readonly string[]
  kinds?: Kind[]
}

function RosterCard({
  title,
  icon,
  link,
  page,
  total,
  roster,
  note,
  side,
  tiers,
  kinds,
}: CardProps) {
  return (
    <Panel className="min-w-0 gap-2">
      <CardHeader title={title} icon={icon}>
        {/* Three cards in one column's width leave room for the arrow alone. */}
        <LinkButton
          label={link}
          onPress={() => navigate(page)}
          labelClassName="@max-[760px]/overview:hidden"
        />
      </CardHeader>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[12px] text-muted tabular">
        <span className="font-semibold text-[32px] text-foreground leading-[1.1]">
          {formatNumber(total)}
        </span>
        {roster && (
          <span>
            {roster.stars.map(({ star, count }, i) => (
              <Fragment key={star}>
                {i > 0 && " · "}
                <span className={STARS[star]}>{text.game.rarity(star)}</span>{" "}
                <Count value={count} />
              </Fragment>
            ))}
            {note && <> · {note}</>}
          </span>
        )}
        {roster?.side !== undefined && (
          <span className="ml-auto">
            {side} <Count value={roster.side} />
          </span>
        )}
      </div>
      {roster && <Bands counts={roster.tiers} names={tiers} />}
      {kinds && (
        <ul className="mt-1 flex justify-around gap-1 border-(--separator) border-t pt-3">
          {kinds.map(({ key, count, icon, name }) => (
            <Tip key={key} as="li" content={name} className="flex flex-col items-center gap-1">
              {icon}
              {name && <span className="sr-only">{name}</span>}
              <span className="font-semibold text-[11px] tabular">{formatNumber(count)}</span>
            </Tip>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Count({ value }: { value: number }) {
  return <b className="font-semibold text-foreground">{formatNumber(value)}</b>
}

/** The four bands as one bar, and under it each band's name and count. */
function Bands({ counts, names }: { counts: readonly number[]; names: readonly string[] }) {
  // Nothing to share out draws as one faint band.
  const widths = counts.some(n => n > 0) ? counts : counts.map((_, i) => (i === 3 ? 1 : 0))
  return (
    <>
      <span aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-[4px]">
        {widths.map(
          (n, i) =>
            n > 0 && (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the four bands never reorder
                key={i}
                className={cn("min-w-[3px] basis-0", FILLS[i])}
                style={{ flexGrow: n }}
              />
            ),
        )}
      </span>
      <dl className="grid grid-cols-4 gap-x-2 gap-y-2 @max-[960px]/overview:grid-cols-2">
        {counts.map((n, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the four bands never reorder
          <div key={i} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[11px] text-muted">
              <span aria-hidden className={cn("size-2 flex-none rounded-[2px]", FILLS[i])} />
              <span className="truncate">{names[i]}</span>
            </dt>
            <dd className="font-semibold text-[14px] tabular">{formatNumber(n)}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
