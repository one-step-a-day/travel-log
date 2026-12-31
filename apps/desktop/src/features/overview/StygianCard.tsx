// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Skull } from "lucide-react"
import { EnemyIcon } from "@/components/EnemyIcon"
import { Faces } from "@/components/Faces"
import { Tip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import {
  currentStygian,
  fightTime,
  STYGIAN_DIFFICULTIES,
  stygianDone,
  stygianSummary,
} from "@/domain/challenges"
import { serverMonthDay, type Zone } from "@/domain/gameTime"
import { type StygianEnemy, stygianSeasons } from "@/domain/overviewData"
import { type ListedSeason, listedSeasons } from "@/domain/stygianBook"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDateTime } from "@/lib/format"
import { useNow } from "@/lib/useNow"
import { ChallengeFrame, ChallengeRow, PastLink, RecordNote, RecordValue } from "./ChallengeFrame"
import { timeLeft, timeToOpen } from "./challenges"

const t = text.challenges
/** How many earlier seasons the card draws. */
const PAST = 8

type Props = { account: Account; takenAt: number; zone: Zone }

/**
 * The Stygian Onslaught season running now, or the next one between two: the best record's
 * difficulty and time with a row for each fight, the enemy, who fought and how long; until it is
 * played, the season's enemies by name.
 */
export function StygianCard({ account, takenAt, zone }: Props) {
  const now = useNow()
  const records = account.endgame?.stygian
  const { begin, end, opens, season, record, cleared } = currentStygian(
    records,
    stygianSeasons(zone),
    now,
    account.events,
  )
  const frame = { hue: "var(--purple-fg)", icon: Skull, name: t.stygian, zone }
  const enemies = season?.enemies.map(enemy => <EnemyRow key={enemy.name} enemy={enemy} />)
  // The seasons before the one the card is of, the newest eight, the oldest first.
  const earlier = listedSeasons(records, stygianSeasons(zone), takenAt)
    .filter(listed => listed.id !== (season?.season ?? record?.season))
    .slice(0, PAST)
    .toReversed()
  // With any record there is a season to open, the card's own at the least.
  const past = records !== undefined && records.length > 0 && (
    <ChallengeRow label={t.past}>
      {earlier.length > 0 && <Past seasons={earlier} />}
      <PastLink to="stygian" />
    </ChallengeRow>
  )
  if (opens !== undefined) {
    return (
      <ChallengeFrame
        {...frame}
        sub={season && t.nextSeason(season.name)}
        period={{ left: timeToOpen(opens, now), opens }}
        record={<RecordNote>{t.closed}</RecordNote>}
      >
        {season && (
          <ChallengeRow label={t.openFrom}>
            <Tip
              content={t.period(formatDateTime(season.begin), formatDateTime(season.end))}
              className="tabular"
            >
              {t.period(serverMonthDay(season.begin, zone), serverMonthDay(season.end, zone))}
            </Tip>
          </ChallengeRow>
        )}
        {enemies}
        {past}
      </ChallengeFrame>
    )
  }
  const period = { left: timeLeft(end, now), start: begin, end }
  if (!record) {
    // A snapshot from before the season opened cannot tell whether it was played.
    const early = begin !== undefined && takenAt < begin
    const note = !account.endgame
      ? text.snapshot.notRead
      : !records
        ? t.stygianMissing
        : early
          ? text.snapshot.notRead
          : t.notStarted
    return (
      <ChallengeFrame
        {...frame}
        sub={season?.name}
        period={period}
        record={<RecordNote>{note}</RecordNote>}
      >
        {enemies}
        {past}
      </ChallengeFrame>
    )
  }
  const { done, total, totalTime } = stygianSummary(record)
  return (
    <ChallengeFrame
      {...frame}
      sub={season?.name}
      period={period}
      done={cleared}
      record={
        <>
          <RecordValue className="whitespace-nowrap">
            {t.stygianDifficulty(record.difficulty)}
          </RecordValue>
          {totalTime !== undefined && (
            <span className="whitespace-nowrap text-[12px]">
              <span className="text-muted">{t.totalTime}</span>{" "}
              <b className="tabular font-semibold">{fightTime(totalTime)}</b>
            </span>
          )}
          {done < total && (
            <span className="whitespace-nowrap text-[12px] text-muted">
              {t.stygianNote(done, total)}
            </span>
          )}
        </>
      }
    >
      {record.fights.map((fight, i) => {
        const enemy = season?.enemies[i]
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fight's place is its identity
          <ChallengeRow key={i}>
            {enemy && <EnemyIcon enemy={enemy} />}
            <Faces keys={fight.team} />
            <b className="tabular ml-auto flex-none font-semibold">
              {fight.done ? fightTime(fight.time) : t.notCleared}
            </b>
          </ChallengeRow>
        )
      })}
      {past}
    </ChallengeFrame>
  )
}

/** Each earlier season's better record as a small bar by its difficulty, gold where the season is done. */
function Past({ seasons }: { seasons: readonly ListedSeason[] }) {
  return (
    <span className="flex h-5 flex-none items-end gap-0.5">
      {seasons.map(({ id, season, records }) => {
        const difficulty = records[0]?.difficulty ?? 0
        const label = t.stygianDifficulty(difficulty)
        const tip = season ? `${season.name} · ${label}` : label
        return (
          <Tip
            key={id}
            role="img"
            aria-label={tip}
            content={tip}
            className={cn(
              "w-1.5 rounded-[2px]",
              records.some(stygianDone) ? "bg-(--gold-fill)" : "bg-(--accent-hover)",
            )}
            style={{ height: Math.max(2, Math.round((difficulty / STYGIAN_DIFFICULTIES) * 20)) }}
          />
        )
      })}
    </span>
  )
}

/** An enemy of a season not played yet, by name. */
function EnemyRow({ enemy }: { enemy: StygianEnemy }) {
  return (
    <ChallengeRow>
      <EnemyIcon enemy={enemy} />
      <Tip whenCut content={enemy.name} className="min-w-0 truncate">
        {enemy.name}
      </Tip>
    </ChallengeRow>
  )
}
