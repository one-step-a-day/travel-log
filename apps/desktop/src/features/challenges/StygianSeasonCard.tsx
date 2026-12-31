// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { CSSProperties } from "react"
import { CardHeader } from "@/components/CardHeader"
import { DoneBadge } from "@/components/DoneBadge"
import { EnemyIcon } from "@/components/EnemyIcon"
import { Face } from "@/components/Faces"
import { Panel } from "@/components/Panel"
import { Tag, tagClass } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import type { Figure, StygianFight, StygianRecord } from "@/domain/account"
import {
  fightTime,
  STYGIAN_DIFFICULTIES,
  STYGIAN_MEDALS,
  STYGIAN_PERILOUS,
  stygianDone,
  stygianMedal,
  stygianSummary,
} from "@/domain/challenges"
import type { Zone } from "@/domain/gameTime"
import type { StygianEnemy } from "@/domain/overviewData"
import { FIGHT_FIGURES, type ListedSeason } from "@/domain/stygianBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatAmount, formatDate, formatNumber } from "@/lib/format"
import { useNow } from "@/lib/useNow"
import { datesOf, isRunning, Large, Section, TINTED } from "./period"
import { StygianMedal } from "./StygianMedal"
import { seasonName, spanOf } from "./stygian"

const t = text.challengePage.stygian

type Props = { season: ListedSeason; zone: Zone }

/** One season: its solo and its co-op record, each with its difficulty, time and three fights. */
export function StygianSeasonCard({ season, zone }: Props) {
  const running = isRunning(spanOf(season), useNow())
  const name = seasonName(season)
  return (
    <Panel aria-label={name} className="@container/detail min-w-0 gap-1">
      <CardHeader
        title={name}
        lead={running && <Tag tone="accent">{text.challengePage.current}</Tag>}
      >
        {season.season && (
          <span className="tabular text-[12px] text-muted">{datesOf(spanOf(season), zone)}</span>
        )}
      </CardHeader>
      {/* Fades in anew for each season. */}
      <div key={season.id} data-rise className="flex flex-col gap-4">
        {season.records.map(record => (
          <Run key={String(record.coop)} record={record} enemies={season.season?.enemies} />
        ))}
      </div>
    </Panel>
  )
}

type RunProps = { record: StygianRecord; enemies: readonly StygianEnemy[] | undefined }

/** A record: its medal, how hard, how long in all and how many fights were won, then each fight. */
function Run({ record, enemies }: RunProps) {
  const { done, total, totalTime } = stygianSummary(record)
  const gold = stygianDone(record)
  const medal = stygianMedal(record)
  return (
    <Section
      title={record.coop ? t.coop : t.solo}
      hint={[record.coop && t.coopNote, t.setAt(formatDate(record.at))].filter(Boolean).join(" · ")}
    >
      <div
        style={{ "--hue": "var(--accent-hover)" } as CSSProperties}
        className={cn(TINTED, "flex flex-wrap items-end gap-x-8 gap-y-3 px-4 py-3.5")}
      >
        <div className="flex items-end gap-3">
          {medal !== undefined && <StygianMedal medal={medal} className="-my-1 size-16" />}
          <Large label={t.difficulty}>
            <span className={cn(gold && "text-(--gold-fg)")}>
              {text.challenges.stygianDifficulty(record.difficulty)}
            </span>
            <span className="font-normal text-[14px] text-muted">
              {record.difficulty} / {STYGIAN_DIFFICULTIES}
            </span>
          </Large>
        </div>
        <Large label={text.challenges.totalTime}>
          {totalTime === undefined ? text.number.missing : fightTime(totalTime)}
        </Large>
        <span className="flex items-center gap-1.5 pb-0.5 text-[12px] text-muted">
          {gold && <DoneBadge inline />}
          {text.challenges.stygianNote(done, total)}
          {medal === STYGIAN_MEDALS && (
            <Tip
              content={t.perilousHint(
                text.challenges.stygianDifficulty(STYGIAN_DIFFICULTIES),
                STYGIAN_PERILOUS,
              )}
              className={tagClass({ tone: "gold" })}
            >
              {t.perilous}
            </Tip>
          )}
        </span>
      </div>
      <ul className="grid gap-2 @[640px]/detail:grid-cols-3">
        {record.fights.map((fight, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fight's place is its identity
          <Fight key={i} place={i + 1} fight={fight} enemy={enemies?.[i]} />
        ))}
      </ul>
    </Section>
  )
}

type FightProps = { place: number; fight: StygianFight; enemy: StygianEnemy | undefined }

/**
 * A fight: the enemy and how long it took, the account's own characters as they were when the
 * record was set, and the fight's figures.
 */
function Fight({ place, fight, enemy }: FightProps) {
  const name = enemy?.name ?? t.fight(place)
  const figures = FIGHT_FIGURES.flatMap(key => {
    const figure = fight[key]
    return figure ? [{ key, figure }] : []
  })
  return (
    <li className="glass-inset flex min-w-0 flex-col gap-3 soft-12 bg-surface-secondary px-3.5 py-3">
      <div className="flex items-center gap-2.5">
        {enemy && <EnemyIcon enemy={enemy} className="size-9 rounded-[8px] text-[13px]" />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Tip whenCut content={name} className="truncate text-[12px] text-muted">
            {name}
          </Tip>
          <b
            className={cn(
              "tabular font-semibold text-[20px] leading-[1.3]",
              !fight.done && "text-muted",
            )}
          >
            {fight.done ? fightTime(fight.time) : text.challenges.notCleared}
          </b>
        </div>
      </div>
      {fight.team.length > 0 && (
        <ul className="grid grid-cols-4 gap-1">
          {fight.team.map(key => (
            <Member key={key} of={key} build={fight.builds?.get(key)} />
          ))}
        </ul>
      )}
      {figures.length > 0 && (
        <dl className="mt-auto flex flex-col gap-1.5 border-(--separator) border-t pt-2.5">
          {figures.map(({ key, figure }) => (
            <FigureRow key={key} label={t.figures[key]} figure={figure} />
          ))}
        </dl>
      )}
    </li>
  )
}

type MemberProps = { of: string; build: { level?: number; constellation?: number } | undefined }

/** A character's face over their level and constellation as the record holds them. */
function Member({ of, build }: MemberProps) {
  return (
    <li className="flex min-w-0 flex-col items-center gap-0.5 text-[11px] leading-[1.3]">
      <Face of={of} className="size-10 text-[14px]" />
      {build?.level !== undefined && (
        <span className="tabular whitespace-nowrap">{text.challengePage.level(build.level)}</span>
      )}
      {build?.constellation !== undefined && (
        <span className="tabular whitespace-nowrap text-muted">
          {t.constellation(build.constellation)}
        </span>
      )}
    </li>
  )
}

/** A fight's figure: how much, in full on hover where the settings round it, and whose. */
function FigureRow({ label, figure }: { label: string; figure: Figure }) {
  const written = formatAmount(figure.value)
  const full = formatNumber(figure.value)
  return (
    <div className="flex min-h-6 items-center gap-2 text-[12px]">
      <dt className="flex min-w-0 flex-1 text-muted">
        <Tip whenCut content={label} className="truncate">
          {label}
        </Tip>
      </dt>
      <dd className="flex flex-none items-center gap-1.5">
        <Tip
          content={written === full ? undefined : full}
          className="tabular font-semibold text-[13px]"
        >
          {written}
        </Tip>
        {figure.by && <Face of={figure.by} className="size-[22px] text-[11px]" />}
      </dd>
    </div>
  )
}
