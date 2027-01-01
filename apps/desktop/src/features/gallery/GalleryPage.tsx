// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button, toast } from "@heroui/react"
import { Check, Download, FolderOpen, ListChecks } from "lucide-react"
import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { ClearFilters, EmptyState } from "@/components/EmptyState"
import { LabeledSelect } from "@/components/LabeledSelect"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { CARD_CLICK } from "@/components/Panel"
import { SearchBox } from "@/components/SearchBox"
import { categoryCounts, filterGallery, subOptions } from "@/domain/gallery"
import { text } from "@/i18n"
import { toBackendError } from "@/lib/backend"
import {
  type GalleryIndex,
  type GalleryItem,
  type GalleryState,
  galleryConnect,
  gallerySaveOriginals,
  galleryThumbUrl,
} from "@/lib/backend/gallery"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { useBatches } from "@/lib/useBatches"
import { useGalleryStore } from "@/stores/galleryStore"
import { GalleryDetail } from "./GalleryDetail"

const t = text.gallery
/** The subcategory select's value that stands for all of them. */
const ALL_SUBS = "all"

/** The icon library: categories on the left, the searchable grid on the right. */
export function GalleryPage() {
  const status = useGalleryStore(s => s.status)
  const index = useGalleryStore(s => s.index)
  const error = useGalleryStore(s => s.error)
  const library = useGalleryStore(s => s.library)
  useEffect(() => {
    useGalleryStore.getState().load()
  }, [])
  const connect = useCallback(() => {
    void galleryConnect()
      .then(next => {
        if (next) useGalleryStore.getState().setLibrary(next)
      })
      .catch((failure: unknown) => {
        const failed = toBackendError(failure)
        toast(t.connectFailed, {
          description: failed.kind === "notLibrary" ? t.notLibrary : failed.message,
          variant: "danger",
          timeout: 0,
        })
      })
  }, [])
  const connected = library?.connected === true
  const sub = index
    ? [
        t.items(formatNumber(index.items.length)),
        t.categories(formatNumber(index.categories.length)),
        connected ? t.libraryConnected : t.libraryMissing,
      ].join(" · ")
    : undefined
  return (
    <div className="flex min-h-full flex-col gap-4 px-6 pt-6 pb-6">
      <PageHeader
        title={t.title}
        sub={sub}
        slot={
          index && !connected ? (
            <Button variant="primary" size="sm" onPress={connect}>
              <FolderOpen aria-hidden size={15} />
              {t.connect}
            </Button>
          ) : undefined
        }
      />
      {status === "failed" && (
        <Notice
          tone="err"
          title={t.loadFailed}
          detail={error ?? undefined}
          actions={
            <Button size="sm" variant="tertiary" onPress={() => useGalleryStore.getState().retry()}>
              {t.retry}
            </Button>
          }
        />
      )}
      {index && <Browser index={index} library={library} onConnect={connect} />}
    </div>
  )
}

type BrowserProps = {
  index: GalleryIndex
  library: GalleryState | null
  onConnect: () => void
}

