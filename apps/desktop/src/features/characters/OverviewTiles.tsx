// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import {
  BatteryCharging,
  Check,
  ChevronRight,
  Gem,
  type LucideIcon,
  Shirt,
  Sprout,
} from "lucide-react"
import type { ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { GradeTag } from "@/components/GradeTag"
import { CARD_CLICK } from "@/components/Panel"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { type ArtifactMarks, TOP_SCORE } from "@/domain/artifactMark"
import { BY_WEIGHTS } from "@/domain/gear"
import type { SoloGear } from "@/domain/gearSolo"
import { changeBy, groupOf, lowers, mendsRecharge, swaps } from "@/domain/gearTeam"
import type { Artifact } from "@/domain/good"
import { lookup, statShort } from "@/domain/names"
import { changeText, kindName, toneOf } from "@/features/gear/changes"
import { entryName } from "@/features/gear/names"
import { rechargeChange, whole } from "@/features/gear/Readings"
import { chanceText } from "@/features/gear/values"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useCharacterListStore } from "@/stores/characterListStore"
import { useGearViewStore } from "@/stores/gearViewStore"
import { setCounts } from "./artifacts"
import { type Answer, leastRecharge, type SeedSum, type Suggested } from "./useSuggested"

const t = text.characterDetail
const words = text.gear

type Props = {
  characterKey: string
  pieces: Artifact[]
  marks: ArtifactMarks | undefined
  /** The Energy Recharge on the panel, in percent. */
  recharge: number | undefined
  suggested: Suggested | undefined
}

/**
 * What the character's gear comes to in four numbers, each the way to where it comes from: the
 * score, what the optimizer would gain, the Energy Recharge (the least of it is set with the
 * builds), and the pieces worth levelling.
 */
export function OverviewTiles({ characterKey, pieces, marks, recharge, suggested }: Props) {
  /** To a tab of the gear page, with the character picked there. */
  const toGear = (show: "showSolo" | "showBuilds" | "showSeeds") => {
    useGearViewStore.getState()[show](characterKey)
    navigate("gear")
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 min-[1000px]:grid-cols-4">
      <Tile
        icon={Gem}
        label={t.markTitle}
        onPress={() => useCharacterListStore.getState().setDetailView("artifacts")}
        {...scoreTile(pieces, marks)}
      />
      {suggested ? (
        <>
          <Tile
            icon={Shirt}
            label={words.title}
            onPress={() => toGear("showSolo")}
            {...gearTile(suggested.solo)}
          />
          <Tile
            icon={BatteryCharging}
            label={statShort("enerRech_")}
            onPress={() => toGear("showBuilds")}
            {...rechargeTile(suggested.solo, recharge)}
          />
          <Tile
            icon={Sprout}
            label={words.views.seeds}
            onPress={() => toGear("showSeeds")}
            {...seedTile(suggested.seeds)}
          />
        </>
      ) : (
        <section className="glass flex items-center justify-center soft-14 border border-border bg-surface px-3 py-2.5 text-[13px] text-muted min-[1000px]:col-span-3">
          {t.noBuild}
        </section>
      )}
    </div>
  )
}

/** What a tile says: a number or a word, how far along it is, and what goes with it. */
type Said = {
  value: ReactNode
  /** The value is words, not a number. */
  isWord?: boolean
  tone?: string
  beside?: ReactNode
  bar?: number
  /** Where the least there should be is on the bar. */
  floor?: number
  under?: string
}

function scoreTile(pieces: Artifact[], marks: ArtifactMarks | undefined): Said {
  if (pieces.length === 0) return { value: text.characters.noArtifacts, isWord: true }
  const sets = setCounts(pieces)
    .map(({ setKey, count }) => `${lookup("artifactSets", setKey).name} ${t.pieces(count)}`)
    .join(" · ")
  if (!marks) return { value: t.markNone, isWord: true, under: sets }
  const average = marks.total / 5
  return {
    value: marks.total.toFixed(1),
    beside: <GradeTag grade={marks.grade} />,
    bar: average / TOP_SCORE,
    under: sets || t.markAverage(average.toFixed(1)),
  }
}

/** What a tile says until the optimizer has an answer, or when it has none. */
const PENDING: Record<"working" | "failed", Said> = {
  working: { value: t.calculating, isWord: true, tone: "text-muted" },
  failed: { value: words.team.failed, isWord: true, tone: "text-(--warn)" },
}

