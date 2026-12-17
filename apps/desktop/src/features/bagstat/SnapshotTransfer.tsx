// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the travel log page: moving the saved snapshot time points
// to another device (a bundle file on the desktop) and back.

import { AlertDialog, Button } from "@heroui/react"
import { useMemo, useRef, useState } from "react"
import { TickBox } from "@/components/CheckboxField"
import { LabeledSelect } from "@/components/LabeledSelect"
import { NoteTip } from "@/components/NoteTip"
import { text } from "@/i18n"
import {
  type BundlePoint,
  type BundleScan,
  exportSnapshotBundle,
  importSnapshotBundle,
  type Snapshot,
  scanSnapshotBundles,
  toBackendError,
} from "@/lib/backend"
import { cn } from "@/lib/cn"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { bundleTag, defaultExportIds, defaultImportIndices, importable } from "./snapshotBundle"
import { dayGroups, spanOptions } from "./spanRows"

const t = text.bagstat

/** What the page reports after an export or an import, in its notice bar. */
export type TransferNotice = {
  tone: "ok" | "warn" | "err"
  detail: string
  /** The file written, for a "show in folder" button. */
  path?: string
}

type Props = {
  /** The account's snapshots that still carry their export: the time points to export. */
  readable: readonly Snapshot[]
  /** The span the page compares; both ends start ticked for export. */
  startId: number | undefined
  endId: number | undefined
  onNotice: (notice: TransferNotice | null) => void
}

