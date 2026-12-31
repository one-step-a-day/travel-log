// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronRight } from "lucide-react"
import { ShareBar, ShareLegend, shareParts } from "@/components/ShareBar"
import { Tip } from "@/components/Tip"
import { BY_WEIGHTS } from "@/domain/gear"
import type { SoloGear } from "@/domain/gearSolo"
import { statShort } from "@/domain/names"
import { entryName } from "@/features/gear/names"
import { whole } from "@/features/gear/Readings"
import { aloneText, sizeOf } from "@/features/gear/SoloShares"
import { text } from "@/i18n"
import { navigate } from "@/lib/route"
import { useGearViewStore } from "@/stores/gearViewStore"
import { DetailCard } from "./DetailCard"
import { MetTag } from "./OverviewTiles"
import { type Answer, leastRecharge } from "./useSuggested"

const t = text.characterDetail
const words = text.shares

type Props = {
  characterKey: string
  /** None for a character without a build to go by. */
  solo: Answer<SoloGear> | undefined
  /** Whether the player set the character's weights, which then go before the build's. */
  isCustom: boolean
  /** Whether the weapon or any of the pieces is counted as at a higher level than it has. */
  isExpected: boolean
}

/**
 * What each stat makes of the number the character is geared by, with the pieces worn: the
 * optimizer's chart in short, and the way there.
 */
export function SharesCard({ characterKey, solo, ...options }: Props) {
  const now = typeof solo === "object" ? solo.member.now : undefined
  return (
    <DetailCard
      title={words.titles[now?.kind ?? "damage"]}
      aside={
        <button type="button" className="flex cursor-pointer items-center gap-1 outline-none">
          {now && (
            <span className="tabular font-semibold text-[15px] text-foreground">
              {sizeOf(now.kind, now.value, now.value)}
            </span>
          )}
          {solo === "working" && t.calculating}
          <ChevronRight role="img" aria-label={t.openGear} size={14} />
        </button>
      }
      onPress={() => {
        useGearViewStore.getState().showSolo(characterKey)
        navigate("gear")
      }}
      className="min-w-0 text-[12px]"
    >
      {typeof solo === "object" ? (
        <Shares characterKey={characterKey} solo={solo} {...options} />
      ) : solo === "working" ? (
        // As high as most answers, so that the card below stays where it is.
        <div aria-hidden className="flex min-h-40 flex-col gap-2">
          <span className="h-3 rounded-[4px] bg-surface-secondary" />
          <span className="h-2.5 w-3/5 rounded-[4px] bg-surface-secondary" />
        </div>
      ) : (
        <p className={solo ? "text-(--warn)" : "text-muted"}>
          {solo ? text.gear.team.failed : t.noBuild}
        </p>
      )}
    </DetailCard>
  )
}

function Shares({ characterKey, solo, isCustom, isExpected }: Props & { solo: SoloGear }) {
  const { now } = solo.member
  const least = leastRecharge(solo.member)
  const { kind, value, title, entry, stats, critRate = 0 } = now
  const parts = shareParts(solo.makeup.now, characterKey)
  const isByWeights = kind === BY_WEIGHTS
  const byWeights = isCustom ? t.sharesByOwn : t.sharesByWeights
  const by = isByWeights ? byWeights : t.sharesBy(entryName(title ?? entry))
  const isMet = !least || stats.enerRech_ >= least - 1e-6
  const recharge = whole("enerRech_", stats.enerRech_, { min: least })
  return (
    <div className="flex flex-col gap-2 text-muted">
      <Tip as="p" whenCut content={by} className="-mt-1.5 truncate text-[11px]">
        {by}
      </Tip>
      <ShareBar
        parts={parts}
        label={words.titles[kind]}
        amountText={amount => sizeOf(kind, amount, value)}
        className="h-2"
      />
      <ShareLegend parts={parts} showShares className="grid grid-cols-2 gap-x-3.5" />
      {!!least && !isMet && (
        <p className="tabular text-(--warn)">{words.floor(recharge, whole("enerRech_", least))}</p>
      )}
      {!!least && isMet && !parts.some(({ key }) => key === "enerRech_") && (
        <p className="tabular flex items-center gap-1.5">
          {statShort("enerRech_")}
          <span className="font-semibold text-foreground">{recharge}</span>
          <MetTag />
          {t.tiles.floor(whole("enerRech_", least))}
        </p>
      )}
      <div className="flex flex-col gap-0.5 text-[11px] empty:hidden">
        {Math.round(critRate) > 100 && (
          <p>{text.gear.stats.overflowIn(`${critRate.toFixed(0)}%`)}</p>
        )}
        {isExpected && <p>{text.gear.team.expected}</p>}
        {!isByWeights && <p>{aloneText(now)}</p>}
      </div>
    </div>
  )
}
