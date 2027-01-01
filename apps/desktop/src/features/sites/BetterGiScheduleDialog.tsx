// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AlertDialog, Button, toast } from "@heroui/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CheckboxField } from "@/components/CheckboxField"
import { Notice } from "@/components/Notice"
import { Switch } from "@/components/Switch"
import {
  acknowledgeBetterGiRisk,
  BetterGiRiskDialog,
  useBetterGiRiskStore,
} from "@/features/bettergi/BetterGiRiskDialog"
import { scheduleCountdownLines } from "@/features/bettergi/scheduleCountdown"
import { text } from "@/i18n"
import { toBackendError } from "@/lib/backend"
import {
  type BetterGiSchedule,
  bettergiScheduleGet,
  bettergiScheduleSave,
  bettergiStatus,
} from "@/lib/backend/bettergi"
import { type Elevation, getElevation } from "@/lib/backend/elevation"

const t = text.bettergi
const TIME =
  "mg-field h-8 w-[104px] rounded-[8px] border bg-(--field-background) px-2 text-[13px] text-foreground tabular outline-none disabled:opacity-50"

function validTime(value: string) {
  return /^\d{2}:\d{2}$/.test(value)
}

export function BetterGiScheduleDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: (saved?: boolean) => void
}) {
  const [config, setConfig] = useState<BetterGiSchedule | null>(null)
  const [groups, setGroups] = useState<string[]>([])
  const [oneDragons, setOneDragons] = useState<string[]>([])
  const [elevation, setElevation] = useState<Elevation | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [askRisk, setAskRisk] = useState(false)
  const told = useBetterGiRiskStore(s => s.told)
  const request = useRef(0)

  const load = useCallback(() => {
    const id = ++request.current
    setLoading(true)
    setError(null)
    setConfig(null)
    Promise.all([
      bettergiScheduleGet(),
      bettergiStatus().catch(() => null),
      getElevation().catch(() => null),
    ])
      .then(([schedule, status, admin]) => {
        if (request.current !== id) return
        setConfig(schedule)
        setGroups(status?.groups ?? [])
        setOneDragons(status?.oneDragon ?? [])
        setElevation(admin)
      })
      .catch((e: unknown) => {
        if (request.current === id) setError(toBackendError(e).message)
      })
      .finally(() => {
        if (request.current === id) setLoading(false)
      })
  }, [])

  useEffect(() => {
    if (open) load()
    else request.current += 1
  }, [open, load])

  const allGroups = useMemo(() => {
    if (!config) return groups
    return Array.from(new Set([...groups, ...config.groups]))
  }, [groups, config])

  const allOneDragons = useMemo(() => {
    if (!config) return oneDragons
    return Array.from(new Set([...oneDragons, ...(config.oneDragon ? [config.oneDragon] : [])]))
  }, [oneDragons, config])

  const update = (patch: Partial<BetterGiSchedule>) =>
    setConfig(prev => (prev ? { ...prev, ...patch } : prev))

  const toggleGroup = (name: string, checked: boolean) =>
    setConfig(prev => {
      if (!prev) return prev
      const next = checked
        ? prev.groups.includes(name)
          ? prev.groups
          : [...prev.groups, name]
        : prev.groups.filter(group => group !== name)
      return { ...prev, groups: next }
    })

  const toggleOneDragon = (name: string, checked: boolean) =>
    setConfig(prev => {
      if (!prev) return prev
      return {
        ...prev,
        oneDragon: checked ? name : prev.oneDragon === name ? null : prev.oneDragon,
      }
    })

  const needsGrant = config !== null && (config.launchEnabled || config.shutdownEnabled)
  const grantNeeded = needsGrant && elevation !== null && !(elevation.grant?.protected ?? false)
  const canSave =
    config !== null &&
    !saving &&
    !grantNeeded &&
    (!config.launchEnabled || validTime(config.launchTime)) &&
    (!config.shutdownEnabled || validTime(config.shutdownTime))

  const applySave = async (draft: BetterGiSchedule) => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const saved = await bettergiScheduleSave({
        ...draft,
        riskAccepted: draft.riskAccepted || useBetterGiRiskStore.getState().told,
      })
      setConfig(saved)
      const countdown = scheduleCountdownLines(saved)
      toast(t.scheduleSaved, {
        description: countdown.length > 0 ? countdown.join(t.scheduleListSeparator) : undefined,
        timeout: 6000,
        variant: "success",
      })
      onClose(true)
    } catch (e: unknown) {
      const why = toBackendError(e).message
      setError(
        `${t.scheduleSaveFailed}: ${
          why.includes("administrator rights are required")
            ? t.scheduleNeedsAdmin
            : why.includes("Always run as administrator")
              ? t.scheduleNeedsGrant
              : why
        }`,
      )
    } finally {
      setSaving(false)
    }
  }

  const save = () => {
    if (!config || saving) return
    if (config.launchEnabled && !config.riskAccepted && !told) {
      setAskRisk(true)
      return
    }
    void applySave(config)
  }

  const confirmRisk = () => {
    acknowledgeBetterGiRisk()
    setAskRisk(false)
    if (!config) return
    const next = { ...config, riskAccepted: true }
    setConfig(next)
    void applySave(next)
  }

  const close = () => {
    if (!saving) onClose()
  }

  return (
    <>
      <AlertDialog
        isOpen={open}
        onOpenChange={next => {
          if (!next) close()
        }}
      >
        <AlertDialog.Backdrop isDismissable={!saving} isKeyboardDismissDisabled={saving}>
          <AlertDialog.Container>
            <AlertDialog.Dialog className="w-[540px] max-w-[calc(100vw-32px)]">
              <AlertDialog.Header>
                <AlertDialog.Heading>{t.scheduleTitle}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto text-[13px]">
                {loading && <p className="py-8 text-center text-muted">{t.scheduleLoading}</p>}
                {!loading && error && !config && (
                  <Notice tone="err" title={t.scheduleLoadFailed} detail={error} />
                )}
                {!loading && config && (
                  <>
                    <p className="text-[12px] text-muted">{t.scheduleHint}</p>
                    {grantNeeded && <Notice tone="warn" detail={t.scheduleNeedsGrant} />}
                    <section className="flex flex-col gap-2.5 rounded-[12px] border border-border bg-surface-secondary p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-normal text-[13px]">{t.scheduleLaunch}</div>
                          <div className="text-[12px] text-muted">{t.scheduleLaunchHint}</div>
                        </div>
                        <Switch
                          checked={config.launchEnabled}
                          label={t.scheduleLaunch}
                          disabled={saving}
                          onChange={launchEnabled => update({ launchEnabled })}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-muted">{t.scheduleTime}</span>
                        <input
                          type="time"
                          step={60}
                          value={config.launchTime}
                          disabled={!config.launchEnabled || saving}
                          aria-label={t.scheduleTime}
                          onChange={e => update({ launchTime: e.currentTarget.value })}
                          className={TIME}
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[12px] text-muted">{t.scheduleGroups}</span>
                        {allGroups.length === 0 ? (
                          <span className="text-[12px] text-muted">{t.scheduleNoGroups}</span>
                        ) : (
                          <div className="flex max-h-[164px] flex-wrap gap-1.5 overflow-y-auto">
                            {allGroups.map(name => (
                              <CheckboxField
                                key={name}
                                size="s"
                                label={name}
                                order={
                                  config.groups.includes(name)
                                    ? config.groups.indexOf(name) + (config.oneDragon ? 2 : 1)
                                    : undefined
                                }
                                checked={config.groups.includes(name)}
                                disabled={saving}
                                onChange={checked => toggleGroup(name, checked)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[12px] text-muted">{t.scheduleOneDragon}</span>
                        {allOneDragons.length === 0 ? (
                          <span className="text-[12px] text-muted">{t.scheduleNoOneDragon}</span>
                        ) : (
                          <div className="flex max-h-[100px] flex-wrap gap-1.5 overflow-y-auto">
                            {allOneDragons.map(name => (
                              <CheckboxField
                                key={name}
                                size="s"
                                label={name}
                                order={config.oneDragon === name ? 1 : undefined}
                                checked={config.oneDragon === name}
                                disabled={saving}
                                onChange={checked => toggleOneDragon(name, checked)}
                              />
                            ))}
                          </div>
                        )}
                        <span className="text-[12px] text-muted">{t.scheduleSequenceHint}</span>
                        <span className="text-[12px] text-muted">{t.scheduleOrderHint}</span>
                      </div>
                    </section>
                    <section className="flex flex-col gap-2.5 rounded-[12px] border border-border bg-surface-secondary p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-normal text-[13px]">{t.scheduleShutdown}</div>
                        <Switch
                          checked={config.shutdownEnabled}
                          label={t.scheduleShutdown}
                          disabled={saving}
                          onChange={shutdownEnabled => update({ shutdownEnabled })}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-muted">{t.scheduleShutdownTime}</span>
                        <input
                          type="time"
                          step={60}
                          value={config.shutdownTime}
                          disabled={!config.shutdownEnabled || saving}
                          aria-label={t.scheduleShutdownTime}
                          onChange={e => update({ shutdownTime: e.currentTarget.value })}
                          className={TIME}
                        />
                      </div>
                      <p className="text-[12px] text-muted">{t.scheduleShutdownHint}</p>
                    </section>
                    <p className="text-[12px] text-muted">{t.scheduleWindowsHint}</p>
                    {error && <Notice tone="err" detail={error} />}
                  </>
                )}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                {!loading && !config && (
                  <Button variant="outline" onPress={load}>
                    {t.scheduleRetry}
                  </Button>
                )}
                <Button variant="tertiary" isDisabled={saving} onPress={close}>
                  {text.confirmDelete.cancel}
                </Button>
                {config && (
                  <Button variant="primary" isDisabled={!canSave} onPress={save}>
                    {saving ? t.scheduleSaving : t.scheduleSave}
                  </Button>
                )}
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
      <BetterGiRiskDialog
        open={askRisk}
        onCancel={() => setAskRisk(false)}
        onConfirm={confirmRisk}
      />
    </>
  )
}
