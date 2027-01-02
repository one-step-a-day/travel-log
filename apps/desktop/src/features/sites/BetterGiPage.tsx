// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import {
  CalendarClock,
  ExternalLink,
  FolderSearch,
  LoaderCircle,
  Play,
  RefreshCw,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Bar } from "@/components/Bar"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import {
  acknowledgeBetterGiRisk,
  useBetterGiRiskStore,
} from "@/features/bettergi/BetterGiRiskDialog"
import { text } from "@/i18n"
import { openSiteLink, toBackendError } from "@/lib/backend"
import {
  type BetterGiSetupProgress,
  bettergiChoose,
  bettergiEmbedAlive,
  bettergiEmbedBounds,
  bettergiEmbedDetach,
  bettergiEmbedOpen,
  onBetterGiSetup,
} from "@/lib/backend/bettergi"
import { formatNumber } from "@/lib/format"
import { BetterGiScheduleDialog } from "./BetterGiScheduleDialog"

const t = text.bettergi

function boundsOf(box: HTMLElement) {
  const rect = box.getBoundingClientRect()
  return {
    x: Math.round(rect.left) + 1,
    y: Math.round(rect.top) + 1,
    width: Math.max(1, Math.round(rect.width) - 2),
    height: Math.max(1, Math.round(rect.height) - 2),
  }
}

