// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ListChecks, Plus } from "lucide-react"
import { type ReactNode, useCallback, useId, useRef, useState } from "react"
import { CardHeader } from "@/components/CardHeader"
import { CheckboxField } from "@/components/CheckboxField"
import { EmptyLine } from "@/components/EmptyState"
import { Panel } from "@/components/Panel"
import { Segmented } from "@/components/Segmented"
import { TabFrame } from "@/components/TabFrame"
import { Tip } from "@/components/Tip"
import { gameDay, serverZone, type Zone } from "@/domain/gameTime"
import { isPending, isWaiting, onTodo, type TaskRow } from "@/domain/tasks"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useTodoPrefs } from "@/stores/todoPrefsStore"
import { CustomTaskDialog, type Editing } from "./CustomTaskDialog"
import { NoticeDialog } from "./NoticeDialog"
import { ScrollList } from "./ScrollList"
import { ShownTasks } from "./ShownTasks"
import { TaskItem } from "./TaskItem"
import {
  inOrder,
  inTab,
  isShown,
  type Place,
  placeOf,
  stillHeld,
  TABS,
  type Tab,
  tabCounts,
} from "./taskFilter"
import type { TaskBoard } from "./useTaskBoard"

const t = text.tasks

type Props = {
  board: TaskBoard
  uid: number | null
  now: number
  /** The to-do's reminder bell. */
  bell: ReactNode
  className?: string
}

/** The card's width from which the tabs sit beside the title and the rows run in two columns. */
const WIDE = 800

/** None held: one map, so that clearing it twice changes nothing. */
const NONE: ReadonlyMap<string, Place> = new Map()

/**
 * What there is to do besides spending resin: the events running (the Stygian
 * Onslaught's has a standing row of its own), the standing tasks and the
 * player's own, by tab: first what is to do now, the soonest to end on top,
 * then what is not due yet and what is done, both faded, or hidden. The card
 * takes the height of the one beside it, at least that of eight rows, and the
 * list scrolls inside; a wide card's rows run in two columns, left to right.
 */
