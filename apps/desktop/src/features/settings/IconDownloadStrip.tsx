// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Download } from "lucide-react"
import { Bar } from "@/components/Bar"
import { text } from "@/i18n"
import type { IconPrefetch } from "@/lib/backend"
import { formatNumber } from "@/lib/format"
import { useIconStore } from "@/stores/iconStore"

/** The strip's look: what is downloading, how far it is, and the share done. */
export function IconDownloadBar({ progress }: { progress: IconPrefetch }) {
  const ratio = progress.total > 0 ? progress.done / progress.total : 0
  return (
    <div
      role="status"
      className="glass flex flex-none items-center gap-2.5 border-border border-b bg-surface px-3.5 py-1.5 text-[12px] [--glass-shadow:none]"
    >
      <Download aria-hidden className="size-3.5 flex-none text-(--info)" />
      <span className="flex-none text-muted tabular-nums">
        {text.settings.iconsProgress(formatNumber(progress.done), formatNumber(progress.total))}
      </span>
      <Bar value={ratio} className="h-1 min-w-16 max-w-60 flex-1" />
      <span className="flex-none text-muted tabular-nums">{Math.floor(ratio * 100)}%</span>
    </div>
  )
}

/**
 * Under the title bar while icons are downloaded ahead of time, so a page
 * still missing icons is not taken for a fault.
 */
export function IconDownloadStrip() {
  const prefetch = useIconStore(s => s.prefetch)
  const progress = useIconStore(s => s.progress)
  if (!prefetch || !progress?.running || progress.total <= 0) return null
  return <IconDownloadBar progress={progress} />
}
