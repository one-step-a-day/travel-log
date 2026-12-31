// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Moon } from "lucide-react"
import type { CSSProperties } from "react"
import { AbyssStar } from "@/components/AbyssStar"
import { Bar } from "@/components/Bar"
import { CardHeader } from "@/components/CardHeader"
import { Delta } from "@/components/Delta"
import { Face } from "@/components/Faces"
import { GameIcon } from "@/components/GameIcon"
import { Panel } from "@/components/Panel"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { ABYSS_STARS, type ListedPeriod } from "@/domain/abyssBook"
import { periodBefore, pickTotals, type Recorded } from "@/domain/abyssStats"
import type { AbyssPeriod, Account } from "@/domain/account"
import { wielderKey } from "@/domain/builds"
import type { Zone } from "@/domain/gameTime"
import { characterData, lookup } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { signedDelta } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useNow } from "@/lib/useNow"
import { AbyssChambers } from "./AbyssChambers"
import { AbyssFigures } from "./AbyssFigures"
import { datesOf, hueOf, isRunning, Large, Section, TINTED } from "./period"

const t = text.challengePage

/** What of the shown snapshot says how a character is built now. */
type Roster = Pick<Account, "characters" | "weapons">

type Props = {
  period: ListedPeriod
  /** The periods the record book has, the oldest first, to set this one against. */
  book: readonly Recorded[]
  roster: Roster
  zone: Zone
}

/**
 * One period: its stars, deepest chamber and Abyssal Moon, the stars by chamber where a snapshot
 * told them, who was picked and the figures.
 */
export function AbyssPeriodCard({ period, book, roster, zone }: Props) {
  const running = isRunning(period, useNow())
  const { record } = period
  const dates = datesOf(period, zone)
  return (
    <Panel aria-label={dates} className="@container/detail min-w-0 gap-1">
      <CardHeader title={dates} lead={running && <Tag tone="accent">{t.current}</Tag>} />
      {/* Fades in anew for each period. */}
      <div key={period.id} data-rise className="flex flex-col gap-4">
        <Result period={period} before={periodBefore(book, period.id)} />
        {period.floors && <AbyssChambers floors={period.floors} />}
        {record ? (
          <>
            {record.picked.length > 0 && (
              <Picked picked={record.picked} of={period.id} book={book} roster={roster} />
            )}
            {Object.keys(record.figures).length > 0 && (
              <AbyssFigures figures={record.figures} of={period.id} book={book} zone={zone} />
            )}
            {record.picked.length === 0 && Object.keys(record.figures).length === 0 && (
              <p className="text-[13px] text-muted">{t.noDetail}</p>
            )}
          </>
        ) : (
          <p className="text-[13px] text-muted">{running ? t.runningNote : t.endedNote}</p>
        )}
      </div>
    </Panel>
  )
}

type ResultProps = { period: ListedPeriod; before: Recorded | undefined }

/**
 * The stars, with how many more or fewer than the period before, and the deepest chamber in large
 * type; then the Abyssal Moon with its effect.
 */
function Result({ period: { stars, record, blessing }, before }: ResultProps) {
  const full = stars >= ABYSS_STARS
  return (
    <div
      style={{ "--hue": "var(--accent-hover)" } as CSSProperties}
      className={cn(
        TINTED,
        "flex flex-col gap-3 px-4 py-3.5 @[640px]/detail:flex-row @[640px]/detail:items-center @[640px]/detail:gap-6",
      )}
    >
      <div className="flex flex-none items-end gap-6">
        <Large
          label={t.stars}
          note={
            // Said only where they differ.
            before &&
            before.stars !== stars && (
              <>
                {t.sincePrevious} <Delta signed={signedDelta(stars - before.stars)} />
              </>
            )
          }
        >
          <AbyssStar className={cn("size-7 self-center", !full && "text-foreground")} />
          <span className={cn(full && "text-(--gold-fg)")}>{stars}</span>
          <span className="font-normal text-[14px] text-muted">/ {ABYSS_STARS}</span>
        </Large>
        {record && (
          <Large label={text.challenges.deepest}>
            {text.challenges.floorChamber(record.floor, record.chamber)}
          </Large>
        )}
      </div>
      {blessing && (
        <div className="min-w-0 border-[color-mix(in_oklab,var(--hue)_24%,var(--separator))] @max-[640px]/detail:border-t @max-[640px]/detail:pt-3 @[640px]/detail:border-l @[640px]/detail:pl-6">
          <p className="flex items-center gap-1.5 font-semibold text-[13px]">
            <Moon aria-hidden className="size-3.5 flex-none text-(--hue)" />
            {blessing.name}
          </p>
          <p className="mt-1 whitespace-pre-line text-[12px] text-muted leading-[1.6]">
            {blessing.text}
          </p>
        </div>
      )}
    </div>
  )
}

