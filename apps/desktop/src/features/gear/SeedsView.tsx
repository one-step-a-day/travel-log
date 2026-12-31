// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { Info, Sprout, Zap } from "lucide-react"
import { useMemo } from "react"
import { EmptyState } from "@/components/EmptyState"
import { LabeledSelect } from "@/components/LabeledSelect"
import { Tip } from "@/components/Tip"
import { BY_WEIGHTS, buildsOf } from "@/domain/gear"
import { withoutDropped } from "@/domain/gearMarks"
import { CHANCES, type CharacterSeeds, seedCount } from "@/domain/gearSeeds"
import { type Character, SLOTS } from "@/domain/good"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { WINDOWS } from "@/lib/platform"
import { useEnhanceStore } from "@/stores/enhanceStore"
import { useGearSeedStore } from "@/stores/gearSeedStore"
import { useGearViewStore } from "@/stores/gearViewStore"
import { useSeeds } from "@/stores/useSeeds"
import type { GearProps } from "@/stores/useSolo"
import { CharacterTab, shownOf, useGearKeys } from "./CharacterTab"
import { EnhancePanel } from "./EnhancePanel"
import { byName, entryName } from "./names"
import { buildOptions, changeBuild, pickBuild, pickedBy } from "./picking"
import type { RailMark } from "./Rail"
import { SeedSlots } from "./SeedSlots"
import { useBuildGoals } from "./useBuildGoals"
import { useWorking } from "./useWorking"
import { chanceText } from "./values"

const t = text.gear.seeds
const STATUSES = [{ id: "seeds", label: text.gear.rail.statuses.seeds, icon: <Sprout size={14} /> }]

/**
 * The unlevelled artifacts worth levelling for one character: by slot, how likely each is to end
 * up doing more than the piece suggested, and by how much. With a UID, on Windows, they can be
 * levelled in the game from here.
 */
export function SeedsView({ uid, ...props }: GearProps & { uid: number | null }) {
  const { account, gear } = props
  const keys = useGearKeys(account, gear)
  const picked = useGearViewStore(s => s.character)
  const least = useGearViewStore(s => s.seedChance)
  const all = useGearSeedStore(s => s.found)
  const found = useMemo(
    () => new Map([...all].map(([key, seeds]) => [key, withoutDropped(seeds, gear.marks)])),
    [all, gear.marks],
  )
  const isShown = useGearViewStore(s => s.view === "seeds" || s.view === "tidy")
  useSeeds(props, keys, shownOf(keys, picked), isShown)
  const marks = useMemo(
    () =>
      new Map(
        [...found].flatMap(([key, seeds]): [string, RailMark][] => {
          const count = seedCount(seeds, least)
          if (count === 0) return []
          const mark = (
            <span key={key} className="tabular text-(--ok) text-[12px]">
              {formatNumber(count)}
            </span>
          )
          return [[key, { status: "seeds", by: count, mark }]]
        }),
      ),
    [found, least],
  )
  return (
    <CharacterTab
      tab="seeds"
      line={t.line}
      account={account}
      characterKeys={keys}
      statuses={STATUSES}
      marks={marks}
      render={character => (
        <Seeds
          key={character.key}
          {...props}
          uid={uid}
          character={character}
          seeds={found.get(character.key)}
        />
      )}
    />
  )
}

type SeedsProps = GearProps & {
  uid: number | null
  character: Character
  /** What was found for the character; none until it is worked out. */
  seeds: CharacterSeeds | undefined
}

function Seeds({ uid, character, seeds, ...props }: SeedsProps) {
  const { account, gear } = props
  const { key } = character
  const least = useGearViewStore(s => s.seedChance)
  const panel = useEnhanceStore(s => s.panel)
  const complete = seeds !== undefined && seeds.five.length === SLOTS.length
  const stale = useGearSeedStore(s => !s.ready.has(key))
  const working = useGearSeedStore(s => s.working)
  const error = useGearSeedStore(s => s.error)
  useWorking(working && stale, error)
  const goals = useBuildGoals(account, gear, key)
  const builds = buildsOf(gear, key)
  const by = pickedBy(gear, key)
  const build = builds.find(({ id }) => id === by)
  const goal = build && goals?.builds[build.id]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-(--separator) border-t pt-3">
        <LabeledSelect
          label={text.gear.team.build}
          value={by}
          options={buildOptions(gear, key)}
          onChange={next => pickBuild(key, next)}
        />
        {goals && build && goal && (
          <LabeledSelect
            label={text.gear.builds.entry}
            value={goal.entry}
            options={[...goals.entries, BY_WEIGHTS].map(value => ({
              value,
              label: entryName(value),
            }))}
            onChange={entry => changeBuild(key, { ...build, entry })}
          />
        )}
        <LabeledSelect
          label={t.least}
          value={String(least)}
          options={CHANCES.map(chance => ({ value: String(chance), label: chanceText(chance) }))}
          onChange={value => useGearViewStore.getState().setSeedChance(Number(value))}
        />
        <Tip content={t.hint} className="flex rounded-full text-muted">
          <Info role="img" aria-label={t.hint} size={16} />
        </Tip>
        {WINDOWS && uid !== null && (
          <Button
            className="ml-auto"
            variant={panel ? "secondary" : "outline"}
            aria-expanded={panel}
            isDisabled={!complete}
            onPress={() => useEnhanceStore.getState().setPanel(!panel)}
          >
            <Zap aria-hidden className="size-4" />
            {text.gear.enhance.button}
          </Button>
        )}
      </div>
      {seeds && seeds.by !== by && !stale && (
        <p className="text-[12px] text-muted">{t.otherBuild(byName(seeds.by, builds))}</p>
      )}
      {WINDOWS && uid !== null && panel && complete && (
        <EnhancePanel {...props} uid={uid} character={character} seeds={seeds} least={least} />
      )}
      {seeds && seeds.five.length < SLOTS.length ? (
        <EmptyState>{t.incomplete}</EmptyState>
      ) : (
        seeds && (
          <div
            className={cn(
              "transition-opacity duration-200 motion-reduce:transition-none",
              stale && "opacity-60",
            )}
          >
            <SeedSlots
              seeds={seeds}
              least={least}
              marks={gear.marks}
              artifacts={account.artifacts}
            />
          </div>
        )
      )}
    </>
  )
}
