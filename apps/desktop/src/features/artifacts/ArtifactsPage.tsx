// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ListChecks } from "lucide-react"
import { memo, useMemo } from "react"
import { ClearFilters, EmptyState } from "@/components/EmptyState"
import { FilterBar } from "@/components/FilterBar"
import { LabeledSelect } from "@/components/LabeledSelect"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { PieceMenu } from "@/components/PieceMenu"
import { SnapshotLine } from "@/components/SnapshotLine"
import { useEmptyBody } from "@/features/overview/emptyBody"
import { text } from "@/i18n"
import { formatNumber } from "@/lib/format"
import { WINDOWS } from "@/lib/platform"
import { useBatches } from "@/lib/useBatches"
import { useAccountStore, useCurrentAccount } from "@/stores/accountStore"
import { type ArtifactSort, useArtifactListStore } from "@/stores/artifactListStore"
import { useIngameStore } from "@/stores/ingameStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { useGear } from "@/stores/useGear"
import { ArtifactCard } from "./ArtifactCard"
import { filterGroups } from "./filterGroups"
import { type ArtifactRow, artifactRows, filtersFor, visibleArtifacts } from "./order"
import { Pickable, PickBar } from "./PickBar"

const t = text.artifacts
/** Cards shown again (the same row after a new snapshot or filter) are not drawn again. */
const Card = memo(MenuCard)
const SORTS: readonly ArtifactSort[] = ["level", "substats", "acquired"]

/**
 * The artifacts: header, filter bar and sort, then the cards. Blocks are direct
 * children of the page's root so they rise in one after another.
 */
export function ArtifactsPage() {
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const { snapshot, entry, account } = useCurrentAccount()
  const { weights } = useGear()
  const rows = useMemo(() => account && artifactRows(account, { weights }), [account, weights])
  return (
    <div className="flex flex-col gap-4 p-6">
      <PageHeader
        title={t.title}
        sub={rows && snapshot && <SnapshotLine snapshot={snapshot} parts={[subtitle(rows)]} />}
      />
      {loadError && !snapshots && (
        <Notice tone="err" title={text.overview.loadFailed} detail={loadError} />
      )}
      {snapshots?.length === 0 && <Notice title={text.overview.emptyTitle} detail={emptyBody} />}
      {snapshot && (!snapshot.hasRaw || entry?.status === "summaryOnly") && (
        <Notice title={text.snapshot.summaryOnly} />
      )}
      {entry?.status === "failed" && (
        <Notice tone="err" title={text.snapshot.loadFailed} detail={entry.message} />
      )}
      {rows &&
        (rows.length === 0 ? (
          <EmptyState>{t.empty}</EmptyState>
        ) : (
          <Artifacts rows={rows} uid={snapshot?.uid ?? null} />
        ))}
    </div>
  )
}

function subtitle(rows: readonly ArtifactRow[]) {
  const equipped = rows.filter(row => row.artifact.location !== "").length
  return t.summary(formatNumber(equipped), formatNumber(rows.length))
}

/** The toolbar and the cards, drawn in batches as the page scrolls. */
function Artifacts({ rows, uid }: { rows: readonly ArtifactRow[]; uid: number | null }) {
  const picking = useIngameStore(s => s.picking)
  const token = useAccountStore(s => s.shownAccount)
  const chosen = useAccountStore(s => s.shownSelected)
  const stored = useArtifactListStore(s => s.filters)
  const sort = useArtifactListStore(s => s.sort)
  const filters = useMemo(() => filtersFor(rows, stored), [rows, stored])
  const shown = useMemo(() => visibleArtifacts(rows, filters, sort), [rows, filters, sort])
  const groups = useMemo(() => filterGroups(rows, filters), [rows, filters])
  const { visible, more, sentinel } = useBatches(shown, [token, chosen, stored, sort])
  const { setSort, reset } = useArtifactListStore.getState()
  const { equip, slot, set, main, subs } = filters
  const onlyFree =
    equip === "free" && slot === null && set === null && main === null && subs.length === 0
  return (
    <>
      <FilterBar
        groups={groups}
        long
        hint={t.subsHint}
        shown={shown.length}
        total={rows.length}
        format={t.shown}
        searched={false}
        onClear={reset}
      >
        <LabeledSelect
          label={t.sort}
          value={sort}
          options={SORTS.map(option => ({ value: option, label: t.sorts[option] }))}
          onChange={value => {
            const picked = SORTS.find(option => option === value)
            if (picked) setSort(picked)
          }}
        />
        {WINDOWS && !picking && (
          <Button variant="outline" onPress={() => useIngameStore.getState().setPicking(true)}>
            <ListChecks aria-hidden className="size-4" />
            {text.ingame.picker.pick}
          </Button>
        )}
      </FilterBar>
      {picking && <PickBar rows={rows} shown={shown} uid={uid} />}
      {shown.length > 0 ? (
        <section
          aria-label={t.list}
          className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3"
        >
          {visible.map(row =>
            picking ? <Pickable key={row.id} row={row} /> : <Card key={row.id} row={row} />,
          )}
        </section>
      ) : onlyFree ? (
        <EmptyState>{t.allEquipped}</EmptyState>
      ) : (
        <EmptyState action={<ClearFilters onPress={reset} />}>{t.none}</EmptyState>
      )}
      {more && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  )
}

function MenuCard({ row }: { row: ArtifactRow }) {
  return (
    <PieceMenu artifact={row.artifact} className="grid">
      <ArtifactCard row={row} />
    </PieceMenu>
  )
}