type PickedProps = {
  picked: AbyssPeriod["picked"]
  /** The id of the period they were picked in. */
  of: number
  book: readonly Recorded[]
  roster: Roster
}

/**
 * The characters fielded most in their elements' colors: how often, how they are built in the
 * shown snapshot and in how many periods they were among these. One the account has opens their
 * details.
 */
function Picked({ picked, of, book, roster }: PickedProps) {
  const most = Math.max(1, ...picked.map(({ times }) => times))
  const totals = new Map(pickTotals(book).map(total => [total.key, total.periods]))
  const before = periodBefore(book, of)?.record.picked.map(({ key }) => key)
  return (
    <Section title={t.picked} hint={t.pickedNote}>
      <ul className="grid grid-cols-2 gap-2 @[640px]/detail:grid-cols-4">
        {picked.map(({ key, times }) => {
          const { name, element } = characterData(key)
          const owned = roster.characters.find(character => character.key === key)
          // The book names any Traveler just so: their level is one, whatever the element.
          const level =
            owned?.level ??
            (key === wielderKey(key)
              ? roster.characters.find(character => wielderKey(character.key) === key)?.level
              : undefined)
          const weapon = roster.weapons.find(({ location }) => location === wielderKey(key))
          const body = (
            <>
              <span className="flex items-center gap-3">
                {/* Hidden: the name beside it says the same. */}
                <span aria-hidden className="contents">
                  <Face of={key} className="size-12 text-[16px]" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Tip whenCut content={name} className="min-w-0 truncate text-[12px]">
                      {name}
                    </Tip>
                    {before && !before.includes(key) && (
                      <Tag small tone="ok">
                        {t.newPick}
                      </Tag>
                    )}
                  </span>
                  <b className="tabular font-semibold text-[16px] leading-[1.3]">
                    {t.times(times)}
                  </b>
                  <Bar value={times / most} color="var(--hue)" faint className="mt-0.5 h-1" />
                </span>
              </span>
              <span className="mt-2.5 flex min-h-7 items-center gap-1.5 border-[color-mix(in_oklab,var(--hue)_16%,var(--separator))] border-t pt-2 text-[11px] text-muted">
                {weapon && (
                  <GameIcon
                    icon={lookup("weapons", weapon.key).icon}
                    label={lookup("weapons", weapon.key).name}
                    className="size-5 rounded-[6px] bg-surface-secondary text-[10px]"
                  />
                )}
                {level !== undefined && (
                  <span className="tabular whitespace-nowrap">
                    {owned ? t.build(level, owned.constellation) : t.level(level)}
                  </span>
                )}
                <Tip
                  whenCut
                  content={t.inPeriods(totals.get(key) ?? 0)}
                  className="tabular ml-auto min-w-0 truncate"
                >
                  {t.inPeriods(totals.get(key) ?? 0)}
                </Tip>
              </span>
            </>
          )
          const box = cn(TINTED, "flex w-full min-w-0 flex-col px-3 py-2.5 text-left")
          return (
            <li key={key} style={{ "--hue": hueOf(element) } as CSSProperties} className="min-w-0">
              {owned ? (
                <button
                  type="button"
                  onClick={() => navigate("characters", key)}
                  className={cn(
                    box,
                    "cursor-pointer transition-shadow duration-200 ease-[ease] hover:shadow-[inset_0_0_0_1px_var(--hue)] focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none",
                  )}
                >
                  {body}
                </button>
              ) : (
                <div className={box}>{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
