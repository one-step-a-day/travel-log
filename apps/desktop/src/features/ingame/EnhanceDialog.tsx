// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AlertDialog, Button } from "@heroui/react"
import { useEffect, useState } from "react"
import { Notice } from "@/components/Notice"
import { Tag, type TagTone } from "@/components/Tag"
import { upgradesLeft } from "@/domain/artifactValue"
import { characterData, pieceName } from "@/domain/names"
import { text } from "@/i18n"
import {
  type EnhanceFailure,
  onEnhanceFinished,
  onEnhanceNow,
  onEnhanceStep,
} from "@/lib/backend/ingame"
import { formatNumber } from "@/lib/format"
import { readStored, writeStored } from "@/lib/storage"
import { useCurrentAccount } from "@/stores/accountStore"
import { useElevationStore } from "@/stores/elevationStore"
import { type EnhanceJob, useEnhanceStore } from "@/stores/enhanceStore"
import { TOLD_KEY } from "./IngameDialog"

const t = text.ingame.enhance
const shared = text.ingame.lock
const FAILURES: Record<string, string> = {
  ...shared.failures,
  ...(t.failures satisfies Record<EnhanceFailure, string>),
}
const MORA = "Mora"
const TONES: Record<keyof typeof t.outcomes, TagTone> = {
  top: "ok",
  stopped: "warn",
  left: "default",
}

