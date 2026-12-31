// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Compass } from "lucide-react"
import { type CSSProperties, useRef, useState } from "react"
import { CardHeader } from "@/components/CardHeader"
import { EmptyLine } from "@/components/EmptyState"
import { Fold } from "@/components/Fold"
import { Panel } from "@/components/Panel"
import type { Account } from "@/domain/account"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useHeightGlide } from "@/lib/useHeightGlide"
import { RegionCard } from "./RegionCard"
import { RegionDetail } from "./RegionDetail"
import { detailOrder, type Region, regions } from "./regions"

const t = text.regions
const DETAIL = "overview-region"
/** The cards in a row, but at the widest. */
const PER_ROW = 4

/**
 * Exploration: a card for each region, four to a row and eight at the widest. A card opens its
 * region's details under its row, one region at a time; all are shut at first.
 */
export function RegionGrid({ account }: { account: Account }) {
  const exploration = account.exploration
  const list = exploration ? regions(exploration) : []
  const [shown, setShown] = useState<number>()
  const at = list.findIndex(region => region.id === shown)
  const rows = Array.from({ length: Math.ceil(list.length / PER_ROW) }, (_, row) => row)
  const rowOf = (i: number) => Math.floor(i / PER_ROW)
  return (
    <Panel aria-label={t.title} className="gap-2">
      <CardHeader title={t.title} icon={Compass}>
        {exploration?.explore && list.length > 0 && (
          <span className="text-[12px] text-muted">{t.hint}</span>
        )}
      </CardHeader>
      {list.length > 0 ? (
        // The cards carry the rows' gap, so that the shut details add none.
        <div className="-mb-2 grid grid-cols-4 gap-x-2 [reading-flow:grid-order] @[1560px]/overview:grid-cols-8">
          {list.map((item, i) => (
            <RegionCard
              key={item.id}
              region={item}
              open={i === at}
              controls={`${DETAIL}-${rowOf(i)}`}
              order={i * 2}
              onToggle={() => setShown(i === at ? undefined : item.id)}
            />
          ))}
          {rows.map(row => (
            <RowDetail
              key={row}
              id={`${DETAIL}-${row}`}
              region={at >= 0 && rowOf(at) === row ? list[at] : undefined}
              orders={[4, 8].map(per => detailOrder(row * PER_ROW, per, list.length))}
            />
          ))}
        </div>
      ) : (
        <EmptyLine className="px-0">{text.snapshot.notRead}</EmptyLine>
      )}
    </Panel>
  )
}

type RowProps = {
  id: string
  /** The open region, when it is of this row. */
  region: Region | undefined
  /** Its place in the grid with four cards a row, and with eight. */
  orders: number[]
}

/**
 * What a row of cards opens. Each row has its own, so that going to a region of another row shuts
 * one as the other opens.
 */
function RowDetail({ id, region, orders }: RowProps) {
  // The region stays after it shuts, for the fold to close over.
  const [last, setLast] = useState(region)
  if (region && region !== last) setLast(region)
  return (
    <div
      style={{ "--row-4": orders[0], "--row-8": orders[1] } as CSSProperties}
      className="order-(--row-4) col-span-full @[1560px]/overview:order-(--row-8)"
    >
      <Fold open={region !== undefined} id={id} className="pb-2">
        {last && <GlidingDetail region={last} />}
      </Fold>
    </div>
  )
}

/** The details, sliding to the next region's height when another of the row takes their place. */
function GlidingDetail({ region }: { region: Region }) {
  const frame = useRef<HTMLDivElement>(null)
  const [was, setWas] = useState(region.id)
  const [changed, setChanged] = useState(false)
  if (region.id !== was) {
    setWas(region.id)
    setChanged(true)
  }
  useHeightGlide(frame, region.id)
  return (
    <div ref={frame}>
      <div key={region.id} className={cn(changed && "mg-appear")}>
        <RegionDetail region={region} />
      </div>
    </div>
  )
}
