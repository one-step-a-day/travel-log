// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { FilterGroup } from "@/components/FilterGroups"
import { filterOptions } from "@/components/filterOption"
import { GameIcon } from "@/components/GameIcon"
import { LabeledSelect } from "@/components/LabeledSelect"
import { iconTone } from "@/components/RarityChip"
import { SLOTS } from "@/domain/good"
import { artifactIcon, statShort } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { type ArtifactFilters, useArtifactListStore } from "@/stores/artifactListStore"
import { type ArtifactRow, countWith, mainsLeft, SUBSTATS, setsLeft } from "./order"

const t = text.artifacts

/** The set whose pieces stand for the slots. */
const SLOT_SET = "EmblemOfSeveredFate"

/** What the artifacts can be filtered by, each choice with how many it leaves. */
export function filterGroups(
  rows: readonly ArtifactRow[],
  filters: ArtifactFilters,
): FilterGroup[] {
  const { setFilters } = useArtifactListStore.getState()
  const count = (change: Partial<ArtifactFilters>) => countWith(rows, filters, change)
  const option = filterOptions(filters, count, setFilters)
  const sets = setsLeft(rows, filters)
  return [
    {
      label: t.groups.slot,
      quick: "size-6",
      options: SLOTS.map(slot => ({
        ...option("slot", slot, text.game.slots[slot], null),
        icon: (
          <GameIcon
            icon={artifactIcon(SLOT_SET, slot)}
            label={text.game.slots[slot]}
            className="size-full text-[11px]"
          />
        ),
      })),
    },
    {
      label: t.set,
      options: [...sets]
        .sort((a, b) => b.count - a.count)
        .map(({ key, name, icon }) => ({
          ...option("set", key, name, null),
          icon: <SetIcon name={name} icon={icon} />,
        })),
      all: <AllSets sets={sets} picked={filters.set} left={count({ set: null })} />,
    },
    {
      label: t.groups.main,
      onlyLeft: true,
      options: mainsLeft(rows, filters).map(({ key }) => {
        const name = statShort(key)
        return { ...option("main", key, name, null), token: t.mainIs(name) }
      }),
    },
    {
      label: t.groups.subs,
      options: SUBSTATS.map(key => {
        const others = filters.subs.filter(sub => sub !== key)
        const picked = others.length < filters.subs.length
        const both = [...others, key]
        const name = statShort(key)
        return {
          id: key,
          label: name,
          token: t.hasSub(name),
          count: count({ subs: both }),
          picked,
          onPress: () => setFilters({ subs: picked ? others : both }),
        }
      }),
    },
    {
      label: text.equip.label,
      short: true,
      options: [
        option("equip", "equipped", text.equip.equipped, "all"),
        option("equip", "free", text.equip.free, "all"),
      ],
    },
  ]
}

function SetIcon({ name, icon }: { name: string; icon?: string }) {
  return (
    <GameIcon
      icon={icon}
      label={name}
      className={cn("size-full rounded-[5px] text-[11px]", iconTone(5))}
    />
  )
}

type AllSetsProps = {
  sets: ReturnType<typeof setsLeft>
  picked: string | null
  /** How many pieces there are with no set picked. */
  left: number
}

/** The end of the sets' line: a list of them all, with one that lets the picked one go. */
function AllSets({ sets, picked, left }: AllSetsProps) {
  return (
    <LabeledSelect
      label={t.set}
      chip={t.allSetsCount(formatNumber(sets.length))}
      value={picked ?? ""}
      options={[
        { value: "", label: t.allSets, hint: formatNumber(left) },
        ...sets.map(({ key, name, icon, count }) => ({
          value: key,
          label: name,
          hint: formatNumber(count),
          icon: (
            <span aria-hidden className="contents">
              <SetIcon name={name} icon={icon} />
            </span>
          ),
        })),
      ]}
      onChange={value => useArtifactListStore.getState().setFilters({ set: value || null })}
      className="flex-none"
    />
  )
}
