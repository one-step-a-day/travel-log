// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { AbyssStar } from "@/components/AbyssStar"
import { Bar } from "@/components/Bar"
import { GameIcon } from "@/components/GameIcon"
import { Tip } from "@/components/Tip"
import { ratio } from "@/domain/daily"
import type { Zone } from "@/domain/gameTime"
import { lookup } from "@/domain/names"
import type { StandingDetail } from "@/domain/standingTasks"
import type { TaskRow } from "@/domain/tasks"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { rowStatus, statusTip } from "./taskText"

const t = text.tasks

/** More tiers than this are written out: as dots they would leave the name no room. */
const MAX_DOTS = 6

type Props = { row: TaskRow; now: number; zone: Zone }

/** What stands of a row, in the column before its time: a small graphic, then a word or two. */
export function TaskStatus({ row, now, zone }: Props) {
  const words = rowStatus(row)
  const parts = row.kind === "custom" ? <span>{words}</span> : graphic(row, words)
  return (
    <Tip
      content={statusTip(row, now, zone)}
      // The padding keeps the faces' rings from being cut off.
      className="tabular flex min-w-0 items-center justify-end gap-1.5 overflow-hidden whitespace-nowrap py-1 pl-1 text-[11px] text-muted"
    >
      {parts}
    </Tip>
  )
}

function graphic(row: Exclude<TaskRow, { kind: "custom" }>, words: string | undefined) {
  if (row.kind === "event") {
    const { progress, tag } = row
    return (
      <>
        {tag && <span className="text-muted">{t.eventTags[tag]}</span>}
        {progress && <Dots done={progress.claimed} total={progress.total} />}
      </>
    )
  }
  const { detail } = row
  return (
    <>
      {detail && picture(detail)}
      {/* The shop's words are beside its icons, the Abyss star's after it. */}
      {detail?.task !== "shop" && words && (
        <span className={cn("truncate", detail && "text-foreground")}>{words}</span>
      )}
    </>
  )
}

function picture(detail: StandingDetail): ReactNode {
  switch (detail.task) {
    case "commissions":
      return <Dots done={detail.finished} total={detail.total} />
    case "expeditions":
      return <Faces out={detail.out} />
    case "transformer":
      return detail.progress < 1 && <Bar value={detail.progress} tone="muted" className={BAR} />
    case "realm":
      return <Bar value={ratio(detail.value, detail.limit)} className={BAR} />
    case "abyss":
      return <AbyssStar className="size-3" />
    case "shop":
      return detail.fates.map(fate => <Fate key={fate.item} {...fate} />)
    default:
      return null
  }
}

const BAR = "h-1 w-13 flex-none"

/** One dot each, filled when done; written out past MAX_DOTS. */
function Dots({ done, total }: { done: number; total: number }) {
  if (total > MAX_DOTS)
    return <span className="text-foreground">{t.detail.count(done, total)}</span>
  return (
    <span className="flex flex-none gap-[3px]">
      {Array.from({ length: total }, (_, i) => i).map(i => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "size-2 rounded-full transition-colors duration-200 motion-reduce:transition-none",
            i < done ? "bg-(--accent-hover)" : "border-[1.5px] border-(--field-border)",
          )}
        />
      ))}
      <span className="sr-only">{t.detail.count(done, total)}</span>
    </span>
  )
}

type FacesProps = Extract<StandingDetail, { task: "expeditions" }>["out"]

/** Who is out on expeditions; the ones back are ringed in green. */
function Faces({ out }: { out: FacesProps }) {
  return (
    <span className="flex flex-none gap-0.5">
      {out.map(({ character, doneAt, done }) => {
        const entry = character === undefined ? undefined : lookup("characters", character)
        return (
          <GameIcon
            key={`${character}-${doneAt}`}
            icon={entry?.icon}
            label={entry?.name ?? text.daily.expeditions}
            className={cn(
              "size-4 rounded-full bg-surface-secondary text-[10px]",
              done ? "outline-2 outline-(--ok) outline-offset-1" : "opacity-50",
            )}
          />
        )
      })}
    </span>
  )
}

function Fate({ item, bought, limit }: { item: string; bought: number; limit: number }) {
  const { name, icon } = lookup("materials", item)
  return (
    <span className="flex flex-none items-center gap-0.5">
      <GameIcon
        icon={icon}
        label={name}
        className="size-4 rounded-[6px] bg-(--surface-tertiary) shadow-[inset_0_0_0_1px_var(--border)]"
      />
      {bought}/{limit}
    </span>
  )
}
