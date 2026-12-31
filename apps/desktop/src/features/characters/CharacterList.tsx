// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Heart, LayoutGrid, List, type LucideIcon } from "lucide-react"
import { useMemo } from "react"
import { ElementIcon } from "@/components/ElementIcon"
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
import { ViewToggle } from "@/components/ViewToggle"
import type { Account } from "@/domain/account"
import { ELEMENTS, WEAPON_TYPE_ICONS, WEAPON_TYPES } from "@/domain/elements"
import type { Character } from "@/domain/good"
import { useEmptyBody } from "@/features/overview/emptyBody"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { type KeptBatches, useBatches, windowful } from "@/lib/useBatches"
import { useAccountStore, useCurrentAccount } from "@/stores/accountStore"
import {
  type CharacterFilters,
  type CharacterSort,
  type CharacterView,
  useCharacterListStore,
} from "@/stores/characterListStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { useGear } from "@/stores/useGear"
import { CharacterCard } from "./CharacterCard"
import { CharacterTable } from "./CharacterTable"
import { cardInfos } from "./cardInfo"
import { useFriendships } from "./friendship"
import { countWith, type ListInfos, visibleCharacters } from "./order"

const t = text.characters
const RARITIES = [5, 4] as const
/** A card at its narrowest and its height, each with the gap after it, in px. */
const CARD = [302, 142] as const
const SORTS: readonly CharacterSort[] = ["level", "rarity", "constellation", "mark"]
const VIEWS: readonly { value: CharacterView; label: string; icon: LucideIcon }[] = [
  { value: "cards", label: text.views.cards, icon: LayoutGrid },
  { value: "list", label: text.views.list, icon: List },
]

/**
 * The character list: header, filter bar, search, sort and view, then a card
 * or row per character. Blocks are direct children of the page's root so
 * they rise in one after another.
 */
export function CharacterList({ batches }: { batches: KeptBatches }) {
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const { snapshot, entry, account } = useCurrentAccount()
  return (
    <div className="flex flex-col gap-4 p-6">
      <PageHeader
        title={t.title}
        sub={
          account &&
          snapshot && (
            <SnapshotLine
              snapshot={snapshot}
              parts={[t.summary(formatNumber(account.characters.length))]}
            />
          )
        }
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
      {account &&
        (account.characters.length === 0 ? (
          <EmptyState>{t.empty}</EmptyState>
        ) : (
          <Characters account={account} batches={batches} />
        ))}
    </div>
  )
}

/**
 * The toolbar and the cards or rows, drawn in batches as the page scrolls, or a note when the
 * filters leave none.
 */
function Characters({ account, batches }: { account: Account; batches: KeptBatches }) {
  const token = useAccountStore(s => s.shownAccount)
  const chosen = useAccountStore(s => s.shownSelected)
  const filters = useCharacterListStore(s => s.filters)
  const sort = useCharacterListStore(s => s.sort)
  const view = useCharacterListStore(s => s.view)
  const gear = useGear()
  const infos = useMemo(() => cardInfos(account, gear), [account, gear])
  const friendships = useFriendships(account)
  const shown = useMemo(
    () => visibleCharacters(account.characters, filters, sort, infos),
    [account, infos, filters, sort],
  )
  const groups = useMemo(
    () => filterGroups(account.characters, filters, infos),
    [account, filters, infos],
  )
  const { visible, more, sentinel } = useBatches(shown, [token, chosen, filters, sort, view], {
    first: view === "cards" ? windowful(...CARD) : undefined,
    kept: batches,
  })
  const { setFilters, setSort, setView, reset } = useCharacterListStore.getState()
  return (
    <>
      <FilterBar
        groups={groups}
        shown={shown.length}
        total={account.characters.length}
        format={t.shown}
        searched={filters.query.trim() !== ""}
        onClear={reset}
      >
        <SearchBox
          value={filters.query}
          label={t.search}
          onChange={query => setFilters({ query })}
          className="w-[150px] min-[1200px]:w-[200px]"
        />
        <LabeledSelect
          label={t.sort}
          value={sort}
          options={SORTS.map(option => ({ value: option, label: t.sorts[option] }))}
          onChange={value => {
            const picked = SORTS.find(option => option === value)
            if (picked) setSort(picked)
          }}
        />
        <ViewToggle label={text.views.label} value={view} options={VIEWS} onChange={setView} />
      </FilterBar>
      {shown.length === 0 ? (
        <EmptyState action={<ClearFilters onPress={reset} />}>{t.none}</EmptyState>
      ) : view === "list" ? (
        <CharacterTable characters={visible} infos={infos} friendships={friendships} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-3">
          {visible.map(character => {
            const info = infos.get(character.key)
            return (
              info && (
                <CharacterCard
                  key={character.key}
                  character={character}
                  info={info}
                  friendship={friendships.get(character.key)}
                />
              )
            )
          })}
        </div>
      )}
      {more && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  )
}

/** What the characters can be filtered by, each choice with how many it leaves. */
function filterGroups(
  characters: readonly Character[],
  filters: CharacterFilters,
  infos: ListInfos,
): FilterGroup[] {
  const option = filterOptions(
    filters,
    change => countWith(characters, filters, infos, change),
    useCharacterListStore.getState().setFilters,
  )
  return [
    {
      label: t.groups.element,
      quick: "size-5",
      options: ELEMENTS.map(element => ({
        ...option("element", element, text.game.elements[element], null),
        icon: <ElementIcon element={element} className="size-full text-[10px]" />,
      })),
    },
    {
      label: t.weapon,
      options: WEAPON_TYPES.map(type => ({
        ...option("weapon", type, text.game.weaponTypes[type], null),
        icon: <GlyphIcon icon={WEAPON_TYPE_ICONS[type]} className="size-full" />,
      })),
    },
    {
      label: t.sorts.rarity,
      short: true,
      options: RARITIES.map(stars => option("rarity", stars, t.rarity(stars), null)),
    },
    {
      label: t.level,
      short: true,
      options: [
        option("level", "max", text.filters.maxLevel, null),
        option("level", "below", text.filters.belowMaxLevel, null),
      ],
    },
    {
      label: text.characterDetail.friendship,
      short: true,
      options: [
        {
          ...option("friendship", "max", t.friendshipMax.label, null),
          token: t.friendshipMax.token,
          icon: (
            <Heart
              fill="currentColor"
              className={cn("size-full p-0.5", filters.friendship !== "max" && "text-(--err)")}
            />
          ),
        },
        {
          ...option("friendship", "below", t.friendshipBelow.label, null),
          token: t.friendshipBelow.token,
          icon: <Heart className="size-full p-0.5" />,
        },
      ],
    },
    {
      label: t.groups.constellation,
      short: true,
      options: [
        option("constellation", "max", t.maxConstellation, null),
        option("constellation", "below", t.belowMaxConstellation, null),
      ],
    },
  ]
}
