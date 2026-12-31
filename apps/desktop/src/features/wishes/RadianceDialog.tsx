// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AlertDialog, Button, toast } from "@heroui/react"
import { useEffect, useState } from "react"
import { text } from "@/i18n"
import { toBackendError } from "@/lib/backend"
import { formatDateTime } from "@/lib/format"
import { useWishStore } from "@/stores/wishStore"
import { type RadianceAsk, useWishViewsStore } from "@/stores/wishViewsStore"

const t = text.wishes
const RADIANT = { mark: true, unmark: false, restore: null } as const
const TITLES = {
  mark: t.full.markRadiance,
  unmark: t.full.markWon,
  restore: t.full.restoreRadiance,
  confirm: t.radianceAsk.openTitle,
} as const

/** What is asked: of one the records leave open, which it was; of the others, whether to change it. */
function question(ask: RadianceAsk) {
  const date = formatDateTime(ask.time)
  return ask.edit === "confirm"
    ? t.radianceAsk.open(ask.name, date, ask.maybe ?? 0)
    : t.radianceAsk[ask.edit](ask.name, date)
}

function failed(reason: string) {
  toast(t.full.markFailed, { description: reason, variant: "danger", timeout: 0 })
}

/** Sets the user's word on the record `id`, and says so when it did not take; settles either way. */
export function sayRadiance(id: string, radiant: boolean | null) {
  return useWishStore
    .getState()
    .markRadiance(id, radiant)
    .then(
      took => {
        if (!took) failed(t.full.markGone)
      },
      (error: unknown) => failed(toBackendError(error).message),
    )
}

/**
 * Asks before a five-star's Capturing Radiance is changed, from the full
 * records or a pool card; of one the records leave open, asks which it was.
 */
export function RadianceDialog() {
  const ask = useWishViewsStore(s => s.radianceAsk)
  const [busy, setBusy] = useState(false)
  // The last one stays drawn while the dialog fades out.
  const [shown, setShown] = useState(ask)
  if (ask && ask !== shown) setShown(ask)
  const close = () => useWishViewsStore.getState().askRadiance(null)
  // A question left open goes with the view: the next may be of another account.
  useEffect(() => {
    return () => useWishViewsStore.getState().askRadiance(null)
  }, [])
  const answer = (radiant: boolean | null) => {
    if (!ask) return
    setBusy(true)
    void sayRadiance(ask.id, radiant).finally(() => {
      close()
      setBusy(false)
    })
  }
  return (
    <AlertDialog
      isOpen={ask !== null}
      onOpenChange={open => {
        if (!open && !busy) close()
      }}
    >
      <AlertDialog.Backdrop isKeyboardDismissDisabled={busy}>
        <AlertDialog.Container>
          <AlertDialog.Dialog aria-busy={busy || undefined}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="accent" />
              <AlertDialog.Heading>{shown && TITLES[shown.edit]}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex flex-col gap-1 text-[13px]">
              {shown && (
                <>
                  <p>{question(shown)}</p>
                  <p className="text-muted">{t.radianceAsk.note}</p>
                </>
              )}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button autoFocus variant="tertiary" isDisabled={busy} onPress={close}>
                {t.radianceAsk.cancel}
              </Button>
              {shown?.edit === "confirm" ? (
                <>
                  <Button variant="tertiary" isDisabled={busy} onPress={() => answer(false)}>
                    {t.radianceAsk.no}
                  </Button>
                  <Button variant="primary" isDisabled={busy} onPress={() => answer(true)}>
                    {t.radianceAsk.yes}
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  isDisabled={busy}
                  onPress={() => ask && ask.edit !== "confirm" && answer(RADIANT[ask.edit])}
                >
                  {t.radianceAsk.confirm}
                </Button>
              )}
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}
