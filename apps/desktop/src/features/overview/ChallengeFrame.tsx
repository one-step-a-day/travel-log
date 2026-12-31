// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { LucideIcon } from "lucide-react"
import type { CSSProperties, ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { DoneBadge } from "@/components/DoneBadge"
import { LinkButton } from "@/components/LinkButton"
import { Tip } from "@/components/Tip"
import { serverMonthDay, type Zone } from "@/domain/gameTime"
import { lang, text } from "@/i18n"
import { cn } from "@/lib/cn"
import { navigate } from "@/lib/route"
import { useNow } from "@/lib/useNow"

const t = text.challenges

/** When a challenge's period runs, as far as the export and the tables tell. */
export type Period = {
  /** Time left, or until it opens; none when the export has nothing on this challenge. */
  left?: string
  /** For the bar of time gone, full by the last day; the start is unknown for some. */
  start?: number
  end?: number
  /** When the next period opens, if none is running. */
  opens?: number
}

type FrameProps = {
  /** The challenge's color, a CSS value: it tints the card and draws its icon and bar. */
  hue: string
  icon: LucideIcon
  name: string
  /** After the name: the Stygian Onslaught season. */
  sub?: string
  period?: Period
  zone: Zone
  /** The period's record in large type, or why there is none. */
  record: ReactNode
  /** The period is done: every star, or every Stygian fight won at difficulty 5 or harder. */
  done?: boolean
  /** The rows under the record. */
  children?: ReactNode
}

/**
 * One challenge's card: its name with the time left, a bar of the period's time gone, the
 * record, then its rows.
 */
export function ChallengeFrame(props: FrameProps) {
  const { hue, icon: Icon, name, sub, period = {}, zone, record, done, children } = props
  const { left, start, end, opens } = period
  const now = useNow()
  const share =
    start !== undefined && end !== undefined && end > start
      ? Math.min(1, Math.max(0, (now - start) / (end - start)))
      : undefined
  return (
    <section
      aria-label={name}
      style={{ "--hue": hue } as CSSProperties}
      className="@container/challenge flex min-w-0 flex-col soft-12 bg-[image:linear-gradient(160deg,color-mix(in_oklab,var(--hue)_20%,var(--surface-secondary)),var(--surface-secondary)_64%)] px-4 pt-3.5 pb-2 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hue)_36%,var(--border))]"
    >
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="grid size-6 flex-none place-items-center rounded-[6px] bg-[color-mix(in_oklab,var(--hue)_24%,transparent)] text-(--hue)">
          <Icon aria-hidden size={14} />
        </span>
        <Tip as="h3" whenCut content={name} className="min-w-0 truncate font-semibold text-[14px]">
          {name}
        </Tip>
        {sub && (
          // Only the room the name leaves: shrinking both, even a hair, cuts the name's last letters.
          <Tip whenCut content={sub} className="min-w-0 flex-1 truncate text-[11px] text-muted">
            {sub}
          </Tip>
        )}
        {left && (
          <Tip
            content={
              opens !== undefined
                ? t.opensAt(serverMonthDay(opens, zone))
                : end !== undefined
                  ? t.endsAt(serverMonthDay(end, zone))
                  : undefined
            }
            className="tabular ml-auto flex-none text-[11px] text-muted"
          >
            {left}
          </Tip>
        )}
      </div>
      {share !== undefined && <Bar value={share} color="var(--hue)" className="mt-2.5 h-1" />}
      <div className="flex min-h-14 items-center gap-2 py-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">{record}</div>
        {done && (
          <span className="ml-auto flex-none">
            <DoneBadge inline label={t.done} />
          </span>
        )}
      </div>
      {children}
    </section>
  )
}

/** A record's main value, as "Act 10" or "Difficulty 6". */
export function RecordValue({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("tabular font-semibold text-[24px] leading-none", className)}>
      {children}
    </span>
  )
}

/** Why a card has no record, in the record's place. */
export function RecordNote({ children }: { children: ReactNode }) {
  return <span className="text-[13px] text-muted">{children}</span>
}

/** One row of a card under its record; where the card has room, the labels take one width so the rows line up. */
export function ChallengeRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2 border-[color-mix(in_oklab,var(--hue)_16%,var(--separator))] border-t text-[12px]">
      {label && (
        <span
          className={cn(
            "flex-none text-[11px] text-muted",
            // A narrow card has no room for the longest English label's width.
            lang === "en" ? "@[240px]/challenge:min-w-[72px]" : "min-w-8",
          )}
        >
          {label}
        </span>
      )}
      {children}
    </div>
  )
}

/**
 * At the right end of a card's last row: opens the Challenges page on the card's challenge (`to`;
 * none for the first one there). Only the arrow where the words would push out what is before it.
 */
export function PastLink({ to }: { to?: string }) {
  return (
    <span className="ml-auto flex flex-none">
      <LinkButton
        label={t.pastLink}
        onPress={() => navigate("challenges", to)}
        labelClassName={
          lang === "en" ? "@max-[360px]/challenge:hidden" : "@max-[280px]/challenge:hidden"
        }
      />
    </span>
  )
}
