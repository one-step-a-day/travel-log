// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics page; no upstream page is touched.

import { Button } from "@heroui/react"
import { memo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react"
import { Bar } from "@/components/Bar"
import { CheckboxField, TickBox } from "@/components/CheckboxField"
import { ConfirmDelete } from "@/components/ConfirmDelete"
import { EmptyState } from "@/components/EmptyState"
import { FilterChip } from "@/components/FilterChip"
import { LabeledSelect, type SelectOption } from "@/components/LabeledSelect"
import { NoteTip } from "@/components/NoteTip"
import { Notice } from "@/components/Notice"
import { SearchBox } from "@/components/SearchBox"
import type { Account } from "@/domain/account"
import { MATERIAL_TABS, type MaterialTab } from "@/domain/names"
import { buildBuckets } from "@/domain/trend"
import { useMaterialHistory } from "@/features/materials/history"
import { ItemTrend } from "@/features/materials/ItemTrend"
import { MaterialCard } from "@/features/materials/MaterialCard"
import { type MaterialRow, materialRow } from "@/features/materials/order"
import { text } from "@/i18n"
import { getSnapshotExport, isHead, type Snapshot } from "@/lib/backend"
import { getMaterialHistory } from "@/lib/backend/materials"
import { exportBagstatReport, installedFonts } from "@/lib/backend/report"
import { deleteSnapshots, setSnapshotKeepDays, snapshotKeepDays } from "@/lib/backend/retention"
import { revealFile } from "@/lib/backend/wishes"
import { cn } from "@/lib/cn"
import { formatDate, formatNumber, formatTime } from "@/lib/format"
import { motionAllowed } from "@/lib/motion"
import { useBatches } from "@/lib/useBatches"
import { useListGlide } from "@/lib/useListGlide"
import { useNow } from "@/lib/useNow"
import { useAccountStore } from "@/stores/accountStore"
import { useIconStore } from "@/stores/iconStore"
import { usePinnedMaterialsStore } from "@/stores/pinnedMaterialsStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { BagStatCard } from "./BagStatCard"
import {
  type BagStatBranchGroup,
  type BagStatRow,
  bagstatBranchGroups,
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
import { eventsBlock, hasExplorationPoints, withExplorationFrom } from "./report/events"
import { ensureReportReference } from "./report/reference"
import { buildBook } from "./report/xlsx"
import { daysOf, deletionEffects, expiredIds, idsBetween, KEEP_DAYS } from "./retention"
import { SnapshotTransfer, type TransferNotice } from "./SnapshotTransfer"
import { pickSpan, readableSnapshots, staleSpan } from "./span"
import { dayHeading, spanOptions } from "./spanRows"

/** No snapshots of the account yet; a stable empty list. */
const NONE: never[] = []
const NO_PINS: readonly string[] = []
/** The days a pinned card's small line covers. */
const SPARK_DAYS = 30

const t = text.bagstat
/** Cards already drawn are skipped when the filters change: their rows stay the same. */
const Card = memo(BagStatCard)
const PinnedCard = memo(MaterialCard)

/**
 * The bag's materials by tab chip and game-type branch, with what they held at
 * both ends of the chosen span. Header and toolbar, the chips, then one block
 * per type branch, as on the materials page.
 */
export function BagStatPage() {
  const list = useAccountStore(
    s => s.accounts.find(g => g.token === s.shownAccount)?.snapshots ?? NONE,
  )
  const allSnapshots = useSnapshotStore(s => s.snapshots)

  // Only saved snapshots whose export is still kept can be read; head rows
  // are live cursors that change under the span.
  const readable = useMemo(() => readableSnapshots(list), [list])

  // The spans chosen by hand; `null` follows the newest against the one before it.
  const startId = useAccountStore(s => s.bagstatStartId)
  const endId = useAccountStore(s => s.bagstatEndId)
  const daily = useAccountStore(s => s.bagstatDaily)
  const stale = useMemo(() => staleSpan(readable, { startId, endId }), [readable, startId, endId])
  const hasStale = stale.start || stale.end
  const staleText = hasStale
    ? stale.start && stale.end
      ? t.staleBoth
      : stale.start
        ? t.staleStart
        : t.staleEnd
    : null

  // Passed down so the chip counts and the list filter by the same box; the box
  // only narrows the list, never the order rows stand in or a tile's change.
  const onlyChanged = useAccountStore(s => s.bagstatOnlyChanged)
  const query = useAccountStore(s => s.bagstatQuery)

  // Icons still downloading ahead: a report written now would miss the ones not in yet.
  const prefetchOn = useIconStore(s => s.prefetch)
  const iconProgress = useIconStore(s => s.progress)
  const iconsDownloading =
    prefetchOn && iconProgress?.running && iconProgress.total > 0 ? iconProgress : null

  // Newest first, so the end defaults to the first and the start to the second.
  const { start, end } = useMemo(
    () => pickSpan(readable, { startId, endId, daily }),
    [readable, startId, endId, daily],
  )
  const samePoint = start !== undefined && end !== undefined && start.id === end.id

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
      endAccount ? bagstatRows(endAccount, startAccount ?? null, { grouping: "tabs" }) : undefined,
    [endAccount, startAccount],
  )
  const totals = useMemo(() => (rows ? bagstatTotals(rows) : undefined), [rows])

  // The same per-UID follow list the materials page keeps, so pins carry over both ways.
  const uid = end?.uid ?? null
  const pinEntry = usePinnedMaterialsStore(s => (uid === null ? undefined : s.byUid[uid]))
  useEffect(() => {
    if (uid !== null) void usePinnedMaterialsStore.getState().load(uid)
  }, [uid])
  const pinKeys = pinEntry?.status === "ready" ? pinEntry.keys : NO_PINS
  const pins = useMemo(
    () => (uid === null || pinEntry?.status !== "ready" ? null : new Set(pinKeys)),
    [uid, pinEntry?.status, pinKeys],
  )
  const onPin = useCallback(
    (key: string) => {
      if (uid !== null) usePinnedMaterialsStore.getState().toggle(uid, key)
    },
    [uid],
  )
  const [opened, setOpened] = useState<{ key: string; open: boolean }>()
  const onOpen = useCallback((key: string) => setOpened({ key, open: true }), [])
  const onCloseTrend = useCallback(() => {
    setOpened(before => before && { ...before, open: false })
  }, [])
  const openedRow: MaterialRow | undefined = useMemo(() => {
    if (!opened || !endAccount) return undefined
    return materialRow(opened.key, endAccount, startAccount ?? null)
  }, [opened, endAccount, startAccount])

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
  const [transfer, setTransfer] = useState<TransferNotice | null>(null)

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
    useAccountStore.getState().setBagstatProduct(key, next)
  // biome-ignore lint/correctness/useExhaustiveDependencies: clears the written notices when any report input changes
  useEffect(() => {
    setWritten(null)
    setFailed(false)
  }, [
    start?.id,
    end?.id,
    startId,
    endId,
    daily,
    uid,
    font,
    products.book,
    products.sections,
    products.preview,
    products.small,
    products.expand,
    products.hideUid,
    products.openAfter,
  ])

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
  const cascadeNote = (ids: readonly number[] | null, pool: readonly Snapshot[] = list) => {
    if (!ids || ids.length === 0) return ""
    const wanted = new Set(ids)
    const { anchors, imports } = deletionEffects(pool.filter(s => wanted.has(s.id)))
    const parts = [
      anchors > 0 ? t.deleteCascadeNote(anchors) : "",
      imports > 0 ? t.deleteImportNote(imports) : "",
    ]
    return parts.filter(Boolean).join(" ")
  }

  /** A limit picked: stored at once when nothing is older than it, else asked for. */
  async function chooseKeep(value: string) {
    const days = value === "" ? null : Number(value)
    if (days === null) {
      await applyKeep(null, [])
      return
    }
    // What is older than the limit comes from the list, which may still be on its way.
    if (useSnapshotStore.getState().snapshots === null) await useSnapshotStore.getState().load()
    const snapshots = useSnapshotStore.getState().snapshots
    if (snapshots === null) {
      setRecordsFailed(true)
      return
    }
    const ids = expiredIds(snapshots, days, Date.now())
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
      const gone = ids.length > 0 ? await deleteSnapshots(ids) : 0
      await setSnapshotKeepDays(days)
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
    if (!rows || !end || !start || hasStale || samePoint) return
    setWriting(true)
    setFailed(false)
    try {
      const changedKeys = rows.filter(r => r.delta !== 0).map(r => r.key)
      const keptIds = list.filter(s => !isHead(s) && s.hasRaw).map(s => s.id)
      const historyPromise =
        keptIds.length > 0 && changedKeys.length > 0
          ? getMaterialHistory(keptIds, changedKeys).catch(() => [])
          : Promise.resolve([])
      const [startRaw0, endRaw0, rawCounts] = await Promise.all([
        getSnapshotExport(start.id),
        getSnapshotExport(end.id),
        historyPromise,
      ])
      // A capture can end without its exploration points; borrow them from
      // the nearest complete snapshot of the same account.
      const repairExplore = async (raw: unknown, snap: Snapshot) => {
        if (hasExplorationPoints(raw)) return raw
        const nearest = readable
          .filter(s => s.id !== snap.id)
          .sort((a, b) => Math.abs(a.takenAt - snap.takenAt) - Math.abs(b.takenAt - snap.takenAt))
          .slice(0, 4)
        for (const candidate of nearest) {
          try {
            const other = await getSnapshotExport(candidate.id)
            if (hasExplorationPoints(other)) return withExplorationFrom(raw, other)
          } catch {
            // A deleted snapshot simply means trying the next nearest one.
          }
        }
        return raw
      }
      const [startRaw, endRaw] =
        hasExplorationPoints(startRaw0) && hasExplorationPoints(endRaw0)
          ? [startRaw0, endRaw0]
          : await Promise.all([repairExplore(startRaw0, start), repairExplore(endRaw0, end)])
      const countsRows = [...rawCounts].sort((a, b) => a.takenAt - b.takenAt || a.id - b.id)
      const points: Record<string, [number, number][]> = {}
      changedKeys.forEach((key, index) => {
        points[key] = countsRows.map(r => [r.takenAt, r.counts[index] ?? 0])
      })
      await ensureReportReference()
      const growth = eventsBlock(startRaw, endRaw, undefined, products.expand)
      const writtenFont = resolveFont(font, fontUses, fonts)
      const hero = nextHero(loadLastHero())
      // Public-sharing mode omits the UID from the page, workbook, and every output name.
      const docEnd = products.hideUid ? { ...end, uid: null } : end
      const report = buildReport({
        rows,
        start,
        end: docEnd,
        growth,
        font: writtenFont,
        hero,
        history: { points, exports: countsRows.length, since: countsRows[0]?.takenAt },
        pins: pinKeys,
        now: end.takenAt,
      })
      const book = products.book ? buildBook({ rows, start, end: docEnd }) : null
      const images =
        products.sections || products.preview || products.small
          ? {
              dir: t.report.sectionsDir(report.tag),
              stem: t.report.previewName(report.tag),
              sections: products.sections,
              preview: products.preview,
              small: products.small,
            }
          : null
      const written = await exportBagstatReport(
        report.html,
        report.fileName,
        book,
        images,
        products.openAfter,
      )
      saveLastHero(hero)
      setFontUses(recordFontUse(fontUses, writtenFont))
      setWritten(written)
    } catch {
      setFailed(true)
    } finally {
      setWriting(false)
    }
  }

  const spanLine = end
    ? start
      ? t.span(
          `${dayHeading(start.takenAt)} ${formatTime(start.takenAt)}`,
          `${dayHeading(end.takenAt)} ${formatTime(end.takenAt)}`,
        )
      : t.along(`${dayHeading(end.takenAt)} ${formatTime(end.takenAt)}`)
    : undefined

  return (
    <div className="flex min-h-full flex-col gap-4.5 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-semibold text-[20px] leading-[1.3]">{t.title}</h1>
        {rows && totals && end && (
          <span className="text-[12px] text-muted tabular">
            {[
              t.summary(formatNumber(totals.kinds)),
              t.changed(formatNumber(totals.changed)),
              ...(spanLine ? [spanLine] : []),
              t.sourceLocal,
            ].join(" · ")}
          </span>
        )}
      </div>
      {iconsDownloading && (
        <Notice
          tone="info"
          title={t.iconsPendingTitle}
          detail={t.iconsPending(
            formatNumber(iconsDownloading.done),
            formatNumber(iconsDownloading.total),
            String(Math.floor((iconsDownloading.done / iconsDownloading.total) * 100)),
          )}
        >
          <Bar value={iconsDownloading.done / iconsDownloading.total} className="h-1 max-w-72" />
        </Notice>
      )}
      {staleText && (
        <Notice
          tone="warn"
          detail={staleText}
          actions={
            <Button
              variant="secondary"
              size="sm"
              onPress={() => useAccountStore.setState({ bagstatStartId: null, bagstatEndId: null })}
            >
              {t.resetSpan}
            </Button>
          }
        />
      )}
      {samePoint && !hasStale && <Notice tone="warn" detail={t.sameSpan} />}
      {kept && <Notice tone="ok" detail={kept} />}
      {recordsFailed && <Notice tone="err" detail={t.recordsFailed} />}
      {transfer && (
        <Notice
          tone={transfer.tone}
          detail={transfer.detail}
          actions={
            transfer.path === undefined ? undefined : (
              <Button
                variant="secondary"
                size="sm"
                onPress={() => void revealFile(transfer.path ?? "").catch(() => {})}
              >
                {t.showInFolder}
              </Button>
            )
          }
        />
      )}
      {written && (
        <Notice
          tone={written.bookError || written.imagesError ? "warn" : "ok"}
          title={written.bookError || written.imagesError ? t.partialGenerated : t.generated}
          detail={[
            ...writtenNames(written),
            ...(written.bookError ? [t.report.bookFailed] : []),
            ...(written.imagesError
              ? [written.imagesPath ? t.report.imagesPartFailed : t.report.imagesFailed]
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
      {pinEntry?.status === "failed" && (
        <Notice tone="err" title={text.materials.pinsFailed} detail={pinEntry.error ?? undefined} />
      )}
      {pinEntry?.saveError && (
        <Notice tone="err" title={text.materials.pinsSaveFailed} detail={pinEntry.saveError} />
      )}
      <div className="bag-controls">
        <fieldset className="bag-group">
          <legend className="sr-only">{t.groupRange}</legend>
          <span aria-hidden className="bag-group-label">
            {t.groupRange}
          </span>
          <div className="bag-group-body">
            {readable.length > 1 && (
              <>
                <Span end={end} start={start} readable={readable} />
                <CheckboxField
                  variant="plain"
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
            {keepDays !== null && <NoteTip note={t.keepNote(keepDays)} />}
          </div>
        </fieldset>
        {rangeOpen && (
          <div className="bag-group">
            <span aria-hidden className="bag-group-label" />
            <div className="bag-group-body">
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
              <Button variant="danger" isDisabled={busy || rangeCount === 0} onPress={askRange}>
                {t.deleteRecords}
              </Button>
              <Button variant="tertiary" isDisabled={busy} onPress={() => setRangeOpen(false)}>
                {text.confirmDelete.cancel}
              </Button>
            </div>
          </div>
        )}
        <fieldset className="bag-group">
          <legend className="sr-only">{t.groupData}</legend>
          <span aria-hidden className="bag-group-label">
            {t.groupData}
          </span>
          <div className="bag-group-body">
            {rows && rows.length > 0 && (
              <>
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
              </>
            )}
            <SnapshotTransfer
              readable={readable}
              startId={start?.id}
              endId={end?.id}
              onNotice={setTransfer}
            />
            <span className="bag-group-danger">
              <Button
                variant="danger-soft"
                isDisabled={busy || dayOptions.length === 0}
                onPress={openRange}
              >
                {t.deleteRecords}
              </Button>
            </span>
          </div>
        </fieldset>
        {rows && rows.length > 0 && start && (
          <fieldset className="bag-group">
            <legend className="sr-only">{t.groupOutput}</legend>
            <span aria-hidden className="bag-group-label">
              {t.groupOutput}
            </span>
            <div className="bag-group-body">
              <Button
                variant="primary"
                isDisabled={writing || hasStale || samePoint}
                onPress={() => void write()}
              >
                {writing ? t.generating : t.generate}
              </Button>
              <fieldset className="bag-fieldset">
                <legend className="sr-only">{t.report.generateGroup}</legend>
                <span aria-hidden className="bag-inline-label">
                  {t.report.generateGroup}
                </span>
                <span className="bag-included">
                  <TickBox checked />
                  {t.report.wantPage}
                  <span className="bag-included-note">{t.report.alwaysIncluded}</span>
                </span>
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
                <CheckboxField
                  checked={products.expand}
                  label={t.report.wantExpand}
                  onChange={pick("expand")}
                />
                <CheckboxField
                  checked={products.hideUid}
                  label={t.report.wantHideUid}
                  onChange={pick("hideUid")}
                />
                <CheckboxField
                  checked={products.openAfter}
                  label={t.report.openAfter}
                  onChange={pick("openAfter")}
                />
              </fieldset>
              {/* Kept together so a wrap never leaves the note icon orphaned on its own row.
                  gap-3 leaves the same 8px the row gap leaves beside NoteTip's 24px hit box. */}
              <span className="inline-flex items-center gap-3">
                <LabeledSelect
                  label={t.report.font}
                  value={font}
                  options={fontOptions(fonts, font, fontUses)}
                  onOpenChange={open => {
                    if (open) reloadFonts()
                  }}
                  onChange={value => useAccountStore.setState({ bagstatFont: value })}
                />
                <NoteTip note={t.desktopNote} />
              </span>
            </div>
          </fieldset>
        )}
      </div>
      {rows &&
        (rows.length === 0 ? (
          <EmptyState>{t.empty}</EmptyState>
        ) : (
          <Tabbed rows={rows} onlyChanged={onlyChanged} pins={pins} onOpen={onOpen} onPin={onPin} />
        ))}
      {endAccount && pinKeys.length > 0 && (
        <PinnedFrame shown={pinKeys.join()}>
          <Pinned
            keys={pinKeys}
            endAccount={endAccount}
            startAccount={startAccount ?? null}
            onOpen={onOpen}
            onPin={onPin}
          />
        </PinnedFrame>
      )}
      <ItemTrend
        row={openedRow}
        isOpen={opened?.open === true && openedRow !== undefined}
        onClose={onCloseTrend}
        pinned={pins && openedRow ? pins.has(openedRow.key) : null}
        onPin={onPin}
      />
      <ConfirmDelete
        open={pending !== null}
        title={t.keepTitle}
        busy={busy}
        onAnswer={remove => {
          if (remove && pending) void applyKeep(pending.days, pending.ids)
          else setPending(null)
        }}
      >
        {pending === null
          ? ""
          : `${t.keepConfirm(pending.days, pending.ids.length)} ${cascadeNote(pending.ids, allSnapshots ?? list)}`}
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
          : `${t.rangeConfirm(rangeIds.length, formatDate(from), formatDate(to))} ${cascadeNote(rangeIds)}`}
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
        onChange={value =>
          useAccountStore.setState({ bagstatStartId: Number(value), bagstatDaily: false })
        }
      />
      <LabeledSelect
        label={t.end}
        value={String(end?.id ?? "")}
        options={options}
        groupClassName={DAY_HEADING}
        onChange={value =>
          useAccountStore.setState({ bagstatEndId: Number(value), bagstatDaily: false })
        }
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

/** The tab chips and the active filters, then the game-type branches of what they keep. */
type TabbedProps = {
  rows: readonly BagStatRow[]
  onlyChanged: boolean
  pins: ReadonlySet<string> | null
  onOpen: (key: string) => void
  onPin: (key: string) => void
}

function Tabbed({ rows, onlyChanged, pins, onOpen, onPin }: TabbedProps) {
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
  // Branches and tiles inside them read as on the materials page: game type
  // order, then rarity and name, with currency in one untitled block.
  const groups = useMemo(
    () => bagstatBranchGroups(shown, text.materials.noType, { bagOrder: true }),
    [shown],
  )
  const active = [
    onlyChanged ? t.onlyChanged : null,
    query ? t.filterSearch(query) : null,
    chosen === "all" ? null : text.materials.tabs[chosen as MaterialTab],
  ].filter((label): label is string => label !== null)
  const toTop = () => {
    const page = document.querySelector('section[data-page="bagstat"]')
    page?.scrollTo({ top: 0, behavior: motionAllowed() ? "smooth" : "auto" })
  }
  return (
    <>
      {/* Stays at the top while the long tile list scrolls: chips, shown count, filters on. */}
      <div className="bag-filter-bar flex flex-col gap-2">
        <Chips counts={counts} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[12px] text-muted tabular">
          <span>
            {t.showing(formatNumber(shown.length), formatNumber(rows.length))}
            {active.length > 0 && ` · ${t.filterEcho(active.join(" · "))}`}
          </span>
          <button
            type="button"
            onClick={toTop}
            className="cursor-pointer rounded-[6px] text-[12px] text-(--accent-text) underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2"
          >
            {t.backToTop}
          </button>
        </div>
      </div>
      <Groups
        groups={groups}
        resetOn={[onlyChanged, query, chosen]}
        pins={pins}
        onOpen={onOpen}
        onPin={onPin}
      />
    </>
  )
}

/**
 * Keeps the followed items at the bottom of the window, over the lists as
 * they scroll, sliding as their count changes, as on the materials page.
 */
function PinnedFrame({ shown, children }: { shown: string; children: ReactNode }) {
  const frame = useListGlide<HTMLDivElement>(shown)
  return (
    <div ref={frame} className="sticky bottom-3 z-10 mt-auto">
      {children}
    </div>
  )
}

type PinnedProps = {
  keys: readonly string[]
  endAccount: Account
  startAccount: Account | null
  onOpen: (key: string) => void
  onPin: (key: string) => void
}

/** The followed items, whatever chip and search are set, each with its 30-day line. */
function Pinned({ keys, endAccount, startAccount, onOpen, onPin }: PinnedProps) {
  const mt = text.materials
  const history = useMaterialHistory(keys)
  const now = useNow()
  const trends = useMemo(() => {
    if (history.status !== "ready") return undefined
    return new Map(
      [...history.points].map(([key, points]) => [
        key,
        buildBuckets(points, "day", SPARK_DAYS, now),
      ]),
    )
  }, [history, now])
  const rows = useMemo(
    () => keys.map(key => materialRow(key, endAccount, startAccount)),
    [keys, endAccount, startAccount],
  )
  return (
    <section
      data-glide
      aria-label={mt.pinned}
      className="glass relative flex flex-col gap-2 rounded-[16px] border border-border bg-(--overlay-glass,var(--overlay)) p-3 shadow-(--pop-shadow)"
    >
      <div className="flex items-baseline gap-2">
        <h2 className="font-semibold text-[16px]">{mt.pinned}</h2>
        <span className="text-[12px] text-muted tabular">
          {mt.kinds(formatNumber(keys.length))}
        </span>
      </div>
      <ul className="-m-1 grid max-h-[290px] grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2 overflow-y-auto overscroll-contain p-1 transition-[max-height] duration-450 ease-(--mg-ease-resize) motion-reduce:transition-none [@media(max-height:899px)]:max-h-[144px]">
        {rows.map((row, index) => (
          <PinnedCard
            key={row.key}
            row={row}
            onOpen={onOpen}
            onPin={onPin}
            trend={trends?.get(row.key)}
            index={index}
            drag={undefined}
          />
        ))}
      </ul>
    </section>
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
      {MATERIAL_TABS.map(option => {
        const count = counts.get(option) ?? 0
        const active = chosen === option
        return (
          <FilterChip
            key={option}
            pressed={active}
            disabled={count === 0 && !active}
            onPress={() => useAccountStore.setState({ bagstatGroup: option })}
          >
            {text.materials.tabs[option]}
            <span
              className={cn(
                "font-normal text-[12px] tabular",
                active ? "text-(--accent-foreground)" : "text-muted",
              )}
            >
              {formatNumber(count)}
            </span>
          </FilterChip>
        )
      })}
    </fieldset>
  )
}

/** A block's rows as square tiles like the materials page's, or a note when the filters leave none. */
function Groups({
  groups,
  resetOn,
  pins,
  onOpen,
  onPin,
}: {
  groups: readonly BagStatBranchGroup[]
  resetOn: readonly unknown[]
  pins: ReadonlySet<string> | null
  onOpen: (key: string) => void
  onPin: (key: string) => void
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
        const title = group.title
        const partial = rows.length < group.rows.length
        return (
          <section
            key={group.key}
            aria-label={title ?? text.materials.tabs.currency}
            className="flex flex-col gap-2"
          >
            {title !== undefined && (
              <div className="flex items-baseline gap-2">
                <h2 className="font-semibold text-[16px]">{title}</h2>
                <span className="text-[12px] text-muted tabular">
                  {partial
                    ? t.loadedOf(formatNumber(rows.length), formatNumber(group.rows.length))
                    : t.kinds(formatNumber(group.rows.length))}
                </span>
              </div>
            )}
            <ul className="grid grid-cols-[repeat(auto-fill,96px)] gap-2">
              {rows.map(row => (
                <Card
                  key={row.key}
                  row={row}
                  pinned={pins?.has(row.key) ?? null}
                  onOpen={onOpen}
                  onPin={onPin}
                />
              ))}
            </ul>
          </section>
        )
      })}
      {more && (
        <div
          ref={sentinel}
          role="status"
          className="flex justify-center py-2 text-[12px] text-muted"
        >
          {t.loadingMore}
        </div>
      )}
    </>
  )
}

/** File and folder names shown in the success notice, without the local folder path. */
function writtenNames(written: {
  path: string
  bookPath: string | null
  imagesPath: string | null
}): string[] {
  const base = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
  return [
    base(written.path),
    ...(written.bookPath ? [base(written.bookPath)] : []),
    ...(written.imagesPath ? [base(written.imagesPath)] : []),
  ]
}