function Browser({ index, library, onConnect }: BrowserProps) {
  const category = useGalleryStore(s => s.category)
  const sub = useGalleryStore(s => s.sub)
  const query = useGalleryStore(s => s.query)
  const { pickCategory, pickSub, setQuery, resetFilters } = useGalleryStore.getState()
  const [openedId, setOpenedId] = useState<number | null>(null)
  const onOpen = useCallback((id: number) => setOpenedId(id), [])
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const connected = library?.connected === true
  const filtered = useMemo(
    () => filterGallery(index.items, { category, sub, query }),
    [index, category, sub, query],
  )
  const counts = useMemo(() => categoryCounts(index.items, index.categories.length), [index])
  const subs = useMemo(
    () => (category === null ? [] : subOptions(index.items, category)),
    [index, category],
  )
  const { visible, more, sentinel } = useBatches(filtered, [category, sub, query])
  const categoryTotal = category === null ? index.items.length : (counts[category] ?? 0)
  const filteredOn = category !== null || sub !== null || query.trim() !== ""
  const opened = openedId === null ? undefined : index.items[openedId]
  const subValue = sub ?? ALL_SUBS
  const allFilteredSelected = filtered.length > 0 && filtered.every(item => selected.has(item.id))
  const toggleSelected = useCallback((id: number) => {
    setSelected(before => {
      const next = new Set(before)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])
  const toggleSelectMode = () => {
    if (exporting) return
    if (selectMode) setSelected(new Set())
    setSelectMode(!selectMode)
  }
  const toggleFiltered = () => {
    setSelected(before => {
      const next = new Set(before)
      if (allFilteredSelected) {
        for (const item of filtered) next.delete(item.id)
      } else {
        for (const item of filtered) next.add(item.id)
      }
      return next
    })
  }
  const downloadSelected = async () => {
    if (selected.size === 0 || exporting) return
    setExporting(true)
    setProgress(null)
    try {
      const result = await gallerySaveOriginals([...selected], step => setProgress(step))
      if (result === null) return
      const problems = result.missing + result.failed
      if (problems === 0) {
        toast(t.exported(formatNumber(result.saved)), {
          description: result.dir,
          variant: "success",
        })
      } else if (result.saved > 0) {
        toast(t.exportedPartial(formatNumber(result.saved), formatNumber(problems)), {
          description: result.dir,
          variant: "warning",
          timeout: 0,
        })
      } else {
        toast(t.exportFailed, {
          description: t.exportedPartial(formatNumber(0), formatNumber(problems)),
          variant: "danger",
          timeout: 0,
        })
      }
      if (result.saved > 0) {
        setSelected(new Set())
        setSelectMode(false)
      }
    } catch (failure: unknown) {
      const failed = toBackendError(failure)
      const description =
        failed.kind === "insideLibrary"
          ? t.insideLibrary
          : failed.kind === "notConnected"
            ? t.notConnected
            : failed.message
      toast(t.exportFailed, { description, variant: "danger", timeout: 0 })
    } finally {
      setExporting(false)
      setProgress(null)
    }
  }
  const subChoices = [
    { value: ALL_SUBS, label: t.allSubs, hint: formatNumber(categoryTotal) },
    ...subs.map(option => ({
      value: option.name,
      label: option.name,
      hint: formatNumber(option.count),
    })),
  ]
  return (
    <>
      <div className="flex flex-wrap items-start gap-4">
        <aside
          aria-label={t.categoriesLabel}
          className="glass flex max-h-[min(720px,calc(100vh-150px))] w-[192px] flex-none flex-col gap-1 overflow-y-auto rounded-[16px] border border-border bg-surface p-2 xl:sticky xl:top-4"
        >
          <CategoryRow
            active={category === null}
            label={t.all}
            count={index.items.length}
            onPress={() => pickCategory(null)}
          />
          {index.categories.map((name, position) => (
            <CategoryRow
              key={name}
              active={category === position}
              label={name}
              count={counts[position] ?? 0}
              onPress={() => pickCategory(position)}
            />
          ))}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox
              value={query}
              label={t.search}
              onChange={setQuery}
              className="w-[260px] max-w-full"
            />
            {subs.length > 1 && (
              <LabeledSelect
                label={t.subLabel}
                value={subValue}
                options={subChoices}
                onChange={value => pickSub(value === ALL_SUBS ? null : value)}
                className="w-[230px]"
                fitList
              />
            )}
            {filteredOn && <ClearFilters onPress={resetFilters} />}
            <Button
              size="sm"
              variant={selectMode ? "secondary" : "tertiary"}
              isDisabled={exporting}
              onPress={toggleSelectMode}
              className="ml-auto"
            >
              <ListChecks aria-hidden size={15} />
              {selectMode ? t.doneSelecting : t.batchSelect}
            </Button>
            <span className="text-[12px] text-muted tabular">
              {t.count(formatNumber(filtered.length))}
            </span>
          </div>
          {selectMode && (
            <div className="glass flex flex-wrap items-center gap-2 rounded-[12px] border border-border bg-surface px-3 py-2 text-[13px]">
              <span className="font-semibold tabular">
                {t.selected(formatNumber(selected.size))}
              </span>
              {exporting && progress && (
                <span className="text-[12px] text-muted tabular">
                  {t.exporting(formatNumber(progress.done), formatNumber(progress.total))}
                </span>
              )}
              <Button
                size="sm"
                variant="ghost"
                isDisabled={exporting || filtered.length === 0}
                onPress={toggleFiltered}
              >
                {allFilteredSelected
                  ? t.unselectFiltered(formatNumber(filtered.length))
                  : t.selectFiltered(formatNumber(filtered.length))}
              </Button>
              {selected.size > 0 && !exporting && (
                <Button size="sm" variant="ghost" onPress={() => setSelected(new Set())}>
                  {t.clearSelection}
                </Button>
              )}
              <Button
                size="sm"
                variant="primary"
                className="ml-auto"
                isDisabled={selected.size === 0 || exporting || !connected}
                onPress={() => void downloadSelected()}
              >
                <Download aria-hidden size={15} />
                {t.downloadSelected(formatNumber(selected.size))}
              </Button>
            </div>
          )}
          {filtered.length === 0 ? (
            <EmptyState action={<ClearFilters onPress={resetFilters} />}>{t.empty}</EmptyState>
          ) : (
            <>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
                {visible.map(item => (
                  <Tile
                    key={item.id}
                    item={item}
                    rev={index.rev}
                    selecting={selectMode}
                    selected={selected.has(item.id)}
                    onOpen={onOpen}
                    onToggle={toggleSelected}
                  />
                ))}
              </ul>
              {more && <div ref={sentinel} aria-hidden className="h-px" />}
            </>
          )}
        </div>
      </div>
      <GalleryDetail
        item={opened}
        index={index}
        library={library}
        onClose={() => setOpenedId(null)}
        onConnect={onConnect}
      />
    </>
  )
}

type CategoryRowProps = {
  active: boolean
  label: string
  count: number
  onPress: () => void
}

function CategoryRow({ active, label, count, onPress }: CategoryRowProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPress}
      className={cn(
        "flex h-8 flex-none cursor-pointer items-center gap-2 rounded-[8px] px-2.5 text-left text-[13px] transition-colors duration-150 motion-reduce:transition-none",
        active ? "bg-(--accent-soft) font-semibold" : "hover:bg-default/60",
      )}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="flex-none text-[11px] text-foreground/80 tabular">
        {formatNumber(count)}
      </span>
    </button>
  )
}