/** BetterGI's window embedded in the content area, with a browser link to its site. */
export function BetterGiPage() {
  const boxRef = useRef<HTMLDivElement>(null)
  const attachedRef = useRef(false)
  const attachId = useRef(0)
  const reattachTimer = useRef<number | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [closed, setClosed] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [setup, setSetup] = useState<BetterGiSetupProgress | null>(null)
  const told = useBetterGiRiskStore(s => s.told)

  useEffect(() => {
    let active = true
    let stop: (() => void) | undefined
    onBetterGiSetup(progress => {
      if (active) setSetup(progress)
    }).then(
      off => {
        if (active) stop = off
        else off()
      },
      () => {},
    )
    return () => {
      active = false
      stop?.()
    }
  }, [])

  const attach = useCallback(() => {
    const box = boxRef.current
    if (!box || !useBetterGiRiskStore.getState().told) return
    const id = ++attachId.current
    setError(null)
    setClosed(false)
    bettergiEmbedOpen(boundsOf(box))
      .then(() => {
        // The page may have closed while BetterGI's window was starting.
        if (id !== attachId.current) {
          void bettergiEmbedDetach().catch(() => {})
          return
        }
        attachedRef.current = true
        setClosed(false)
        setSetup(null)
      })
      .catch((e: unknown) => {
        if (id !== attachId.current) return
        attachedRef.current = false
        setSetup(null)
        setError(toBackendError(e).message)
      })
  }, [])

  const clearReattach = useCallback(() => {
    if (reattachTimer.current !== undefined) {
      window.clearTimeout(reattachTimer.current)
      reattachTimer.current = undefined
    }
  }, [])

  useEffect(() => {
    if (!told || scheduleOpen) return
    const box = boxRef.current
    if (!box) return
    let cancelled = false
    let frame = requestAnimationFrame(() => {
      if (!cancelled) attach()
    })
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!cancelled) void bettergiEmbedBounds(boundsOf(box)).catch(() => {})
      })
    })
    observer.observe(box)
    const timer = window.setInterval(() => {
      bettergiEmbedAlive()
        .then(alive => {
          if (cancelled) return
          if (alive) {
            // A task relaunch docks the fresh BetterGI back on its own.
            attachedRef.current = true
            setClosed(false)
            setError(null)
          } else if (attachedRef.current) {
            attachedRef.current = false
            setClosed(true)
          }
        })
        .catch(() => {})
    }, 2000)
    return () => {
      cancelled = true
      attachId.current += 1
      attachedRef.current = false
      clearReattach()
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.clearInterval(timer)
      void bettergiEmbedDetach().catch(() => {})
    }
  }, [attach, clearReattach, told, scheduleOpen])

  const openOfficial = () => {
    openSiteLink("bettergi").catch((e: unknown) => setError(toBackendError(e).message))
  }

  const openSchedule = () => {
    clearReattach()
    if (attachedRef.current) void bettergiEmbedDetach().catch(() => {})
    setScheduleOpen(true)
  }

  const closeSchedule = (saved = false) => {
    setScheduleOpen(false)
    clearReattach()
    if (!attachedRef.current) return
    if (!saved) {
      attach()
      return
    }
    // Keep BetterGI hidden while the saved toast is on screen, then dock it again.
    reattachTimer.current = window.setTimeout(() => {
      reattachTimer.current = undefined
      if (attachedRef.current) attach()
    }, 4500)
  }

  const downloadedMb = setup ? formatNumber(Math.round(setup.downloaded / 1_048_576)) : ""
  const totalMb = setup?.total ? formatNumber(Math.round(setup.total / 1_048_576)) : ""
  const percent =
    setup?.phase === "downloading" && setup.total
      ? Math.min(100, Math.round((setup.downloaded / setup.total) * 100))
      : null

  const choose = () => {
    bettergiChoose()
      .then(next => {
        if (next) attach()
      })
      .catch((e: unknown) => setError(toBackendError(e).message))
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 px-6 pt-6 pb-6">
      <PageHeader
        title={t.title}
        sub={t.subEmbedded}
        slot={
          <>
            <span className="self-center text-[12px] text-muted">{t.schedulePreHint}</span>
            <Button size="sm" variant="outline" onPress={openSchedule}>
              <CalendarClock aria-hidden size={15} />
              {t.schedule}
            </Button>
            <Button size="sm" variant="outline" onPress={openOfficial}>
              <ExternalLink aria-hidden size={15} />
              {t.openOfficial}
            </Button>
            <Button size="sm" variant="tertiary" onPress={attach}>
              <RefreshCw aria-hidden size={15} />
              {t.refresh}
            </Button>
          </>
        }
      />
      {told && (
        <div className="shrink-0">
          <Notice tone="warn" detail={t.riskShort} />
        </div>
      )}
      <div
        ref={boxRef}
        className="relative min-h-[200px] flex-1 overflow-hidden rounded-[12px] border border-border bg-surface"
      >
        {told && setup && (
          <div
            role="status"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-surface p-6 text-center"
          >
            <LoaderCircle
              aria-hidden
              className="size-5 animate-spin text-muted motion-reduce:animate-none"
            />
            <h2 className="text-[16px] font-semibold">{t.setupTitle}</h2>
            <p className="max-w-[480px] text-[12.5px] text-muted">
              {setup.phase === "downloading"
                ? t.setupDownloading(totalMb)
                : setup.phase === "verifying"
                  ? t.setupVerifying
                  : t.setupExtracting}
            </p>
            {setup.phase === "downloading" && (
              <div className="flex w-full max-w-[360px] flex-col gap-1.5">
                <Bar value={setup.total ? setup.downloaded / setup.total : 0} className="h-1.5" />
                <span className="tabular text-[12px] text-muted">
                  {percent !== null
                    ? t.setupProgress(downloadedMb, totalMb, percent)
                    : t.setupDownloaded(downloadedMb)}
                </span>
              </div>
            )}
          </div>
        )}
        {!told && (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
            <div className="w-full max-w-[560px]">
              <Notice tone="warn" title={t.riskTitle} detail={t.risk} />
            </div>
            <Button variant="primary" size="sm" onPress={acknowledgeBetterGiRisk}>
              {t.riskAcknowledge}
            </Button>
          </div>
        )}
        {told && closed && !error && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <h2 className="text-[16px] font-semibold">{t.closedTitle}</h2>
            <p className="max-w-[460px] text-[12.5px] text-muted">{t.closedBody}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="sm" onPress={attach}>
                <Play aria-hidden size={15} />
                {t.reopen}
              </Button>
              <Button variant="outline" size="sm" onPress={openOfficial}>
                <ExternalLink aria-hidden size={15} />
                {t.openOfficial}
              </Button>
            </div>
          </div>
        )}
        {told && error && (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
            <Notice tone="err" title={t.embedFailed} detail={error} />
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="sm" onPress={attach}>
                <RefreshCw aria-hidden size={15} />
                {t.reopen}
              </Button>
              <Button variant="outline" size="sm" onPress={choose}>
                <FolderSearch aria-hidden size={15} />
                {t.choose}
              </Button>
              <Button variant="outline" size="sm" onPress={openOfficial}>
                <ExternalLink aria-hidden size={15} />
                {t.openOfficial}
              </Button>
            </div>
          </div>
        )}
      </div>
      <BetterGiScheduleDialog open={scheduleOpen} onClose={closeSchedule} />
    </div>
  )
}