/** Asks before levelling a character's artifacts in the game; then its progress and how it ended. */
export function EnhanceDialog() {
  const asked = useEnhanceStore(s => s.asked)
  const running = useEnhanceStore(s => s.running)
  const now = useEnhanceStore(s => s.now)
  const judging = useEnhanceStore(s => s.judging)
  const used = useEnhanceStore(s => s.used)
  const finished = useEnhanceStore(s => s.finished)
  const startError = useEnhanceStore(s => s.startError)
  const elevation = useElevationStore(s => s.status)
  const elevationBusy = useElevationStore(s => s.busy)
  const elevationError = useElevationStore(s => s.error)
  const { account } = useCurrentAccount()
  const [told, setTold] = useState(() => readStored(TOLD_KEY) !== null)
  useEffect(() => {
    const store = useEnhanceStore.getState()
    const listening = [
      onEnhanceNow(store.noteNow),
      onEnhanceStep(store.noteStep),
      onEnhanceFinished(store.noteFinished),
    ]
    return () => {
      for (const each of listening) void each.then(stop => stop())
    }
  }, [])
  if (!asked) return null
  const total = asked.pieces.length
  const at = asked.pieces.findIndex(({ artifact }) => artifact.guid === now)
  const elevated = elevation?.elevated === true
  const store = useEnhanceStore.getState()
  const changed = account?.artifacts.find(({ guid }) => guid === finished?.changed)
  const other = account?.artifacts.find(({ guid }) => guid === finished?.other)
  const after = account?.materials.get(MORA)
  const mora = asked.mora !== undefined && after !== undefined ? asked.mora - after : 0
  // "unstaged" asks the player to activate it: not said to be on then.
  const nextTierOn = finished?.nextTierOn === true && finished.failure !== "unstaged"
  let outcome: { tone: "ok" | "err"; title: string } | null = null
  if (finished) {
    const { failure } = finished
    outcome =
      failure === null
        ? { tone: "ok", title: t.doneAll(total) }
        : { tone: "err", title: FAILURES[failure] ?? failure }
  } else if (startError) {
    const known =
      startError.kind === "unlocked"
        ? t.unlocked(startError.message)
        : startError.kind === "notRead"
          ? t.notRead(startError.message)
          : shared.startErrors[startError.kind]
    outcome = {
      tone: "err",
      title: known ?? text.withReason(shared.startFailed, startError.message),
    }
  }
  return (
    <AlertDialog
      isOpen
      onOpenChange={next => {
        if (!next) store.close()
      }}
    >
      <AlertDialog.Backdrop isKeyboardDismissDisabled={running}>
        <AlertDialog.Container>
          <AlertDialog.Dialog aria-busy={running || undefined}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="warning" />
              <AlertDialog.Heading>
                {t.title(characterData(asked.character).name, total)}
              </AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex flex-col gap-3 text-[13px]">
              {running ? (
                <div className="flex flex-col gap-1">
                  <span className="tabular">{t.running(Math.max(at, 0) + 1, total)}</span>
                  <Pieces job={asked} only={now} />
                  <span className="tabular">{t.used(formatNumber(used))}</span>
                  {judging && <span>{t.judging}</span>}
                  <span className="text-muted">{shared.runningHint}</span>
                </div>
              ) : outcome ? (
                <>
                  <Notice tone={outcome.tone} title={outcome.title} />
                  {finished && (
                    <>
                      <Pieces job={asked} />
                      {(used > 0 || mora > 0) && (
                        <p className="tabular">
                          {mora > 0
                            ? t.spentMora(formatNumber(used), formatNumber(mora))
                            : t.spent(formatNumber(used))}
                        </p>
                      )}
                    </>
                  )}
                  {finished?.pending && <Notice tone="warn" detail={t.pending} />}
                  {finished?.unread && <Notice tone="warn" detail={t.unread} />}
                  {(nextTierOn || finished?.fiveStarsOff) && (
                    <Notice
                      tone="info"
                      detail={t.settingsChanged(nextTierOn, finished?.fiveStarsOff === true)}
                    />
                  )}
                  {finished?.nextTierOn === false && finished.failure !== "notTurnedOn" && (
                    <Notice tone="warn" detail={t.nextTierClicked} />
                  )}
                  {finished?.fiveStarsOff === false && finished.failure !== "notTurnedOff" && (
                    <Notice tone="warn" detail={t.fiveStarsClicked} />
                  )}
                  {finished?.other != null && (
                    <Notice
                      tone="warn"
                      detail={other ? t.other(pieceName(other)) : t.otherUnknown}
                    />
                  )}
                  {finished?.unsure && (
                    <Notice
                      tone="warn"
                      detail={
                        changed
                          ? (finished.star ? shared.changedStar : shared.changed)(
                              pieceName(changed),
                            )
                          : shared.changedUnknown
                      }
                    />
                  )}
                </>
              ) : (
                <div className="flex flex-col gap-2">
                  {!told && (
                    <div className="mb-2">
                      <Notice tone="warn" detail={shared.risk} />
                    </div>
                  )}
                  <p className="text-(--warn)">{t.cost}</p>
                  <span>{shared.before}</span>
                  <ol className="list-decimal space-y-1 pl-4 text-muted">
                    {t.steps.map(step => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  {!elevated && <p className="text-(--warn)">{shared.needElevation}</p>}
                  {!elevated && elevationError?.on === null && (
                    <p className="select-text text-(--err)">
                      {elevationError.kind === "declined"
                        ? text.ingame.settings.restartDeclined
                        : text.withReason(
                            text.ingame.settings.restartFailed,
                            elevationError.message,
                          )}
                    </p>
                  )}
                </div>
              )}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              {running ? (
                <Button variant="danger" onPress={() => void store.stop()}>
                  {shared.stop}
                </Button>
              ) : outcome ? (
                <Button variant="primary" onPress={store.close}>
                  {shared.close}
                </Button>
              ) : (
                <>
                  <Button variant="tertiary" onPress={store.close}>
                    {shared.cancel}
                  </Button>
                  <Button
                    variant="primary"
                    isDisabled={!elevated && (elevationBusy || elevation?.available === false)}
                    onPress={() => {
                      if (!told) {
                        writeStored(TOLD_KEY, "yes")
                        setTold(true)
                      }
                      if (elevated) void store.start()
                      else void useElevationStore.getState().restart()
                    }}
                  >
                    {!told ? shared.acknowledge : elevated ? shared.start : shared.restart}
                  </Button>
                </>
              )}
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

/** The job's pieces with how far each came; with `only`, that one alone and no word on its end. */
function Pieces({ job, only }: { job: EnhanceJob; only?: string | null }) {
  const levelled = useEnhanceStore(s => s.levelled)
  const stopped = useEnhanceStore(s => s.stopped)
  const toSettle = useEnhanceStore(s => s.toSettle)
  const settled = useEnhanceStore(s => s.settled)
  const shown = job.pieces.filter(({ artifact }) => only === undefined || artifact.guid === only)
  return (
    <ul className="flex max-h-[240px] flex-col gap-1.5 overflow-y-auto">
      {shown.map(({ artifact }) => {
        const { guid } = artifact
        const latest = levelled[guid] ?? artifact
        const outcome =
          upgradesLeft(latest) === 0 ? "top" : stopped.includes(guid) ? "stopped" : "left"
        const mark =
          settled[guid] ?? (toSettle.some(each => each.guid === guid) ? "checking" : undefined)
        return (
          <li key={guid} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="min-w-0 truncate">{pieceName(artifact)}</span>
            <span className="tabular text-muted">{t.levels(artifact.level, latest.level)}</span>
            {only === undefined && <Tag tone={TONES[outcome]}>{t.outcomes[outcome]}</Tag>}
            {only === undefined && outcome === "stopped" && mark && (
              <span className="text-[12px] text-muted">{t.settled[mark]}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
