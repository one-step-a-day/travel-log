// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; no upstream page is touched.

import { Button } from "@heroui/react"
import { Info } from "lucide-react"
import { memo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react"
import { CheckboxField } from "@/components/CheckboxField"
import { ConfirmDelete } from "@/components/ConfirmDelete"
import { EmptyState } from "@/components/EmptyState"
import { FilterChip } from "@/components/FilterChip"
import { LabeledSelect, type SelectOption } from "@/components/LabeledSelect"
import { Notice } from "@/components/Notice"
import { SearchBox } from "@/components/SearchBox"
import { Tip } from "@/components/Tip"
import { type BagStatGrouping, UNSORTED } from "@/domain/bagstat"
import { MATERIAL_TABS, type MaterialTab } from "@/domain/names"
import { text } from "@/i18n"
import { getSnapshotExport, type Snapshot } from "@/lib/backend"
import { exportBagstatReport, installedFonts } from "@/lib/backend/report"
import { deleteSnapshots, setSnapshotKeepDays, snapshotKeepDays } from "@/lib/backend/retention"
import { revealFile } from "@/lib/backend/wishes"
import {
  type FirstLast,
  firstLastOfDay,
  formatDate,
  formatDateTime,
  formatNumber,
  formatTimeWithSeconds,
} from "@/lib/format"
import { useBatches } from "@/lib/useBatches"
import { useAccountStore } from "@/stores/accountStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { BagStatCard } from "./BagStatCard"
import {
  type BagStatGroup,
  type BagStatRow,
  bagstatGroups,
  bagstatRows,
  bagstatTotals,
  groupCounts,
  visibleBagstatRows,
} from "./compare"
import {
  type FontUses,
  loadFontUses,
  MOST_USED_FONT,
  recordFontUse,
  resolveFont,
  SYSTEM_FONT,
} from "./fontUsage"
import { loadLastHero, nextHero, saveLastHero } from "./heroRotation"
import { buildReport } from "./report/build"
import { eventsBlock } from "./report/events"
import { buildBook } from "./report/xlsx"
import { daysOf, expiredIds, idsBetween, KEEP_DAYS } from "./retention"
import { pickSpan } from "./span"

/** No snapshots of the account yet; a stable empty list. */
const NONE: never[] = []

const t = text.bagstat
/** Cards already drawn are skipped when the filters change: their rows stay the same. */
const Card = memo(BagStatCard)

/** A specialty's region name, or undefined for other sections. */
function regionName(region: string | undefined): string | undefined {
  return region === undefined ? undefined : (t.regions[region as keyof typeof t.regions] ?? region)
}

/** A group's heading: the author's tab, else the region for a specialty, else the section's name. */
function groupTitle(group: BagStatGroup, grouping: BagStatGrouping): string {
  if (grouping === "tabs") return text.materials.tabs[group.tab]
  const region = regionName(group.region)
  if (region !== undefined) return region
  return group.section === UNSORTED
    ? t.sections.unsorted
    : t.sections[group.section as keyof typeof t.sections]
}

/**
 * The bag's materials by our own sections, with what they held at both ends of the
 * chosen span. Header and toolbar, the section chips, then one block per section.
 */
export function BagStatPage() {
  const list = useAccountStore(
    s => s.accounts.find(g => g.token === s.shownAccount)?.snapshots ?? NONE,
  )

  // Only snapshots whose export is still kept can be read; head rows cannot.
  const readable = useMemo(() => list.filter(s => s.hasRaw), [list])

  // The spans chosen by hand; `null` follows the newest against the one before it.
  const startId = useAccountStore(s => s.bagstatStartId)
  const endId = useAccountStore(s => s.bagstatEndId)
  const daily = useAccountStore(s => s.bagstatDaily)

  // Read here rather than only inside the panels below: the box decides both what
  // a card draws and the order a block is built in, and the rows are built before
  // either panel exists.
  const onlyChanged = useAccountStore(s => s.bagstatOnlyChanged)

  // Newest first, so the end defaults to the first and the start to the second.
  const { start, end } = useMemo(
    () => pickSpan(readable, { startId, endId, daily }),
    [readable, startId, endId, daily],
  )

  const endEntry = useAccountStore(s => (end ? s.entries[end.id] : undefined))
  const startEntry = useAccountStore(s => (start ? s.entries[start.id] : undefined))
  const endAccount = endEntry?.status === "ready" ? endEntry.account : undefined
  const startAccount = startEntry?.status === "ready" ? startEntry.account : undefined

  useEffect(() => {
    if (end) void useAccountStore.getState().load(end.id)
    if (start) void useAccountStore.getState().load(start.id)
  }, [end, start])

  const rows = useMemo(
    () =>
      endAccount
        ? bagstatRows(endAccount, startAccount ?? null, { byChange: onlyChanged, grouping: "tabs" })
        : undefined,
    [endAccount, startAccount, onlyChanged],
  )
  const totals = useMemo(() => (rows ? bagstatTotals(rows) : undefined), [rows])

  const [writing, setWriting] = useState(false)
  const [written, setWritten] = useState<{
    path: string
    missingIcons: number
    bookPath: string | null
    bookError: string | null
    imagesPath: string | null
    imagesError: string | null
  } | null>(null)
  const [failed, setFailed] = useState(false)

  // What a run writes besides the page, which is always written.
  const products = useAccountStore(s => s.bagstatProducts)
  const font = useAccountStore(s => s.bagstatFont)
  // Reports written per font so far; kept across restarts for the most-used choice.
  const [fontUses, setFontUses] = useState<FontUses>(loadFontUses)
  // The font families installed on this computer; null until the backend answers.
  const [fonts, setFonts] = useState<string[] | null>(null)
  const reloadFonts = useCallback(() => {
    installedFonts()
      .then(setFonts)
      .catch(() => setFonts([]))
  }, [])
  useEffect(() => {
    reloadFonts()
  }, [reloadFonts])
  const pick = (key: keyof typeof products) => (next: boolean) =>
    useAccountStore.setState({ bagstatProducts: { ...products, [key]: next } })

  // The most days of snapshots kept, what a change to it is waiting for, and
  // the range of days the user is about to delete.
  const [keepDays, setKeepDays] = useState<number | null>(null)
  const [pending, setPending] = useState<{ days: number; ids: number[] } | null>(null)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [from, setFrom] = useState<number | null>(null)
  const [to, setTo] = useState<number | null>(null)
  const [rangeIds, setRangeIds] = useState<number[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [kept, setKept] = useState<string | null>(null)
  const [recordsFailed, setRecordsFailed] = useState(false)

  useEffect(() => {
    void snapshotKeepDays()
      .then(setKeepDays)
      .catch(() => {})
  }, [])

  const keepOptions = [
    { value: "", label: t.keepForever },
    ...KEEP_DAYS.map(days => ({ value: String(days), label: t.keepOption(days) })),
  ]
  const dayOptions = daysOf(list).map(day => ({ value: String(day), label: formatDate(day) }))
  const rangeCount = from === null || to === null ? 0 : idsBetween(list, from, to).length

  /** A limit picked: stored at once when nothing is older than it, else asked for. */
  async function chooseKeep(value: string) {
    const days = value === "" ? null : Number(value)
    if (days === null) {
      await applyKeep(null, [])
      return
    }
    // What is older than the limit comes from the list, which may still be on its way.
    if (useSnapshotStore.getState().snapshots === null) await useSnapshotStore.getState().load()
    const ids = expiredIds(useSnapshotStore.getState().snapshots ?? NONE, days, Date.now())
    if (ids.length === 0) {
      await applyKeep(days, [])
      return
    }
    setPending({ days, ids })
  }

  async function applyKeep(days: number | null, ids: number[]) {
    setBusy(true)
    setRecordsFailed(false)
    try {
      await setSnapshotKeepDays(days)
      const gone = ids.length > 0 ? await deleteSnapshots(ids) : 0
      await useSnapshotStore.getState().load()
      setKeepDays(days)
      setKept(t.keepDone(days, gone))
    } catch {
      setRecordsFailed(true)
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  /** Opens the range on its oldest day, so nothing wider is picked by accident. */
  function openRange() {
    const days = daysOf(list)
    const oldest = days[days.length - 1] ?? null
    setFrom(oldest)
    setTo(oldest)
    setRangeOpen(true)
  }

  function askRange() {
    if (from === null || to === null) return
    setRangeIds(idsBetween(list, from, to))
  }

  async function applyRange(ids: number[]) {
    setBusy(true)
    setRecordsFailed(false)
    try {
      const gone = await deleteSnapshots(ids)
      await useSnapshotStore.getState().load()
      setKept(t.rangeDone(gone))
      setRangeOpen(false)
    } catch {
      setRecordsFailed(true)
    } finally {
      setBusy(false)
      setRangeIds(null)
    }
  }

  /**
   * Writes the report of the chosen span and the products ticked beside the
   * button: the page's rows for the bag, and the two exports for everything
   * else that changed. The classification the page is on decides how they
   * group it.
   */
  async function write() {
    if (!rows || !end || !start) return
    setWriting(true)
    setFailed(false)
    try {
      const [startRaw, endRaw] = await Promise.all([
        getSnapshotExport(start.id),
        getSnapshotExport(end.id),
      ])
      const growth = eventsBlock(startRaw, endRaw)
      const writtenFont = resolveFont(font, fontUses, fonts)
      const hero = nextHero(loadLastHero())
      const report = buildReport({ rows, start, end, growth, font: writtenFont, hero })
      const book = products.book ? buildBook({ rows, start, end }) : null
      const images =
        products.sections || products.preview || products.small
          ? {
              dir: t.report.sectionsDir(report.span),
              stem: t.report.previewName(report.span),
              sections: products.sections,
              preview: products.preview,
              small: products.small,
            }
          : null
      const written = await exportBagstatReport(report.html, report.fileName, book, images)
      saveLastHero(hero)
      setFontUses(recordFontUse(fontUses, writtenFont))
      setWritten(written)
    } catch {
      setFailed(true)
    } finally {
      setWriting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4.5 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-col">
          <h1 className="font-semibold text-[20px] leading-[1.3]">{t.title}</h1>
          {rows && totals && end && (
            <span className="text-[12px] text-muted tabular">
              {[
                t.summary(formatNumber(totals.kinds)),
                t.changed(formatNumber(totals.changed)),
                start
                  ? t.span(formatDateTime(start.takenAt), formatDateTime(end.takenAt))
                  : t.along(formatDateTime(end.takenAt)),
              ].join(" · ")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {readable.length > 1 && (
            <>
              <Span end={end} start={start} readable={readable} />
              <CheckboxField
                checked={daily}
                label={t.dailyFirst}
                onChange={next => useAccountStore.setState({ bagstatDaily: next })}
              />
            </>
          )}
          <LabeledSelect
            label={t.keepDays}
            value={keepDays === null ? "" : String(keepDays)}
            options={keepOptions}
            isDisabled={busy}
            onChange={value => void chooseKeep(value)}
          />
          {keepDays !== null && (
            <Tip content={t.keepNote(keepDays)} className="flex flex-none cursor-help text-muted">
              <Info role="img" aria-label={t.keepNote(keepDays)} className="size-4" />
            </Tip>
          )}
          <Button
            variant="secondary"
            size="sm"
            isDisabled={busy || dayOptions.length === 0}
            onPress={openRange}
          >
            {t.deleteRecords}
          </Button>
        </div>
      </div>
      {rangeOpen && (
        <div className="flex flex-wrap items-center gap-3">
          <LabeledSelect
            label={t.rangeFrom}
            value={from === null ? "" : String(from)}
            options={dayOptions}
            onChange={value => setFrom(Number(value))}
          />
          <LabeledSelect
            label={t.rangeTo}
            value={to === null ? "" : String(to)}
            options={dayOptions}
            onChange={value => setTo(Number(value))}
          />
          <span className="text-[12px] text-muted tabular">{t.rangeCount(rangeCount)}</span>
          <Button
            variant="danger"
            size="sm"
            isDisabled={busy || rangeCount === 0}
            onPress={askRange}
          >
            {t.deleteRecords}
          </Button>
          <Button
            variant="tertiary"
            size="sm"
            isDisabled={busy}
            onPress={() => setRangeOpen(false)}
          >
            {text.confirmDelete.cancel}
          </Button>
        </div>
      )}
      {kept && <Notice tone="ok" detail={kept} />}
      {recordsFailed && <Notice tone="err" detail={t.recordsFailed} />}
      {written && (
        <Notice
          tone="ok"
          title={t.generated}
          detail={[
            written.path,
            ...(written.bookPath
              ? [written.bookPath]
              : written.bookError
                ? [`${t.report.bookFailed} (${written.bookError})`]
                : []),
            ...(written.imagesPath
              ? [written.imagesPath]
              : written.imagesError
                ? [`${t.report.imagesFailed} (${written.imagesError})`]
                : []),
            ...(written.missingIcons > 0 ? [t.missingIcons(written.missingIcons)] : []),
          ].join(" · ")}
          actions={
            <Button
              variant="secondary"
              size="sm"
              onPress={() => void revealFile(written.path).catch(() => {})}
            >
              {t.showInFolder}
            </Button>
          }
        />
      )}
      {failed && <Notice tone="err" detail={t.generateFailed} />}
      {rows && rows.length > 0 && (
        <Toolbar
          action={
            start ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  isDisabled={writing}
                  onPress={() => void write()}
                >
                  {writing ? t.generating : t.generate}
                </Button>
                <CheckboxField
                  checked
                  disabled
                  label={t.report.wantPage}
                  onChange={() => undefined}
                />
                <CheckboxField
                  checked={products.book}
                  label={t.report.wantBook}
                  onChange={pick("book")}
                />
                <CheckboxField
                  checked={products.sections}
                  label={t.report.wantSections}
                  onChange={pick("sections")}
                />
                <CheckboxField
                  checked={products.preview}
                  label={t.report.wantPreview}
                  onChange={pick("preview")}
                />
                <CheckboxField
                  checked={products.small}
                  label={t.report.wantSmall}
                  onChange={pick("small")}
                />
                <LabeledSelect
                  label={t.report.font}
                  value={font}
                  options={fontOptions(fonts, font, fontUses)}
                  onOpenChange={open => {
                    if (open) reloadFonts()
                  }}
                  onChange={value => useAccountStore.setState({ bagstatFont: value })}
                />
                <span className="text-[12px] text-muted">{t.desktopNote}</span>
              </div>
            ) : undefined
          }
        />
      )}
      {rows &&
        (rows.length === 0 ? (
          <EmptyState>{t.empty}</EmptyState>
        ) : (
          <Tabbed rows={rows} onlyChanged={onlyChanged} />
        ))}
      <ConfirmDelete
        open={pending !== null}
        title={t.keepTitle}
        busy={busy}
        onAnswer={remove => {
          if (remove && pending) void applyKeep(pending.days, pending.ids)
          else setPending(null)
        }}
      >
        {pending === null ? "" : t.keepConfirm(pending.days, pending.ids.length)}
      </ConfirmDelete>
      <ConfirmDelete
        open={rangeIds !== null}
        title={t.rangeTitle}
        busy={busy}
        onAnswer={remove => {
          if (remove && rangeIds) void applyRange(rangeIds)
          else setRangeIds(null)
        }}
      >
        {rangeIds === null || from === null || to === null
          ? ""
          : t.rangeConfirm(rangeIds.length, formatDate(from), formatDate(to))}
      </ConfirmDelete>
    </div>
  )
}

/**
 * A day's heading in the span lists. The rows under it carry times alone, so
 * the date has to read at a glance: in full contrast, a touch larger than the
 * times and in semibold.
 */
const DAY_HEADING = "text-[14px] font-semibold text-foreground"

/**
 * The start and end snapshot selects: the span the page compares.
 *
 * A day's rows sit under its date, and each row says which of its day it is.
 * The user reads a span day by day: a day's first snapshot opens it and its
 * last closes it, and the reader has to know which of the rows that is without
 * working the dates out himself.
 */
function Span({
  end,
  start,
  readable,
}: {
  end: Snapshot | undefined
  start: Snapshot | undefined
  readable: readonly Snapshot[]
}) {
  const options = useMemo(() => spanOptions(readable), [readable])
  return (
    <div className="flex flex-wrap items-baseline gap-3">
      <LabeledSelect
        label={t.start}
        value={String(start?.id ?? "")}
        options={options}
        groupClassName={DAY_HEADING}
        onChange={value => useAccountStore.setState({ bagstatStartId: Number(value) })}
      />
      <LabeledSelect
        label={t.end}
        value={String(end?.id ?? "")}
        options={options}
        groupClassName={DAY_HEADING}
        onChange={value => useAccountStore.setState({ bagstatEndId: Number(value) })}
      />
    </div>
  )
}

/**
 * The font picker's rows: the device's own fonts, then the most-used choice
 * naming the family the most reports were written with (the device's own
 * without history), then every family the backend found installed on this
 * computer under one heading. A picked family the list no longer holds
 * (uninstalled meanwhile) stays listed so the frame still names it.
 */
export function fontOptions(
  installed: readonly string[] | null,
  chosen: string,
  uses: FontUses = {},
): SelectOption[] {
  const families = installed ?? []
  const heading = t.report.fontInstalled(families.length)
  const frequent = resolveFont(MOST_USED_FONT, uses, installed)
  const target = frequent === SYSTEM_FONT ? t.report.fontSystem : frequent
  return [
    { value: SYSTEM_FONT, label: t.report.fontSystem },
    {
      value: MOST_USED_FONT,
      label: t.report.fontMostUsed,
      frame: t.report.fontMostUsedFrame(target),
      hint: target,
    },
    ...(chosen !== SYSTEM_FONT && chosen !== MOST_USED_FONT && !families.includes(chosen)
      ? [{ value: chosen, label: chosen }]
      : []),
    ...families.map(name => ({ value: name, label: name, group: heading })),
  ]
}

/**
 * The rows of both selects. The day heads its rows and a row carries its time
 * alone: a day holding several snapshots would otherwise write its date on
 * every one of them, and the reader would have to pick the times out of that.
 *
 * Seconds, not minutes: two snapshots of one minute would otherwise read as
 * two identical rows, and the mark on the earlier one would look arbitrary.
 * The frame keeps the whole date and time, since the heading is gone once the
 * list closes.
 */
export function spanOptions(readable: readonly Pick<Snapshot, "id" | "takenAt">[]) {
  const times = readable.map(s => s.takenAt)
  return readable.map(s => ({
    value: String(s.id),
    label: formatTimeWithSeconds(s.takenAt),
    group: dayHeading(s.takenAt),
    frame: `${dayHeading(s.takenAt)} ${formatTimeWithSeconds(s.takenAt)}`,
    // A badge rather than a hint: the frame keeps showing it after the list
    // closes, so the chosen span still says it opens or closes that day.
    badge: dayMark(firstLastOfDay(times, s.takenAt)),
  }))
}

/** A day's date with its weekday, as the span lists head their rows. */
function dayHeading(ms: number): string {
  const weekday = (new Date(ms).getDay() + 6) % 7
  return `${formatDate(ms)} ${t.weekday(text.planner.weekdays[weekday] ?? "")}`
}

/** The wording for which of its day a snapshot is; undefined for a day's middle. */
function dayMark(mark: FirstLast): string | undefined {
  if (mark === "first") return t.firstOfDay
  if (mark === "last") return t.lastOfDay
  if (mark === "both") return t.onlyOfDay
  // Several snapshots in one minute define neither end alone: saying nothing is
  // truer than picking one of them as the day's edge.
  return undefined
}

/** "Only changed", the classification box, the search box and the page's own button. */
function Toolbar({ action }: { action?: ReactNode }) {
  const onlyChanged = useAccountStore(s => s.bagstatOnlyChanged)
  const query = useAccountStore(s => s.bagstatQuery)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <CheckboxField
        checked={onlyChanged}
        label={t.onlyChanged}
        onChange={next => useAccountStore.setState({ bagstatOnlyChanged: next })}
      />
      <SearchBox
        value={query}
        label={t.search}
        onChange={next => useAccountStore.setState({ bagstatQuery: next })}
      />
      {action}
    </div>
  )
}

/** The chips of the chosen classification, then the chosen block's rows. */
function Tabbed({ rows, onlyChanged }: { rows: readonly BagStatRow[]; onlyChanged: boolean }) {
  const query = useAccountStore(s => s.bagstatQuery)
  const chosen = useAccountStore(s => s.bagstatGroup)
  // Counted with the chip left out: a chip shows what pressing it would
  // show, so the numbers stay while the chosen one changes.
  const elsewhere = useMemo(
    () => visibleBagstatRows(rows, { onlyChanged, query }),
    [rows, onlyChanged, query],
  )
  const shown = useMemo(() => {
    const picked = chosen === "all" ? undefined : chosen
    return visibleBagstatRows(rows, { onlyChanged, query, tab: picked as MaterialTab | undefined })
  }, [rows, onlyChanged, query, chosen])
  const counts = useMemo(() => groupCounts(elsewhere, "tabs"), [elsewhere])
  const groups = useMemo(() => bagstatGroups(shown, "tabs"), [shown])
  return (
    <>
      <Chips counts={counts} />
      <Groups
        groups={groups}
        grouping="tabs"
        resetOn={[onlyChanged, query, chosen]}
        showDelta={onlyChanged}
      />
    </>
  )
}

/** Pressed chips in a fieldset, as the other pages' filters are. */
function Chips({ counts }: { counts: ReadonlyMap<string, number> }) {
  const chosen = useAccountStore(s => s.bagstatGroup)
  return (
    <fieldset aria-label={text.materials.byTab} className="flex flex-wrap gap-1.5">
      <FilterChip
        pressed={chosen === "all"}
        onPress={() => useAccountStore.setState({ bagstatGroup: "all" })}
      >
        {t.all}
      </FilterChip>
      {MATERIAL_TABS.map(option => (
        <FilterChip
          key={option}
          pressed={chosen === option}
          onPress={() => useAccountStore.setState({ bagstatGroup: option })}
        >
          {text.materials.tabs[option]}
          <span className="font-normal text-[12px] text-muted tabular">
            {formatNumber(counts.get(option) ?? 0)}
          </span>
        </FilterChip>
      ))}
    </fieldset>
  )
}

/** A block's rows, or a note when the filters leave none. */
function Groups({
  groups,
  grouping,
  resetOn,
  showDelta,
}: {
  groups: readonly BagStatGroup[]
  grouping: BagStatGrouping
  resetOn: readonly unknown[]
  /** Whether a card draws its change; the page passes its own checkbox down. */
  showDelta: boolean
}) {
  const flat = useMemo(() => groups.flatMap(group => group.rows), [groups])
  // `visible` holds the rows drawn so far; `more` says another batch waits. As the artifact cards do,
  // the blocks take their rows from that count, so a batch never draws more than it holds.
  const { visible, more, sentinel } = useBatches(flat, resetOn)
  if (groups.length === 0) return <EmptyState>{t.none}</EmptyState>
  let left = visible.length
  return (
    <>
      {groups.map(group => {
        if (left <= 0) return null
        const rows = group.rows.slice(0, left)
        left -= rows.length
        const title = groupTitle(group, grouping)
        return (
          <section key={group.key} aria-label={title} className="flex flex-col gap-2.5">
            <div className="flex items-baseline gap-2">
              <h2 className="font-semibold text-[15px]">{title}</h2>
              <span className="text-[12px] text-muted tabular">
                {t.kinds(formatNumber(group.rows.length))}
              </span>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5">
              {rows.map(row => (
                <Card key={row.key} row={row} showDelta={showDelta} />
              ))}
            </ul>
          </section>
        )
      })}
      {more && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  )
}
