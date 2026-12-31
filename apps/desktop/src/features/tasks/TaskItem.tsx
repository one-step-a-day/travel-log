// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Clock, RefreshCw, RefreshCwOff } from "lucide-react"
import { useId } from "react"
import { TickMark } from "@/components/CheckboxField"
import { Tip } from "@/components/Tip"
import type { Zone } from "@/domain/gameTime"
import { arGate } from "@/domain/notices"
import { isTickable } from "@/domain/standingTasks"
import { isWaiting, rowName, type TaskRow } from "@/domain/tasks"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDateTime } from "@/lib/format"
import { TaskStatus } from "./TaskStatus"
import { rowTime } from "./taskText"

const t = text.tasks
const n = text.home.notices

type Props = {
  row: TaskRow
  now: number
  /** The account's server, whose days the status counts in. */
  zone: Zone
  editable: boolean
  onToggle: () => void
  onToggleJudging: () => void
  /** Opens the event's notice, for a row that has one. */
  onOpenNotice?: () => void
}

/**
 * A task on one line, its parts in columns that line up down the list: its
 * mark, name, what stands, a sync mark where the snapshot can judge it, and
 * its time. The mark is a tick, locked while the snapshot judges the task
 * (the sync mark turns that off and on), or a clock until the task comes due.
 * Done or not yet due, all but the two marks fades. An event's name with a
 * notice opens the notice.
 */
export function TaskItem(props: Props) {
  const { row, now, zone, editable, onToggle, onToggleJudging, onOpenNotice } = props
  const name = rowName(row)
  const time = rowTime(row, now)
  const fade = cn(
    "transition-opacity duration-200 ease-(--ease-out-soft) motion-reduce:transition-none",
    isWaiting(row) ? "opacity-70" : row.done && "opacity-55",
  )
  const tip = [name, rowTip(row)].filter(Boolean).join("\n")
  return (
    <li
      data-rise
      data-row
      className="grid h-10 grid-cols-[18px_minmax(52px,1fr)_auto_12px_74px] items-center gap-2 border-(--separator) border-t first:border-t-0"
    >
      {isWaiting(row) ? (
        <NotDue name={name} />
      ) : (
        <Tick
          checked={row.done}
          label={name}
          disabled={!editable}
          locked={row.judged}
          hint={canTick(row) ? t.lockedTick : t.auto}
          onChange={onToggle}
        />
      )}
      {onOpenNotice ? (
        <Tip content={tip} className={cn("flex min-w-0", fade)}>
          <button
            type="button"
            onClick={onOpenNotice}
            className="min-w-0 cursor-pointer truncate text-left text-[13px] underline decoration-(--separator) underline-offset-[3px] transition-colors duration-150 ease-(--ease-out-soft) hover:decoration-current focus-visible:outline-2 focus-visible:outline-(--focus) motion-reduce:transition-none"
          >
            {name}
          </button>
        </Tip>
      ) : (
        <Tip content={tip} className={cn("truncate text-[13px]", fade)}>
          {name}
        </Tip>
      )}
      <span className={cn("min-w-0", fade)}>
        <TaskStatus row={row} now={now} zone={zone} />
      </span>
      <Mark row={row} name={name} editable={editable} onToggle={onToggleJudging} />
      {time && (
        <Tip
          content={time.tip}
          className={cn(
            "tabular col-start-5 whitespace-nowrap text-right text-[11px] text-muted",
            fade,
          )}
        >
          {time.label}
        </Tip>
      )}
    </li>
  )
}

/**
 * What a task is, on hover over its name: a standing task's own line, an
 * event's group's, or for one with a notice what that says of its time and
 * rank, and the player's own note.
 */
function rowTip(row: TaskRow) {
  if (row.kind === "standing") return t.standingTips[row.task]
  if (row.kind === "custom") return row.custom.note
  const { notice } = row
  if (!notice) return t.groupTips[row.group]
  const rank = arGate(notice)
  return [
    n.period(formatDateTime(notice.start), formatDateTime(notice.end)),
    rank === undefined ? undefined : n.arTip(rank),
    n.open,
  ]
    .filter(Boolean)
    .join("\n")
}

const canTick = (row: TaskRow) => row.kind !== "standing" || isTickable(row.task)

type MarkProps = { row: TaskRow; name: string; editable: boolean; onToggle: () => void }

/**
 * Where the snapshot can judge a task: a sync mark, slashed once judging is
 * turned off. With the means to save, a click turns judging off or back on,
 * save for a task that is never ticked by hand. Its spoken name says which
 * task, as the rows' marks look alike.
 */
function Mark({ row, name, editable, onToggle }: MarkProps) {
  if (row.auto === "notRead" || row.auto === "manual") return <span />
  const Icon = row.judged ? RefreshCw : RefreshCwOff
  if (!editable || !canTick(row)) {
    const label = row.judged ? t.auto : t.autoOff
    return (
      <Tip content={label} className="flex text-muted">
        <Icon aria-hidden size={12} />
        <span className="sr-only">{t.markLabel(name, label)}</span>
      </Tip>
    )
  }
  const label = row.judged ? t.autoTip : t.autoOffTip
  return (
    <Tip content={label} className="contents">
      <button
        type="button"
        aria-label={t.markLabel(name, label)}
        onClick={onToggle}
        className="-m-1 flex cursor-pointer rounded-[6px] p-1 text-muted transition-colors duration-150 ease-(--ease-out-soft) hover:bg-default/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-(--focus) motion-reduce:transition-none"
      >
        <Icon aria-hidden size={12} />
      </button>
    </Tip>
  )
}

/** In the tick's place until the task comes due. */
function NotDue({ name }: { name: string }) {
  return (
    <Tip content={t.notDue} className="flex text-muted opacity-70">
      <Clock aria-hidden size={16} className="m-px" />
      <span className="sr-only">{t.markLabel(name, t.notDue)}</span>
    </Tip>
  )
}

type TickProps = {
  checked: boolean
  label: string
  disabled: boolean
  locked: boolean
  /** Why it is locked. */
  hint: string
  onChange: () => void
}

/**
 * A round tick. Locked while the snapshot judges the task, it only shows what
 * the snapshot says, faded, and says why; without the means to save it only
 * shows too, and the card says why.
 */
function Tick({ checked, label, disabled, locked, hint, onChange }: TickProps) {
  const off = disabled || locked
  const hintId = useId()
  const explained = locked && !disabled
  const tick = (
    <label
      data-checked={checked || undefined}
      className={cn(
        "mg-tick size-[18px] rounded-full border-[1.5px] text-accent-foreground transition-[border-color,opacity] duration-300 ease-(--mg-ease-fill) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--focus) has-[:focus-visible]:outline-offset-2 motion-reduce:transition-none",
        checked ? "border-accent" : "border-(--field-border)",
        off ? "cursor-default" : "cursor-pointer",
        !off && !checked && "hover:border-accent",
        checked && locked && "opacity-55",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={off}
        aria-label={label}
        aria-describedby={explained ? hintId : undefined}
        onChange={onChange}
        className="sr-only"
      />
      {explained && (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      )}
      <TickMark className="size-3 [stroke-width:3]" />
    </label>
  )
  return explained ? (
    <Tip content={hint} className="contents">
      {tick}
    </Tip>
  ) : (
    tick
  )
}
