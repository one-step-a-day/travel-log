// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { LayoutGrid, List, type LucideIcon } from "lucide-react"
import { useMemo } from "react"
import { ClearFilters, EmptyState } from "@/components/EmptyState"
import { FilterBar } from "@/components/FilterBar"
import type { FilterGroup } from "@/components/FilterGroups"
import { filterOptions } from "@/components/filterOption"
import { GlyphIcon } from "@/components/GlyphIcon"
import { LabeledSelect } from "@/components/LabeledSelect"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { SearchBox } from "@/components/SearchBox"
import { SnapshotLine } from "@/components/SnapshotLine"
import { SortDirection } from "@/components/SortDirection"
import { ViewToggle } from "@/components/ViewToggle"
import { WEAPON_TYPE_ICONS, WEAPON_TYPES } from "@/domain/elements"
import { useEmptyBody } from "@/features/overview/emptyBody"
import { text } from "@/i18n"
import { formatNumber } from "@/lib/format"
import { useBatches, windowful } from "@/lib/useBatches"
import { useAccountStore, useCurrentAccount } from "@/stores/accountStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { useWeaponListStore, type WeaponFilters, type WeaponView } from "@/stores/weaponListStore"
import { countWith, visibleWeapons, WEAPON_SORTS, type WeaponRow, weaponRows } from "./order"
import { WeaponCards } from "./WeaponCards"
import { WeaponTable } from "./WeaponTable"

const t = text.weapons
/** A card at its narrowest and its height, each with the gap after it, in px. */
const CARD = [262, 90] as const

const VIEWS: readonly { value: WeaponView; label: string; icon: LucideIcon }[] = [
  { value: "cards", label: text.views.cards, icon: LayoutGrid },
  { value: "table", label: text.views.list, icon: List },
]

/**
 * The weapons: header, filter bar, search, sort and view, then the table or the cards. Blocks
 * are direct children of the page's root so they rise in one after another.
 */
export function WeaponsPage() {
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const { snapshot, entry, account } = useCurrentAccount()
  const rows = useMemo(() => account && weaponRows(account.weapons), [account])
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
      {rows && (rows.length === 0 ? <EmptyState>{t.empty}</EmptyState> : <Weapons rows={rows} />)}
    </div>
  )
}

function subtitle(rows: readonly WeaponRow[]) {
  const equipped = rows.filter(row => row.weapon.location !== "").length
  return t.summary(formatNumber(equipped), formatNumber(rows.length))
}

/** The toolbar and the table or the cards, drawn in batches as the page scrolls. */
function Weapons({ rows }: { rows: readonly WeaponRow[] }) {
  const token = useAccountStore(s => s.shownAccount)
  const chosen = useAccountStore(s => s.shownSelected)
  const stored = useWeaponListStore(s => s.filters)
  const sort = useWeaponListStore(s => s.sort)
  const desc = useWeaponListStore(s => s.desc)
  const view = useWeaponListStore(s => s.view)
  const rarities = useMemo(
    () => [...new Set(rows.flatMap(row => row.rarity ?? []))].sort((a, b) => b - a),
    [rows],
  )
  const filters = useMemo(() => {
    // A rarity picked in another snapshot may be missing here.
    const missing = stored.rarity !== null && !rarities.includes(stored.rarity)
    return missing ? { ...stored, rarity: null } : stored
  }, [stored, rarities])
  const shown = useMemo(
    () => visibleWeapons(rows, filters, sort, desc),
    [rows, filters, sort, desc],
  )
  const groups = useMemo(() => filterGroups(rows, rarities, filters), [rows, rarities, filters])
  const { visible, more, sentinel } = useBatches(shown, [token, chosen, stored, sort, desc, view], {
    first: view === "cards" ? windowful(...CARD) : undefined,
  })
  const { setFilters, setSort, setDesc, setView, reset } = useWeaponListStore.getState()
  const { equip, query, ...others } = filters
  const searched = query.trim() !== ""
  const onlyFree = equip === "free" && !searched && Object.values(others).every(it => it === null)
  return (
    <>
      <FilterBar
        groups={groups}
        shown={shown.length}
        total={rows.length}
        format={t.shown}
        searched={searched}
        onClear={reset}
      >
        <SearchBox
          value={query}
          label={t.search}
          onChange={query => setFilters({ query })}
          className="w-[140px] min-[1200px]:w-[200px]"
        />
        <LabeledSelect
          label={t.sort}
          value={sort}
          options={WEAPON_SORTS.map(option => ({ value: option, label: t.sorts[option] }))}
          onChange={value => {
            const picked = WEAPON_SORTS.find(option => option === value)
            if (picked) setSort(picked)
          }}
        />
        <SortDirection desc={desc} onChange={setDesc} />
        <ViewToggle label={text.views.label} value={view} options={VIEWS} onChange={setView} />
      </FilterBar>
      {shown.length > 0 ? (
        view === "cards" ? (
          <WeaponCards rows={visible} />
        ) : (
          <WeaponTable rows={visible} />
        )
      ) : onlyFree ? (
        <EmptyState>{t.allEquipped}</EmptyState>
      ) : (
        <EmptyState action={<ClearFilters onPress={reset} />}>{t.none}</EmptyState>
      )}
      {more && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  )
}

/** What the weapons can be filtered by, each choice with how many it leaves. */
function filterGroups(
  rows: readonly WeaponRow[],
  rarities: readonly number[],
  filters: WeaponFilters,
): FilterGroup[] {
  const option = filterOptions(
    filters,
    change => countWith(rows, filters, change),
    useWeaponListStore.getState().setFilters,
  )
  return [
    {
      label: t.columns.type,
      quick: "size-5",
      options: WEAPON_TYPES.map(type => ({
        ...option("type", type, text.game.weaponTypes[type], null),
        icon: <GlyphIcon icon={WEAPON_TYPE_ICONS[type]} className="size-full" />,
      })),
    },
    {
      label: t.columns.rarity,
      short: true,
      options: rarities.map(stars => option("rarity", stars, text.game.rarity(stars), null)),
    },
    {
      label: text.equip.label,
      short: true,
      options: [
        option("equip", "equipped", text.equip.equipped, "all"),
        option("equip", "free", text.equip.free, "all"),
      ],
    },
    {
      label: t.columns.level,
      short: true,
      options: [
        option("level", "max", text.filters.maxLevel, null),
        option("level", "below", text.filters.belowMaxLevel, null),
      ],
    },
    {
      label: t.columns.refinement,
      short: true,
      options: [
        option("refinement", "max", t.maxRefinement, null),
        option("refinement", "below", t.belowMaxRefinement, null),
      ],
    },
  ]
}