type TileProps = {
  item: GalleryItem
  rev: string
  selecting: boolean
  selected: boolean
  onOpen: (id: number) => void
  onToggle: (id: number) => void
}

const Tile = memo(function Tile({ item, rev, selecting, selected, onOpen, onToggle }: TileProps) {
  return (
    <li data-glide className="group [contain-intrinsic-size:auto_132px] [content-visibility:auto]">
      <button
        type="button"
        aria-haspopup={selecting ? undefined : "dialog"}
        aria-pressed={selecting ? selected : undefined}
        onClick={() => (selecting ? onToggle(item.id) : onOpen(item.id))}
        className={cn(
          "relative flex w-full flex-col items-center gap-1 rounded-[12px] border p-1.5",
          CARD_CLICK,
          selected
            ? "border-accent bg-(--accent-soft)/60 hover:border-accent hover:bg-(--accent-soft)/70"
            : "border-transparent",
          "focus-visible:-outline-offset-2",
        )}
      >
        <span className="flex aspect-square w-full items-center justify-center rounded-[8px] border border-(--separator) bg-(--surface-secondary) p-1.5">
          <img
            src={galleryThumbUrl(rev, item.id)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="gallery-pic max-h-full max-w-full object-contain"
          />
        </span>
        <span className="line-clamp-2 h-8 w-full text-center text-[11px] text-muted leading-4 group-hover:text-foreground">
          {item.name}
        </span>
        {selecting && (
          <span
            aria-hidden
            className={cn(
              "absolute top-2 left-2 grid size-5 place-items-center rounded-[6px] border shadow-sm",
              selected
                ? "border-accent bg-accent text-(--on-accent)"
                : "border-(--field-border) bg-(--field-background)",
            )}
          >
            {selected && <Check size={13} strokeWidth={3} />}
          </span>
        )}
      </button>
    </li>
  )
})