/** The export and import buttons of the page header, with their pick dialogs. */
export function SnapshotTransfer({ readable, startId, endId, onNotice }: Props) {
  const [exportOpen, setExportOpen] = useState(false)
  const [found, setFound] = useState<BundleScan | null>(null)
  const [scanning, setScanning] = useState(false)
  const scanningRef = useRef(false)

  const openExport = () => {
    onNotice(null)
    setExportOpen(true)
  }

  // Import first asks what this device holds: a device with no exported
  // bundle is told so instead of opening an empty picker.
  const startImport = async () => {
    if (scanningRef.current) return
    scanningRef.current = true
    setScanning(true)
    try {
      const scan = await scanSnapshotBundles(t.snapshotPrefix)
      if (scan.bundles.length === 0) {
        onNotice({ tone: "warn", detail: t.noImport })
        return
      }
      onNotice(null)
      setFound(scan)
    } catch (error) {
      onNotice({ tone: "err", detail: `${t.scanFailed} · ${toBackendError(error).message}` })
    } finally {
      scanningRef.current = false
      setScanning(false)
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" isDisabled={readable.length === 0} onPress={openExport}>
        {t.exportSnapshots}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        isDisabled={scanning}
        onPress={() => void startImport()}
      >
        {scanning ? t.scanning : t.importSnapshots}
      </Button>
      <NoteTip note={t.importNote} />
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        readable={readable}
        startId={startId}
        endId={endId}
        onNotice={onNotice}
      />
      <ImportDialog found={found} onClose={() => setFound(null)} onNotice={onNotice} />
    </>
  )
}

type ExportProps = {
  open: boolean
  onClose: () => void
  readable: readonly Snapshot[]
  startId: number | undefined
  endId: number | undefined
  onNotice: (notice: TransferNotice | null) => void
}

/** Picks which time points of the account go into one bundle file on the desktop. */
function ExportDialog({ open, onClose, readable, startId, endId, onNotice }: ExportProps) {
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  const busyRef = useRef(false)
  const rows = useMemo(() => spanOptions(readable), [readable])
  const groups = useMemo(() => dayGroups(rows), [rows])
  if (open !== wasOpen) {
    setWasOpen(open)
    busyRef.current = false
    setBusy(false)
    if (open) setTicked(new Set(defaultExportIds(readable, startId, endId)))
  }
  const chosen = readable.filter(snapshot => ticked.has(snapshot.id))
  const toggle = (value: number, checked: boolean) => {
    setTicked(prev => {
      const next = new Set(prev)
      if (checked) next.add(value)
      else next.delete(value)
      return next
    })
  }
  const exportNow = async () => {
    if (busyRef.current || chosen.length === 0) return
    busyRef.current = true
    setBusy(true)
    try {
      const name = t.snapshotFile(bundleTag(chosen))
      const written = await exportSnapshotBundle(
        chosen.map(snapshot => snapshot.id),
        name,
      )
      onClose()
      onNotice({
        tone: "ok",
        detail: t.exportDone(written.count, written.path.split(/[\\/]/).at(-1) ?? written.path),
        path: written.path,
      })
    } catch (error) {
      const { kind, message } = toBackendError(error)
      onClose()
      onNotice({
        tone: "err",
        detail: `${t.exportFailed} · ${kind === "notKept" ? t.exportNotKept : message}`,
      })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  return (
    <AlertDialog
      isOpen={open}
      onOpenChange={next => {
        if (!next && !busy) onClose()
      }}
    >
      <AlertDialog.Backdrop isDismissable isKeyboardDismissDisabled={busy}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="w-[460px] max-w-full" aria-busy={busy || undefined}>
            <AlertDialog.Header>
              <AlertDialog.Heading>{t.exportTitle}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto text-[13px]">
              <p className="text-muted">{t.exportHint(readable.length)}</p>
              <PickBar
                picked={t.pickedCount(chosen.length)}
                onAll={() => setTicked(new Set(readable.map(snapshot => snapshot.id)))}
                onNone={() => setTicked(new Set())}
              />
              <PickList groups={groups} ticked={ticked} onToggle={toggle} />
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="tertiary" isDisabled={busy} onPress={onClose}>
                {text.confirmDelete.cancel}
              </Button>
              <Button
                variant="primary"
                isDisabled={busy || chosen.length === 0}
                onPress={() => void exportNow()}
              >
                {busy ? t.exporting : t.exportConfirm(chosen.length)}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

type ImportProps = {
  /** The bundles the device held when import was pressed; null closes the dialog. */
  found: BundleScan | null
  onClose: () => void
  onNotice: (notice: TransferNotice | null) => void
}

/** Picks which time points of the bundles found on this device come into it. */
function ImportDialog({ found, onClose, onNotice }: ImportProps) {
  const [shown, setShown] = useState<BundleScan | null>(found)
  const [bundleIndex, setBundleIndex] = useState(0)
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  // The last bundles stay rendered while the dialog fades out.
  if (found !== null && found !== shown) {
    setShown(found)
    setBundleIndex(0)
    setTicked(new Set(defaultImportIndices(found.bundles[0]?.snapshots ?? [])))
    busyRef.current = false
    setBusy(false)
  }
  const bundles = shown?.bundles ?? []
  const keepDays = shown?.keepDays ?? null
  const bundle = bundles[bundleIndex]
  const rows = useMemo(() => {
    if (!bundle) return []
    const options = spanOptions(
      bundle.snapshots.map(point => ({ id: point.index, takenAt: point.takenAt })),
    )
    const existing = new Map(bundle.snapshots.map(point => [point.index, point.existing]))
    return options.map(option => ({
      ...option,
      existing: existing.get(Number(option.value)) ?? false,
    }))
  }, [bundle])
  const groups = useMemo(() => dayGroups(rows), [rows])
  const held = useMemo(
    () =>
      new Set((bundle?.snapshots ?? []).filter(point => point.existing).map(point => point.index)),
    [bundle],
  )
  // Past the keep-days limit and not here yet: importing them would delete
  // them the moment they land, so the dialog warns and leaves them unticked.
  const expired = useMemo(
    () =>
      new Set(
        (bundle?.snapshots ?? [])
          .filter(point => !point.existing && point.expiring)
          .map(point => point.index),
      ),
    [bundle],
  )
  const pickable = bundle ? defaultImportIndices(bundle.snapshots) : []
  const selectBundle = (value: string) => {
    const index = Number(value)
    setBundleIndex(index)
    setTicked(new Set(defaultImportIndices(bundles[index]?.snapshots ?? [])))
  }
  const toggle = (value: number, checked: boolean) => {
    setTicked(prev => {
      const next = new Set(prev)
      if (checked) next.add(value)
      else next.delete(value)
      return next
    })
  }
  const importNow = async () => {
    if (!bundle || busyRef.current || ticked.size === 0) return
    busyRef.current = true
    setBusy(true)
    try {
      const done = await importSnapshotBundle(
        bundle.path,
        [...ticked].sort((a, b) => a - b),
      )
      await useSnapshotStore.getState().load()
      onClose()
      onNotice({ tone: "ok", detail: t.importDone(done.added, done.skipped) })
    } catch (error) {
      onClose()
      onNotice({ tone: "err", detail: `${t.importFailed} · ${toBackendError(error).message}` })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  return (
    <AlertDialog
      isOpen={found !== null}
      onOpenChange={next => {
        if (!next && !busy) onClose()
      }}
    >
      <AlertDialog.Backdrop isDismissable isKeyboardDismissDisabled={busy}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="w-[460px] max-w-full" aria-busy={busy || undefined}>
            <AlertDialog.Header>
              <AlertDialog.Heading>{t.importTitle}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto text-[13px]">
              {bundles.length > 1 && (
                <LabeledSelect
                  label={t.foundBundles}
                  value={String(bundleIndex)}
                  options={bundles.map((item, index) => ({
                    value: String(index),
                    label: item.name,
                    hint: `${item.folder} · ${t.bundleSummary(item.snapshots.length, importableCount(item.snapshots))}`,
                  }))}
                  onChange={selectBundle}
                />
              )}
              {bundle && (
                <>
                  <p className="text-muted">
                    {`${bundle.name} · ${bundle.folder} · `}
                    {t.bundleSummary(bundle.snapshots.length, importableCount(bundle.snapshots))}
                  </p>
                  {keepDays !== null && expired.size > 0 && (
                    <p className="rounded-[8px] border border-(--warn)/45 bg-[color-mix(in_oklab,var(--warn)_9%,var(--surface))] px-2.5 py-2 text-[12px] leading-relaxed">
                      {t.expiringWarning(keepDays, expired.size)}
                    </p>
                  )}
                  <PickBar
                    picked={t.pickedCount(ticked.size)}
                    onAll={() => setTicked(new Set(pickable))}
                    onNone={() => setTicked(new Set())}
                  />
                  <PickList
                    groups={groups}
                    ticked={ticked}
                    held={held}
                    expired={expired}
                    onToggle={toggle}
                  />
                </>
              )}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="tertiary" isDisabled={busy} onPress={onClose}>
                {text.confirmDelete.cancel}
              </Button>
              <Button
                variant="primary"
                isDisabled={busy || ticked.size === 0}
                onPress={() => void importNow()}
              >
                {busy ? t.importing : t.importConfirm(ticked.size)}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

/** Time points of a found bundle this device can take in. */
function importableCount(snapshots: readonly BundlePoint[]): number {
  return snapshots.filter(importable).length
}

type PickBarProps = { picked: string; onAll: () => void; onNone: () => void }

/** How many are ticked, with the pick-all and pick-none buttons beside it. */
function PickBar({ picked, onAll, onNone }: PickBarProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] text-muted tabular">{picked}</span>
      <span className="flex gap-2">
        <Button size="sm" variant="secondary" onPress={onAll}>
          {t.selectAll}
        </Button>
        <Button size="sm" variant="tertiary" onPress={onNone}>
          {t.selectNone}
        </Button>
      </span>
    </div>
  )
}

type PickGroup = {
  heading: string
  rows: readonly { value: string; label: string; badge?: string }[]
}

type PickListProps = {
  groups: readonly PickGroup[]
  /** Ticked values; those this device already holds stay out of it. */
  ticked: ReadonlySet<number>
  /** Values this device already holds: shown, unticked and not pickable. */
  held?: ReadonlySet<number>
  /** Values past the keep-days limit: shown, unticked and not pickable. */
  expired?: ReadonlySet<number>
  onToggle: (value: number, checked: boolean) => void
}

/** The time points as rows under their day headings, each a checkbox. */
function PickList({ groups, ticked, held, expired, onToggle }: PickListProps) {
  return (
    <div className="flex flex-col gap-2">
      {groups.map(group => (
        <div key={group.heading} className="flex flex-col">
          <div className="px-2 pb-1 text-[12px] font-semibold text-muted">{group.heading}</div>
          {group.rows.map(row => {
            const value = Number(row.value)
            const already = held?.has(value) ?? false
            const past = !already && (expired?.has(value) ?? false)
            const blocked = already || past
            const checked = !blocked && ticked.has(value)
            return (
              <label
                key={row.value}
                className={cn(
                  "group flex h-8 items-center gap-2.5 rounded-[8px] px-2",
                  blocked
                    ? "cursor-default opacity-55"
                    : "cursor-pointer hover:bg-(--field-background)",
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  disabled={blocked}
                  onChange={event => onToggle(value, event.currentTarget.checked)}
                />
                <TickBox checked={checked} />
                <span className="tabular">{row.label}</span>
                {row.badge !== undefined && (
                  <span className="flex-none rounded-full bg-(--accent-soft) px-1.5 py-px text-[11px] leading-snug font-medium whitespace-nowrap text-(--accent-text)">
                    {row.badge}
                  </span>
                )}
                {(already || past) && (
                  <span className="ml-auto text-[11px] text-muted">
                    {already ? t.alreadySaved : t.expiringTag}
                  </span>
                )}
              </label>
            )
          })}
        </div>
      ))}
    </div>
  )
}
