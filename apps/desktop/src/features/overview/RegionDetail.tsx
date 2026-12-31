// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Gift, Handshake, Landmark, type LucideIcon } from "lucide-react"
import type { CSSProperties } from "react"
import { Bar } from "@/components/Bar"
import { GlyphIcon } from "@/components/GlyphIcon"
import { Tip } from "@/components/Tip"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { useArt } from "@/lib/useArt"
import { formatExploration, type Region } from "./regions"

const t = text.regions

/**
 * What a region's card opens: the statue, reputation and offering levels, and each area's
 * explored share. The levels stand over the areas in one column, beside them from two; the areas
 * take one, two and three columns as the page widens.
 */
export function RegionDetail({ region }: { region: Region }) {
  const { art, isShown, onLoad, onError } = useArt(region.art)
  const full = region.areas.filter(area => area.fraction >= 1).length
  return (
    <div
      style={{ "--hue": region.hue } as CSSProperties}
      className="relative isolate grid grid-cols-1 gap-x-6 gap-y-2 overflow-hidden soft-12 bg-[color-mix(in_oklab,var(--hue)_13%,var(--overlay))] px-4 py-3 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hue)_42%,transparent)] @[760px]/overview:grid-cols-[232px_minmax(0,1fr)]"
    >
      {art && (
        <img
          src={iconUrl(art)}
          alt=""
          decoding="async"
          draggable={false}
          onLoad={onLoad}
          onError={onError}
          className={cn(
            "-z-10 absolute top-0 right-0 h-full w-[44%] object-cover opacity-30 transition-opacity duration-300 ease-out [mask-image:linear-gradient(to_right,transparent,#000_75%)] motion-reduce:transition-none",
            !isShown && "opacity-0",
          )}
        />
      )}
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-3 pb-1.5">
          {region.emblem && <GlyphIcon icon={region.emblem} className="size-11" />}
          <span className="flex min-w-0 flex-col">
            <b className="truncate font-semibold text-[20px] leading-tight">{region.name}</b>
            <span className="tabular text-[12px] text-muted">
              {t.explored(formatExploration(region.fraction))}
            </span>
          </span>
        </div>
        <dl>
          <Row icon={Landmark} label={t.statueOfTheSeven} level={region.statue} />
          {region.reputation > 0 && (
            <Row icon={Handshake} label={t.reputation} level={region.reputation} />
          )}
          {region.offerings.map(({ id, name, level }) => (
            <Row key={id} icon={Gift} label={name} level={level} />
          ))}
        </dl>
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="flex min-h-8 items-baseline gap-2 pt-2 font-semibold text-[12px]">
          {t.areas}
          <span className="font-normal text-[11px] text-muted">
            {region.areas.length > 0
              ? t.areasFull(region.areas.length, full)
              : text.snapshot.notRead}
          </span>
        </div>
        <ul className="grid grid-cols-1 gap-x-6 @[760px]/overview:grid-cols-2 @[1280px]/overview:grid-cols-3">
          {region.areas.map(area => {
            const done = area.fraction >= 1
            return (
              <li
                key={area.id}
                className="grid min-h-8 grid-cols-[minmax(0,1fr)_minmax(24px,1fr)_44px] items-center gap-x-2 border-(--separator) border-t text-[12px]"
              >
                <Tip whenCut content={area.name} className="truncate">
                  {area.name}
                </Tip>
                <Bar
                  value={area.fraction}
                  color={done ? "var(--gold-fg)" : "var(--hue)"}
                  className="w-full max-w-40 justify-self-end"
                />
                <b className={cn("tabular text-right font-semibold", done && "text-(--gold-fg)")}>
                  {formatExploration(area.fraction)}
                </b>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

type RowProps = { icon: LucideIcon; label: string; level: number }

function Row({ icon: Icon, label, level }: RowProps) {
  return (
    <div className="flex min-h-8 items-center gap-2 border-(--separator) border-t text-[12px]">
      <Icon aria-hidden size={14} className="flex-none text-(--hue)" />
      <dt className="flex min-w-0">
        <Tip whenCut content={label} className="truncate">
          {label}
        </Tip>
      </dt>
      <dd className="tabular ml-auto flex-none font-semibold">{t.level(level)}</dd>
    </div>
  )
}