/** As the optimizer's page puts it for the character alone. */
function gearTile(solo: Answer<SoloGear>): Said {
  if (typeof solo === "string") return PENDING[solo]
  const { member } = solo
  const { now, erFloor } = member
  const next = member.next ?? now
  const entry = entryName(next.title ?? next.entry)
  const under = words.solo.comparedBy(entry)
  if (member.kept) return { value: words.solo.kept, isWord: true, under }
  if (member.closest) {
    return { value: words.team.noMatch, isWord: true, tone: "text-(--warn)", under }
  }
  const group = groupOf(member)
  if (group === "stay" && member.worn.length === 0) {
    return { value: t.tiles.noPieces, isWord: true, under }
  }
  if (group === "stay") return { value: words.team.same, isWord: true, bar: 1, under }
  const by = changeBy(now, next)
  const change = by === undefined ? undefined : changeText(next.kind, by)
  const count = t.tiles.swap(swaps(member).length)
  const changes = {
    bar: next.value > 0 ? now.value / next.value : undefined,
    under: `${count} · ${t.tiles.by(entry)}`,
  }
  if (mendsRecharge(now, next)) {
    return {
      value: rechargeChange(now, next, erFloor),
      isWord: true,
      ...changes,
      under: change ? `${count} · ${kindName(next.kind)} ${change}` : count,
    }
  }
  return {
    value: change ?? words.rail.statuses[group],
    isWord: change === undefined,
    tone: by === undefined ? undefined : toneOf(by),
    beside:
      change &&
      (next.kind === BY_WEIGHTS
        ? kindName(next.kind)
        : words.rail.statuses[lowers(member) ? "choose" : group]),
    ...changes,
  }
}

/** The bar goes to 200%, with a mark at the least the build asks for. */
function rechargeTile(solo: Answer<SoloGear>, recharge: number | undefined): Said {
  if (typeof solo === "string") return PENDING[solo]
  const amount = recharge ?? solo.member.now.stats.enerRech_
  const min = leastRecharge(solo.member)
  const isMet = !min || amount >= min - 1e-6
  return {
    value: whole("enerRech_", amount, { min }),
    tone: isMet ? undefined : "text-(--warn)",
    beside: !!min && isMet && <MetTag />,
    bar: amount / 200,
    floor: min && min / 200,
    under: min ? t.tiles.floor(whole("enerRech_", min)) : undefined,
  }
}

/** That the Energy Recharge is enough for the build. */
export function MetTag() {
  return (
    <Tag tone="ok" className="gap-1 self-center rounded-full">
      <Check aria-hidden size={11} />
      {t.tiles.met}
    </Tag>
  )
}

function seedTile(seeds: Answer<SeedSum>): Said {
  if (typeof seeds === "string") return PENDING[seeds]
  const { count, chance, isWhole } = seeds
  if (!isWhole) return { value: t.tiles.notWhole, isWord: true, bar: 0 }
  if (count === 0) return { value: words.seeds.none, isWord: true, bar: 0 }
  return {
    value: formatNumber(count),
    beside: t.tiles.worth,
    bar: chance,
    under: t.tiles.chance(chanceText(chance)),
  }
}

type TileProps = Said & { icon: LucideIcon; label: string; onPress: () => void }

function Tile(props: TileProps) {
  const { icon: Icon, label, value, isWord, tone, beside, bar, floor, under, onPress } = props
  return (
    <button
      type="button"
      onClick={onPress}
      className={cn(
        "glass flex h-26 min-w-0 flex-col gap-1.5 soft-14 border border-border bg-surface px-3 py-2.5 min-[1400px]:h-28",
        CARD_CLICK,
      )}
    >
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        <Icon aria-hidden size={14} className="flex-none" />
        {label}
        <ChevronRight aria-hidden size={14} className="ml-auto flex-none" />
      </span>
      <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
        <span
          className={cn(
            "tabular flex h-6 flex-none items-center font-semibold",
            isWord ? "text-[16px]" : "text-[20px] min-[1400px]:text-[22px]",
            tone,
          )}
        >
          {value}
        </span>
        {typeof beside === "string" ? (
          <Tip whenCut content={beside} className="min-w-0 truncate text-[12px] text-muted">
            {beside}
          </Tip>
        ) : (
          beside
        )}
      </span>
      <span className="relative block h-1.5">
        {bar !== undefined && <Bar value={bar} faint />}
        {!!floor && (
          <span
            className="-inset-y-[3px] absolute w-0.5 rounded-[1px] bg-foreground"
            style={{ left: `${Math.min(floor, 1) * 100}%` }}
          />
        )}
      </span>
      {under && (
        <Tip whenCut content={under} className="tabular mt-auto truncate text-[12px] text-muted">
          {under}
        </Tip>
      )}
    </button>
  )
}
