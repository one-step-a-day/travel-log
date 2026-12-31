// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Moon, MoonStar } from "lucide-react"
import { AbyssStar } from "@/components/AbyssStar"
import { Faces } from "@/components/Faces"
import { HoverPreview } from "@/components/HoverPreview"
import { Tip } from "@/components/Tip"
import { ABYSS_STARS, heldPeriod, pastAbyss } from "@/domain/abyssBook"
import type { AbyssPeriod, Account } from "@/domain/account"
import { allStars } from "@/domain/challenges"
import { serverMonthDay, type Zone } from "@/domain/gameTime"
import { type AbyssBlessing, abyssBlessing, abyssStart } from "@/domain/overviewData"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useNow } from "@/lib/useNow"
import { ChallengeFrame, ChallengeRow, PastLink, RecordNote, RecordValue } from "./ChallengeFrame"
import { timeLeft } from "./challenges"

const t = text.challenges

type Props = { account: Account; takenAt: number; zone: Zone }

/**
 * The Spiral Abyss period the snapshot was taken in: its stars, the deepest chamber and who
 * fought most where the record book has the period, the Abyssal Moon, and the periods before it.
 */
export function AbyssCard({ account, takenAt, zone }: Props) {
  const now = useNow()
  const running = account.tasks?.abyss
  const held = heldPeriod(account, takenAt, zone)
  const period = running && held
  const blessing = running && abyssBlessing(running.start, zone)
  const past = pastAbyss(account.endgame?.abyss, held)
  return (
    <ChallengeFrame
      hue="var(--accent-hover)"
      icon={MoonStar}
      name={t.abyss}
      zone={zone}
      period={
        running && { left: timeLeft(running.end, now), start: running.start, end: running.end }
      }
      done={running && allStars(running.stars, running.maxStars)}
      record={
        running ? (
          <>
            <span className="flex items-baseline gap-1.5 text-(--gold-fg)">
              <AbyssStar className="size-[18px] self-center" />
              <RecordValue>{running.stars}</RecordValue>
            </span>
            <span className="tabular text-[12px] text-muted">/ {running.maxStars}</span>
            {period && (
              <span className="whitespace-nowrap text-[12px]">
                <span className="text-muted">{t.deepest}</span>{" "}
                <b className="tabular font-semibold">
                  {t.floorChamber(period.floor, period.chamber)}
                </b>
              </span>
            )}
          </>
        ) : (
          <RecordNote>{text.snapshot.notRead}</RecordNote>
        )
      }
    >
      {blessing && (
        <ChallengeRow label={t.moon}>
          <Blessing blessing={blessing} />
        </ChallengeRow>
      )}
      {period && period.picked.length > 0 && (
        <ChallengeRow label={t.fielded}>
          <Faces keys={period.picked.map(({ key }) => key)} />
        </ChallengeRow>
      )}
      {(running || past.length > 0) && (
        <ChallengeRow label={t.past}>
          <Past periods={past} zone={zone} />
          <PastLink />
        </ChallengeRow>
      )}
    </ChallengeFrame>
  )
}

/** The effect shows on hover only. No icon host has the blessing icons, hence the moon glyph. */
function Blessing({ blessing }: { blessing: AbyssBlessing }) {
  return (
    <HoverPreview
      preview={
        <>
          <span className="font-semibold text-[13px]">{blessing.name}</span>
          <span className="whitespace-pre-line">{blessing.text}</span>
        </>
      }
      previewClassName="w-[320px] gap-1.5"
      className="min-w-0 flex-initial items-center gap-1.5"
    >
      <Moon aria-hidden className="size-3.5 flex-none text-(--hue)" />
      <span className="truncate">{blessing.name}</span>
    </HoverPreview>
  )
}

/** Each earlier period's stars as a small bar, gold at every star, and how many were. */
function Past({ periods, zone }: { periods: readonly AbyssPeriod[]; zone: Zone }) {
  if (periods.length === 0) return <span className="text-muted">{text.snapshot.notRead}</span>
  const full = periods.filter(({ stars }) => stars >= ABYSS_STARS).length
  const line = t.pastFull(full, periods.length)
  return (
    <>
      <span className="flex h-5 flex-none items-end gap-0.5">
        {periods.map(({ season, stars }) => {
          const start = abyssStart(season, zone)
          const label = t.stars(stars, ABYSS_STARS)
          const tip = start === undefined ? label : t.pastPeriod(serverMonthDay(start, zone), label)
          return (
            <Tip
              key={season}
              role="img"
              aria-label={tip}
              content={tip}
              className={cn(
                "w-1.5 rounded-[2px]",
                stars >= ABYSS_STARS ? "bg-(--gold-fill)" : "bg-(--accent-hover)",
              )}
              style={{ height: Math.max(2, Math.round((stars / ABYSS_STARS) * 20)) }}
            />
          )
        })}
      </span>
      <Tip whenCut content={line} className="min-w-0 truncate text-muted">
        {line}
      </Tip>
    </>
  )
}
