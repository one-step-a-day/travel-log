// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Fragment, type ReactNode } from "react"
import { GameIcon } from "@/components/GameIcon"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import type { Goal } from "@/domain/plan"
import type { ResinDay, ResinRow } from "@/domain/resinDay"
import { goalFace } from "@/features/planner/FaceGroup"
import { MaterialIcon } from "@/features/planner/MaterialCell"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { ResinIcon } from "./ResinIcon"
import { type RowView, rowView } from "./rowView"

const r = text.resinPlan
const SEPARATOR = text.tasks.detail.separator
/** The faces a row shows before it counts the rest. */
const FACES = 4
/** The rows out of today's reach that show; the rest are counted. */
const LATER = 5

type Props = {
  day: ResinDay
  /** Whether the resin there is was read, without which no row is today's or not. */
  known: boolean
  /** The burst's time left. */
  burstLeft?: string
}

/** What to spend today's resin on, in order, and below the line what it does not reach. */
export function ResinRows({ day: { today, later, left }, known, burstLeft }: Props) {
  const rest = later.length - LATER
  const spare = left?.resin ?? 0
  // Where the day's resin ends, with what is left of it; with every row in reach, only that.
  const cut =
    later.length > 0
      ? [r.cut, spare > 0 && r.cutLeft(spare)].filter(Boolean).join(SEPARATOR)
      : today.length > 0 && spare > 0 && r.spare(spare)
  return (
    <>
      {today.length > 0 && (
        <ul className="flex flex-col">
          {today.map(row => (
            <TodayRow key={row.id} row={row} burstLeft={burstLeft} />
          ))}
        </ul>
      )}
      {known && cut && (
        <div className="tabular flex items-center gap-2 py-1 text-[11px] text-muted">
          <Dashes />
          {cut}
          <Dashes />
        </div>
      )}
      {later.length > 0 && (
        <ul className={cn("flex flex-col", known && "opacity-60")}>
          {later.slice(0, LATER).map(row => (
            <LaterRow key={row.id} row={row} burstLeft={burstLeft} />
          ))}
          {rest > 0 && <li className="py-1 text-[11px] text-muted">{r.more(rest)}</li>}
        </ul>
      )}
    </>
  )
}

function Dashes() {
  return <span aria-hidden className="flex-1 border-(--field-border) border-t border-dashed" />
}

type RowProps = { row: ResinRow; burstLeft?: string }

/** What is said of a row the plan does not ask for; the burst's opens with its time left. */
function noteOf({ kind }: ResinRow, view: RowView, burstLeft?: string) {
  const burst = kind === "burst" || kind === "prestige"
  return [burst && burstLeft && r.burst.left(burstLeft), view.note].filter(Boolean).join(SEPARATOR)
}

function TodayRow({ row, burstLeft }: RowProps) {
  const view = rowView(row)
  const cost: [key: string, part: ReactNode][] = []
  if (row.condensed > 0) {
    cost.push([
      "condensed",
      <Cost key="c" of="CondensedResin" count={r.condensed(row.condensed)} />,
    ])
  }
  if (row.resin > 0) cost.push(["resin", <Cost key="r" of="OriginalResin" count={row.resin} />])
  if (row.half) cost.push(["half", r.half])
  if (row.total) cost.push(["total", r.inAll(row.total)])
  return (
    <li className="grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-(--separator) border-t py-1 first:border-t-0">
      <Picture view={view} className="size-[34px] rounded-[6px] text-[12px]" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <Name view={view} className="font-semibold text-[13px]" />
        <Tip
          content={view.tip}
          className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted"
        >
          {view.goals.length > 0 && (
            <>
              {r.for}
              <Faces goals={view.goals} className="size-[18px]" />
            </>
          )}
          <span className="tabular min-w-0 truncate">
            {view.short ?? noteOf(row, view, burstLeft)}
          </span>
        </Tip>
      </span>
      <span className="tabular flex flex-col items-end whitespace-nowrap">
        <span className="font-semibold text-[14px]">{r.runs(row.claims)}</span>
        <span className="flex items-center text-[11px] text-muted">
          {cost.map(([key, part], i) => (
            <Fragment key={key}>
              {i > 0 && <span className="whitespace-pre">{SEPARATOR}</span>}
              {part}
            </Fragment>
          ))}
        </span>
      </span>
    </li>
  )
}

function LaterRow({ row, burstLeft }: RowProps) {
  const view = rowView(row)
  return (
    <li className="grid min-h-8 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 text-[12px]">
      <Picture view={view} className="size-[22px] rounded-[6px] text-[10px]" />
      <span className="flex min-w-0 items-center gap-1.5">
        <Name view={view} />
        <Faces goals={view.goals} className="size-4" />
        {view.note && (
          <Tip content={view.tip} className="tabular min-w-0 truncate text-[11px] text-muted">
            {noteOf(row, view, burstLeft)}
          </Tip>
        )}
      </span>
      {(row.resin > 0 || row.condensed > 0) && (
        <span className="tabular flex items-center whitespace-nowrap text-[11px] text-muted">
          {r.aboutRuns(row.claims)}
          <span className="whitespace-pre">{SEPARATOR}</span>
          <Cost of="OriginalResin" count={row.resin} />
        </span>
      )}
    </li>
  )
}

function Name({ view, className }: { view: RowView; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <Tag small tone={view.timely ? "accent" : "default"} className="font-normal">
        {view.tag}
      </Tag>
      <Tip content={view.name} whenCut className="min-w-0 truncate">
        {view.name}
      </Tip>
    </span>
  )
}

function Picture({ view, className }: { view: RowView; className: string }) {
  if (view.material) return <MaterialIcon view={view.material} className={className} />
  const Icon = view.icon
  return (
    <span
      className={cn(
        "grid flex-none place-items-center bg-(--accent-soft) text-(--accent-text)",
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-1/2" />}
    </span>
  )
}

/** The goals' faces apart in a row, characters round and weapons square. */
function Faces({ goals, className }: { goals: readonly Goal[]; className: string }) {
  if (goals.length === 0) return null
  const rest = goals.length - FACES
  return (
    <span className="flex flex-none items-center gap-0.5">
      {goals.slice(0, FACES).map(goal => {
        const face = goalFace(goal)
        const weapon = goal.kind === "weapon" || goal.kind === "customWeapon"
        return (
          <GameIcon
            key={face.key}
            icon={face.icon}
            label={face.label}
            placeholder={face.placeholder}
            className={cn(
              "text-[10px]",
              weapon ? "rounded-[6px]" : "rounded-full",
              face.tone,
              className,
            )}
          />
        )
      })}
      {rest > 0 && (
        <span className="tabular text-[11px] text-muted">{text.planner.moreFaces(rest)}</span>
      )}
    </span>
  )
}

function Cost({ of, count }: { of: "OriginalResin" | "CondensedResin"; count: ReactNode }) {
  return (
    <span className="flex items-center gap-1">
      <ResinIcon of={of} className="size-3.5" />
      {count}
    </span>
  )
}
