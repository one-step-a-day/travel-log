// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import {
  ArrowRight,
  Check,
  CircleStop,
  Info,
  Lock,
  type LucideIcon,
  PackagePlus,
  ScanEye,
  TriangleAlert,
  Zap,
} from "lucide-react"
import { type ReactNode, useMemo } from "react"
import { Bar } from "@/components/Bar"
import { TickBox } from "@/components/CheckboxField"
import { GlyphIcon } from "@/components/GlyphIcon"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { isNewest } from "@/domain/accounts"
import { expLeft } from "@/domain/artifactValue"
import {
  type EnhanceRow,
  enhanceRows,
  expNeeded,
  guidsOf,
  isAsked,
  lowPicked,
  lowWorn,
  stockOf,
  tickedOf,
  toKeep,
} from "@/domain/gearEnhance"
import type { CharacterSeeds } from "@/domain/gearSeeds"
import { idsOf } from "@/domain/gearTidy"
import { type Artifact, type Character, SLOT_ICONS } from "@/domain/good"
import { bagOrder, lockTargets } from "@/domain/ingame"
import { pieceName } from "@/domain/names"
import { travelerGains } from "@/domain/travelerGains"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatAmount, formatNumber } from "@/lib/format"
import { useCurrentAccount } from "@/stores/accountStore"
import { useEnhanceStore } from "@/stores/enhanceStore"
import { sourceOf } from "@/stores/gearKeys"
import { useGearUsedStore } from "@/stores/gearTidyStore"
import { useIngameStore } from "@/stores/ingameStore"
import type { GearProps } from "@/stores/useSolo"
import { ChanceRing } from "./ChanceRing"
import { LevelPips } from "./LevelPips"
import { PieceBrief } from "./SlotRow"
import { useEveryonesSeeds, useSettled } from "./useEnhance"
import { useTidy } from "./useTidy"
import { chanceText, tableOf } from "./values"

const t = text.gear.enhance
const ROW =
  "grid grid-cols-[16px_16px_minmax(0,1fr)_48px_56px] items-center gap-2 min-[1180px]:grid-cols-[16px_16px_minmax(0,1fr)_48px_80px] min-[1180px]:gap-3"

type Props = GearProps & {
  uid: number
  character: Character
  /** The character's pieces worth levelling, without those marked to let go. */
  seeds: CharacterSeeds
  /** The least chance a piece is listed from, and levelled on from. */
  least: number
}

/**
 * Levelling a character's pieces in the game: which to level, what to lock first, and what it
 * takes at most against what there is to level with.
 */
