// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ExternalLink, RefreshCw, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { text } from "@/i18n"
import {
  closeSiteView,
  openSiteLink,
  openSiteView,
  reloadSiteView,
  type SiteLink,
  setSiteViewBounds,
  toBackendError,
} from "@/lib/backend"

type Props = {
  site: SiteLink
  label: string
  onClose: () => void
}

const t = text.nav

function boundsOf(box: HTMLElement) {
  const rect = box.getBoundingClientRect()
  return {
    x: Math.round(rect.left) + 1,
    y: Math.round(rect.top) + 1,
    width: Math.max(1, Math.round(rect.width) - 2),
    height: Math.max(1, Math.round(rect.height) - 2),
  }
}

/** A side-menu site shown in an in-app child webview over the content area. */
export function SitePage({ site, label, onClose }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(
    () => () => {
      void closeSiteView().catch(() => {})
    },
    [],
  )

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let cancelled = false
    let frame = requestAnimationFrame(() => {
      openSiteView(site, boundsOf(box)).catch((e: unknown) => {
        if (!cancelled) setError(toBackendError(e).message)
      })
    })
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        void setSiteViewBounds(boundsOf(box)).catch(() => {})
      })
    })
    observer.observe(box)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      setError(null)
    }
  }, [site])

  const openInBrowser = () => {
    openSiteLink(site).catch((e: unknown) => setError(toBackendError(e).message))
  }

  const refresh = () => {
    setError(null)
    reloadSiteView().catch((e: unknown) => setError(toBackendError(e).message))
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 px-6 pt-6 pb-6">
      <PageHeader
        title={label}
        sub={t.opensInApp}
        slot={
          <>
            <Button size="sm" variant="outline" onPress={refresh}>
              <RefreshCw aria-hidden size={15} />
              {t.siteRefresh}
            </Button>
            <Button size="sm" variant="outline" onPress={openInBrowser}>
              <ExternalLink aria-hidden size={15} />
              {t.siteOpenInBrowser}
            </Button>
            <Button size="sm" variant="tertiary" onPress={onClose}>
              <X aria-hidden size={15} />
              {t.siteClose}
            </Button>
          </>
        }
      />
      {error && <Notice tone="err" title={t.siteOpenFailed} detail={error} />}
      <div
        ref={boxRef}
        className="relative min-h-[240px] flex-1 overflow-hidden rounded-[12px] border border-border bg-surface"
      />
    </div>
  )
}