export function TodoCard({ board, uid, now, bell, className }: Props) {
  const [prefs, setPrefs] = useTodoPrefs()
  const [tab, setTab] = useState<Tab>("all")
  // Rows ticked here keep their places till another tab's panel is in or the switch changes, so
  // the tick just pressed keeps the keyboard's focus and nothing moves under the pointer.
  const [places, setPlaces] = useState(NONE)
  const held = stillHeld(places, now)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const openedRows = board.rows.filter(r => r.kind === "event" && r.notice?.id === opened)
  const openedNotice = openedRows.flatMap(r =>
    r.kind === "event" && r.notice ? [r.notice] : [],
  )[0]
  // The dialog saves to the account read, so another account shown closes it.
  const [editingUid, setEditingUid] = useState(uid)
  if (editingUid !== uid) {
    setEditingUid(uid)
    setEditing(null)
    setPlaces(NONE)
  }
  const { doc, editable, problem } = board
  const shown = board.rows.filter(row => onTodo(row) && isShown(row, prefs))
  const listed = (of: Tab) =>
    inOrder(
      shown.filter(
        row => inTab(row, of) && (!prefs.hideDone || isPending(row) || held.has(row.id)),
      ),
      held,
    )
  const tabs = useId()
  const [card, wide] = useWide(WIDE)
  const box = useRef<HTMLDivElement>(null)
  const zone = serverZone(uid)
  const act = (row: TaskRow, change: (row: TaskRow) => void) => {
    if (!held.has(row.id)) setPlaces(new Map(held).set(row.id, placeOf(row)))
    change(row)
  }
  const tabList = (
    <Tabs
      idBase={tabs}
      tab={tab}
      counts={tabCounts(shown)}
      onChange={setTab}
      className={wide ? undefined : "mb-1"}
    />
  )
  return (
    <div ref={card} className={cn("relative min-h-[452px] min-w-0", className)}>
      <Panel aria-label={t.todo} className="absolute inset-0 gap-0 px-4 pt-3 pb-2">
        <CardHeader title={t.todo} icon={ListChecks} lead={wide && tabList}>
          <CheckboxField
            size="s"
            bare
            checked={prefs.hideDone}
            label={t.hideDone}
            onChange={hideDone => {
              setPrefs({ ...prefs, hideDone })
              setPlaces(NONE)
            }}
          />
          <div className="-mr-1.5 flex items-center">
            <ShownTasks
              prefs={prefs}
              onChange={setPrefs}
              custom={doc.custom}
              editable={editable}
              onEdit={task => setEditing({ task, isNew: false })}
            />
            {bell}
            <Tip content={t.newTask} className="flex">
              <Button
                variant="ghost"
                isIconOnly
                aria-label={t.newTask}
                isDisabled={!editable}
                onPress={() => setEditing({ task: newTask(now, zone), isNew: true })}
                className="btn-s min-w-0 flex-none text-muted hover:text-foreground"
              >
                <Plus aria-hidden size={16} />
              </Button>
            </Tip>
          </div>
        </CardHeader>
        {!wide && tabList}
        {problem && <p className="pt-2 text-[12px] text-muted">{problem}</p>}
        <ScrollList box={box}>
          <TabFrame
            value={tab}
            order={TABS}
            idBase={tabs}
            onShown={() => {
              setPlaces(NONE)
              box.current?.scrollTo({ top: 0 })
            }}
            render={of => {
              const rows = listed(of)
              return rows.length === 0 ? (
                <EmptyLine className="px-0">{emptyText(shown, of, prefs.hideDone)}</EmptyLine>
              ) : (
                <ul
                  className={wide ? "grid grid-cols-2 gap-x-6 *:nth-2:border-t-0" : "flex flex-col"}
                >
                  {rows.map(row => (
                    <TaskItem
                      key={row.id}
                      row={row}
                      now={now}
                      zone={zone}
                      editable={editable}
                      onToggle={() => act(row, board.toggle)}
                      onToggleJudging={() => act(row, board.toggleJudging)}
                      onOpenNotice={
                        row.kind === "event" && row.notice
                          ? () => setOpened(row.notice?.id ?? null)
                          : undefined
                      }
                    />
                  ))}
                </ul>
              )
            }}
          />
        </ScrollList>
        <CustomTaskDialog editing={editing} zone={zone} onClose={() => setEditing(null)} />
        <NoticeDialog
          notice={openedNotice ?? null}
          rows={openedRows}
          now={now}
          zone={zone}
          editable={editable}
          onToggle={row => act(row, board.toggle)}
          onToggleJudging={row => act(row, board.toggleJudging)}
          onClose={() => setOpened(null)}
        />
      </Panel>
    </div>
  )
}

function newTask(now: number, zone: Zone): Editing["task"] {
  return {
    id: crypto.randomUUID(),
    name: "",
    repeat: "daily",
    days: 1,
    startDay: gameDay(now, zone),
    anchor: "start",
    note: "",
  }
}

/** Why a tab lists nothing: all of it done or not due yet, and hidden, or nothing in it. */
function emptyText(shown: readonly TaskRow[], tab: Tab, hideDone: boolean) {
  const rows = shown.filter(row => inTab(row, tab))
  if (hideDone && rows.length > 0) return rows.some(isWaiting) ? t.noneDue : t.allDone
  return tab === "custom" ? t.customEmpty : t.empty
}

/** Whether the element the ref goes on is at least `min` wide, known before it is first painted. */
function useWide(min: number) {
  const [wide, setWide] = useState(false)
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || typeof ResizeObserver === "undefined") return
      const measure = () => setWide(element.offsetWidth >= min)
      measure()
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    },
    [min],
  )
  return [ref, wide] as const
}

type TabsProps = {
  idBase: string
  tab: Tab
  counts: Record<Tab, number>
  onChange: (tab: Tab) => void
  className?: string
}

/** The tabs, each with how many of its tasks are still to do. */
function Tabs({ idBase, tab, counts, onChange, className }: TabsProps) {
  return (
    <Segmented
      mode="tab"
      size="s"
      className={className}
      idBase={idBase}
      label={t.tabsLabel}
      value={tab}
      options={TABS.map(option => ({
        value: option,
        label: (
          <>
            {t.tabs[option]}
            <span className="tabular ml-1.5 font-normal text-[12px] text-muted">
              {counts[option]}
            </span>
          </>
        ),
      }))}
      onPick={onChange}
    />
  )
}
