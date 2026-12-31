// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronRight, Library } from "lucide-react"
import { type CSSProperties, type ReactNode, useMemo } from "react"
import { Bar } from "@/components/Bar"
import { CardHeader } from "@/components/CardHeader"
import { CollectionIcon } from "@/components/CollectionIcon"
import { GameIcon } from "@/components/GameIcon"
import { LinkButton } from "@/components/LinkButton"
import { Panel } from "@/components/Panel"
import { RollingNumber } from "@/components/RollingNumber"
import { Tip } from "@/components/Tip"
import type { Account } from "@/domain/account"
import { lookup } from "@/domain/names"
import { PARTS } from "@/features/collection/parts"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useCookingListStore } from "@/stores/cookingListStore"
import { useRealmListStore } from "@/stores/realmListStore"
import { collectionProgress, PART_KEYS, type PartKey, type Progress } from "./collections"

const t = text.collections

/** Each part's color and name; the name is its page's title. */
const LOOKS: Record<PartKey, { hue: string; title: string }> = {
  achievements: { hue: "var(--gold-fg)", title: text.achievementPage.title },
  furnishings: { hue: "var(--el-anemo)", title: text.collection.furnishing.title },
  anecdotes: { hue: "var(--el-electro)", title: text.anecdotePage.title },
  quests: { hue: "var(--el-hydro)", title: text.questPage.title },
  arcana: { hue: "var(--purple-fg)", title: text.arcanaPage.title },
  spincrystals: { hue: "var(--el-cryo)", title: text.spincrystalPage.title },
  cooking: { hue: "var(--el-pyro)", title: text.cookingPage.title },
  fishing: { hue: "var(--el-dendro)", title: text.fishingPage.title },
}

const TILE =
  "@container/part glass-inset grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 soft-12 bg-surface-secondary px-3 py-2 text-left"

/**
 * The collection, a tile each: the parts with a page show how far the account is and open that
 * page; outfits, gliders, cards and living beings are counts only. Four tiles a row, six from
 * three columns.
 */
export function CollectionGrid({ account }: { account: Account }) {
  const recipesShown = useCookingListStore(s => s.shown)
  const furnishingTab = useRealmListStore(s => s.tab)
  const { parts, primogemsLeft, sealsFull } = useMemo(
    () => collectionProgress(account, recipesShown),
    [account, recipesShown],
  )
  const c = account.collections
  const notes: Partial<Record<PartKey, ReactNode>> = {
    anecdotes: sealsFull ? <span className="text-(--gold-fg)">{t.sealsFull}</span> : undefined,
  }
  // The furnishings open on the tab last used.
  const routes: Record<PartKey, string> = {
    ...PARTS,
    furnishings: furnishingTab === "codex" ? PARTS.furnishingCodex : PARTS.furnishings,
  }
  return (
    <Panel aria-label={t.title} className="gap-2">
      <CardHeader title={t.title} icon={Library}>
        <LinkButton label={t.title} onPress={() => navigate("collection")} />
      </CardHeader>
      <div className="grid grid-cols-4 gap-2 @[1280px]/overview:grid-cols-6">
        {PART_KEYS.map(key => (
          <PartTile
            key={key}
            part={key}
            progress={parts[key]}
            note={notes[key]}
            primogems={key === "achievements" ? primogemsLeft : undefined}
            onPress={() => navigate("collection", routes[key])}
          />
        ))}
        <CountTile of="outfits" label={t.outfits} value={c?.outfits} />
        <CountTile of="gliders" label={t.gliders} value={c?.gliders} />
        <CountTile of="tcgCards" label={t.tcgCards} value={c?.tcgCards} />
        <CountTile of="livingBeings" label={t.livingBeings} value={c?.livingBeings} />
      </div>
    </Panel>
  )
}

type PartProps = {
  part: PartKey
  progress: Progress | undefined
  /** In the place of the percentage. */
  note: ReactNode
  /** What the part still gives, beside its count where there is room. */
  primogems: number | undefined
  onPress: () => void
}

function PartTile({ part, progress, note, primogems, onPress }: PartProps) {
  const look = LOOKS[part]
  const shown = note ?? (progress && text.collection.percent(progress.done, progress.total))
  return (
    <button
      type="button"
      onClick={onPress}
      style={{ "--hue": look.hue } as CSSProperties}
      className={cn(
        TILE,
        "cursor-pointer transition-colors duration-200 ease-[ease] hover:bg-[color-mix(in_oklab,var(--surface-secondary),var(--foreground)_6%)] focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none",
      )}
    >
      <CollectionIcon of={part} label={look.title} className="size-9 text-[14px]" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="flex items-center gap-0.5 text-[12px] text-muted">
          <Tip whenCut content={look.title} className="truncate">
            {look.title}
          </Tip>
          <ChevronRight aria-hidden size={12} className="ml-auto flex-none" />
        </span>
        {progress ? (
          <span className="tabular whitespace-nowrap font-semibold text-[16px]">
            <RollingNumber value={progress.done} />
            <span className="ml-1 font-normal text-[11px] text-muted">
              / {formatNumber(progress.total)}
            </span>
            {primogems ? <PrimogemsLeft count={primogems} /> : null}
          </span>
        ) : (
          <span className="text-[13px] text-muted leading-6">{text.snapshot.notRead}</span>
        )}
      </span>
      {progress && (
        <span className="col-span-full flex min-h-3.5 items-center gap-2 whitespace-nowrap text-[11px] text-muted">
          <Bar
            value={progress.total > 0 ? progress.done / progress.total : 0}
            color="var(--hue)"
            className="h-1 min-w-4 flex-1"
          />
          <Tip whenCut content={shown} className="tabular min-w-0 truncate">
            {shown}
          </Tip>
        </span>
      )}
    </button>
  )
}

/** The Primogems still to be had: the icon and how many, in words in the tip. */
function PrimogemsLeft({ count }: { count: number }) {
  const { icon, name } = lookup("materials", "Primogem")
  const words = text.collection.achievementsLeft(count)
  return (
    <Tip
      role="img"
      aria-label={words}
      content={words}
      className="ml-2 hidden items-center gap-0.5 align-[-2px] text-[13px] @[208px]/part:inline-flex"
    >
      <GameIcon icon={icon} label={name} placeholder="" className="size-4" />
      {formatNumber(count)}
    </Tip>
  )
}

type CountProps = {
  of: "outfits" | "gliders" | "tcgCards" | "livingBeings"
  label: string
  value: number | undefined
}

function CountTile({ of, label, value }: CountProps) {
  return (
    <div className={TILE}>
      <CollectionIcon of={of} label={label} className="size-9 text-[14px]" />
      <span className="flex min-w-0 flex-col leading-tight">
        <Tip whenCut content={label} className="truncate text-[12px] text-muted">
          {label}
        </Tip>
        {value === undefined ? (
          <span className="text-[13px] text-muted leading-6">{text.snapshot.notRead}</span>
        ) : (
          <span className="tabular font-semibold text-[16px]">
            <RollingNumber value={value} />
          </span>
        )}
      </span>
    </div>
  )
}