export function EnhancePanel(props: Props) {
  const { account, gear, uid, character, seeds, least } = props
  const table = useMemo(() => tableOf(account, gear), [account, gear])
  const tidy = useTidy(props, table)
  const all = useEveryonesSeeds(gear.marks)
  const suggested = useGearUsedStore(s => s.result)
  const ticks = useEnhanceStore(s => s.ticks[character.key])
  useSettled(props, tidy, all)
  // The page's account stays the same object while its pieces do; Mora and bottles go on changing.
  const { account: latest, snapshot, list, selected } = useCurrentAccount()
  // What is locked is checked on the account shown: an older one says nothing of the game now.
  const newest =
    snapshot !== undefined && list !== undefined && isNewest(snapshot, list, selected ?? null)
  const rows = useMemo(() => enhanceRows(seeds, least), [seeds, least])
  const ticked = tickedOf(rows, ticks ?? {})
  const pieces = ticked.map(({ artifact }) => artifact)
  const { artifacts } = account
  const checked = tidy.rows !== null && tidy.isComplete
  const kept = tidy.rows?.flatMap(({ keep, artifact }) => (keep ? [artifact] : [])) ?? []
  const keeping = toKeep(kept, all, least, pieces)
  const locking = keeping.filter(({ lock }) => !lock)
  const idOf = idsOf(artifacts)
  const fives = new Set(all.flatMap(({ five }) => five))
  const picked = lowPicked(
    artifacts,
    artifact => fives.has(artifact) || suggested?.has(idOf(artifact) ?? "") === true,
  )
  const lowToLock = picked.filter(({ lock }) => !lock)
  const worn = lowWorn(artifacts)
  const stock = stockOf({ artifacts, materials: (latest ?? account).materials })
  const need = expNeeded(pieces)
  // The first thing to see to before the start, which it is held up by.
  const held = !newest
    ? t.held.notNewest
    : tidy.error !== null
      ? t.checkFailed
      : !checked
        ? t.held.checking
        : lowToLock.length > 0
          ? t.held.lowToLock(formatNumber(lowToLock.length))
          : rows.length === 0
            ? t.none
            : ticked.length === 0
              ? t.held.noneTicked
              : null
  const { setPanel, tick, ask } = useEnhanceStore.getState()
  const start = () =>
    ask({
      uid,
      character: character.key,
      least,
      account: sourceOf({ ...account, travelerGains: travelerGains(account) }),
      gear,
      order: bagOrder(artifacts),
      total: artifacts.length,
      pieces: ticked.map(({ artifact }) => ({ artifact, asked: isAsked(artifact) })),
      kept: guidsOf(picked),
      mora: stock.mora,
    })
  const lock = () =>
    useIngameStore.getState().ask({
      uid,
      lock: true,
      order: bagOrder(artifacts),
      total: artifacts.length,
      targets: lockTargets(artifacts, new Set(locking.map(({ guid }) => guid)), true),
    })
  return (
    <section
      aria-label={t.button}
      className="glass-inset flex min-w-0 flex-col gap-3 soft-12 bg-surface-secondary p-3"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
        <h3 className="mr-1 flex items-center gap-1.5 font-semibold text-[13px] text-foreground">
          <Zap aria-hidden size={14} />
          {t.button}
        </h3>
        <Step icon={PackagePlus}>{t.flow.add}</Step>
        <ArrowRight aria-hidden size={12} />
        <Step icon={Zap}>{t.flow.enhance}</Step>
        <ArrowRight aria-hidden size={12} />
        <Step icon={ScanEye}>{t.flow.read}</Step>
        <ArrowRight aria-hidden size={12} />
        <Step icon={CircleStop}>{t.flow.stop(chanceText(least))}</Step>
      </div>
      <ul className="flex flex-col gap-1.5 text-[13px]">
        {!newest && <Checked state="holding">{t.notNewest}</Checked>}
        {tidy.error !== null ? (
          <Checked state="holding">{t.checkFailed}</Checked>
        ) : !checked ? (
          <li className="tabular text-muted">
            {t.checking(formatNumber(tidy.done), formatNumber(tidy.total))}
          </li>
        ) : locking.length === 0 ? (
          <Checked state="met">{t.locked}</Checked>
        ) : (
          <Checked state="advised">
            {t.toLock(formatNumber(locking.length))}
            <Button size="sm" variant="outline" onPress={lock}>
              <Lock aria-hidden className="size-3.5" />
              {t.lock}
            </Button>
          </Checked>
        )}
        {lowToLock.length > 0 && (
          <Low state="holding" pieces={lowToLock}>
            {t.lowToLock}
          </Low>
        )}
        {worn.length > 0 && (
          <Low state="advised" pieces={worn}>
            {t.lowWorn}
          </Low>
        )}
        <Checked state={stock.exp >= need ? "met" : "advised"}>
          {(stock.exp >= need ? t.enough : t.short)(formatAmount(stock.exp))}
        </Checked>
        {stock.mora !== undefined && stock.mora < need && (
          <Checked state="advised">{t.moraShort}</Checked>
        )}
      </ul>
      {rows.length === 0 ? (
        <p className="py-2 text-[12px] text-muted">{t.none}</p>
      ) : (
        <div className="-mx-1 flex max-h-[320px] flex-col overflow-y-auto px-1">
          {rows.map(row => (
            <Pick
              key={row.artifact.guid}
              row={row}
              least={least}
              isTicked={ticked.includes(row)}
              onTick={next => tick(character.key, row.artifact.guid, next)}
            />
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="tabular flex min-w-[220px] flex-1 flex-col gap-1.5 text-[12px]">
          <div className="flex justify-between gap-3">
            <span>{t.need(formatAmount(need))}</span>
            <span className="text-muted">{t.have(formatAmount(stock.exp))}</span>
          </div>
          <Bar
            value={stock.exp > 0 ? need / stock.exp : need > 0 ? 1 : 0}
            tone={need > stock.exp ? "warn" : "accent"}
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5">
          {held !== null && (
            <span className="tabular text-(--warn) text-[12px]">
              {text.withReason(t.held.label, held)}
            </span>
          )}
          <span className="flex gap-2">
            <Button variant="tertiary" onPress={() => setPanel(false)}>
              {t.collapse}
            </Button>
            <Button variant="primary" isDisabled={held !== null} onPress={start}>
              <Zap aria-hidden className="size-4" />
              {t.start(ticked.length)}
            </Button>
          </span>
        </div>
      </div>
      <p className="text-[12px] text-muted">{t.caption}</p>
    </section>
  )
}

function Step({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <Icon aria-hidden size={13} />
      {children}
    </span>
  )
}

/** How one thing looked at before the start stands: only what holds it up has the warning. */
const CHECKED = {
  met: { Icon: Check, color: "text-(--ok)" },
  advised: { Icon: Info, color: "text-(--info)" },
  holding: { Icon: TriangleAlert, color: "text-(--warn)" },
}

function Checked({ state, children }: { state: keyof typeof CHECKED; children: ReactNode }) {
  const { Icon, color } = CHECKED[state]
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Icon aria-hidden size={14} className={cn("flex-none", color)} />
      {children}
    </li>
  )
}

type LowProps = {
  state: "advised" | "holding"
  pieces: Artifact[]
  children: (n: string) => string
}

/** Pieces below 5 stars to lock, named on hover. */
function Low({ state, pieces, children }: LowProps) {
  return (
    <Checked state={state}>
      <Tip
        content={pieces.map(pieceName).join("\n")}
        className="min-w-0 flex-1 underline decoration-dotted underline-offset-4"
      >
        {children(formatNumber(pieces.length))}
      </Tip>
    </Checked>
  )
}

type PickProps = {
  row: EnhanceRow
  least: number
  isTicked: boolean
  onTick: (ticked: boolean) => void
}

/** A piece to tick, with its chance and the EXP it takes to its highest level. */
function Pick({ row: { artifact, seed }, least, isTicked, onTick }: PickProps) {
  // Listed only for what it does along with others, as the tab has it.
  const isAlong = seed !== undefined && seed.chance < least
  return (
    <label
      className={cn(
        ROW,
        "group cursor-pointer border-(--separator) border-t py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--focus)",
      )}
    >
      <input
        type="checkbox"
        aria-label={t.pick(pieceName(artifact))}
        checked={isTicked}
        onChange={event => onTick(event.currentTarget.checked)}
        className="sr-only"
      />
      <TickBox checked={isTicked} />
      <GlyphIcon icon={SLOT_ICONS[artifact.slotKey]} className="size-4 flex-none text-muted" />
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 flex-[1_1_200px]">
          <PieceBrief artifact={artifact} />
        </span>
        <span className="ml-auto flex flex-wrap justify-end gap-1.5 empty:hidden">
          {!seed && <Tag tone="accent">{text.gear.seeds.current}</Tag>}
          {isAlong && (
            <Tip content={text.gear.seeds.togetherTip} className="flex">
              <Tag tone="accent">{text.gear.seeds.together}</Tag>
            </Tip>
          )}
          {!isAsked(artifact) && (
            <Tip content={t.noStopTip} className="flex">
              <Tag tone="gold">{t.noStop}</Tag>
            </Tip>
          )}
          {artifact.location !== "" && <Tag outline>{text.gear.wearing}</Tag>}
        </span>
      </span>
      <span className="flex justify-center">
        {seed && !isAlong && <ChanceRing chance={seed.chance} />}
      </span>
      <span className="flex flex-col items-end gap-1 text-[12px]">
        <span className="tabular">{formatAmount(expLeft(artifact))}</span>
        <LevelPips artifact={artifact} />
      </span>
    </label>
  )
}
