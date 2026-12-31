// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ChevronDown } from "lucide-react"
import type { CSSProperties } from "react"
import { Bar } from "@/components/Bar"
import { GlyphIcon } from "@/components/GlyphIcon"
import { RollingNumber } from "@/components/RollingNumber"
import { Tip } from "@/components/Tip"
import { lang, text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { useArt } from "@/lib/useArt"
import { formatExploration, type Region } from "./regions"

const t = text.regions

type Props = {
  region: Region
  open: boolean
  /** The id of what the card opens. */
  controls: string
  /** Its place in the grid. */
  order: number
  onToggle: () => void
}

/**
 * A region as a card on its own art, always dark under white text: emblem, name, explored share
 * with its bar, statue and reputation levels. It opens the region's details; the type is larger
 * where the card is wide enough for it.
 */
export function RegionCard({ region, open, controls, order, onToggle }: Props) {
  const { art, isShown, onLoad, onError } = useArt(region.art)
  const full = (region.fraction ?? 0) >= 1
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      style={{ "--hue": region.hue, order } as CSSProperties}
      className={cn(
        "dark @container/land relative isolate mb-2 flex min-h-[100px] min-w-0 cursor-pointer flex-col justify-between gap-1.5 overflow-hidden soft-12 bg-[color-mix(in_oklab,var(--hue)_38%,var(--art-ground))] px-3 py-2 text-left text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hue)_50%,transparent)] transition-shadow duration-200 ease-[ease] [--muted:var(--name-card-muted)] hover:shadow-[inset_0_0_0_1px_var(--hue)] focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none",
        open && "outline-(--hue) outline-2 outline-offset-1",
      )}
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
            "-z-20 absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none",
            !isShown && "opacity-0",
          )}
        />
      )}
      <span
        aria-hidden
        className="-z-10 absolute inset-0 bg-[image:linear-gradient(180deg,color-mix(in_oklab,var(--hue)_30%,var(--region-shade-top)),var(--region-shade-bottom))]"
      />
      <span className="flex items-center gap-1 whitespace-nowrap @[216px]/land:gap-2">
        {region.emblem && (
          <GlyphIcon
            icon={region.emblem}
            className={cn(
              "size-4 drop-shadow-[0_1px_2px_rgb(0_0_0/0.45)] @[176px]/land:size-5 @[216px]/land:size-8",
              // The English names leave it no room on the narrowest cards.
              lang === "en" && "@max-[176px]/land:hidden",
            )}
          />
        )}
        <Tip
          whenCut
          content={region.name}
          className="min-w-0 truncate font-semibold text-[13px] text-shadow-[0_1px_2px_rgb(0_0_0/0.55)] @[216px]/land:text-[16px]"
        >
          {region.name}
        </Tip>
        <span
          className={cn(
            "tabular ml-auto flex-none font-semibold text-[16px] text-shadow-[0_1px_2px_rgb(0_0_0/0.55)] @[216px]/land:text-[20px]",
            full && "text-(--gold-fg)",
          )}
        >
          <RollingNumber
            text={formatExploration(region.fraction)}
            value={region.fraction ?? undefined}
          />
        </span>
      </span>
      <span className="flex items-center gap-2 whitespace-nowrap text-[11px] text-muted">
        <Level label={t.statue} level={region.statue} />
        {region.reputation > 0 && <Level label={t.reputationShort} level={region.reputation} />}
        <ChevronDown
          aria-hidden
          size={14}
          className={cn("mg-fold-arrow ml-auto flex-none text-foreground", open && "rotate-180")}
        />
      </span>
      <Bar
        value={region.fraction ?? 0}
        color={full ? "var(--gold-fg)" : "var(--foreground)"}
        className="bg-white/25"
      />
    </button>
  )
}

function Level({ label, level }: { label: string; level: number }) {
  return (
    <span>
      {label} <b className="tabular font-semibold text-foreground">{level}</b>
    </span>
  )
}
