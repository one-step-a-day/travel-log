// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AlertDialog, Button } from "@heroui/react"
import { Notice } from "@/components/Notice"
import { text } from "@/i18n"
import { readStored, writeStored } from "@/lib/storage"

const t = text.bettergi
const KEY = "moongazer:bettergi:toldRisk"

export function betterGiRiskTold(): boolean {
  return readStored(KEY) !== null
}

export function acknowledgeBetterGiRisk() {
  writeStored(KEY, "yes")
}

/** The first-use risk notice for BetterGI's simulated input, shared by every entry point. */
export function BetterGiRiskDialog({
  open,
  onCancel,
  onConfirm,
}: {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog
      isOpen={open}
      onOpenChange={next => {
        if (!next) onCancel()
      }}
    >
      <AlertDialog.Backdrop>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="w-[500px] max-w-[calc(100vw-32px)]">
            <AlertDialog.Header>
              <AlertDialog.Icon status="warning" />
              <AlertDialog.Heading>{t.riskTitle}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="text-[13px]">
              <Notice tone="warn" detail={t.risk} />
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="tertiary" onPress={onCancel}>
                {text.confirmDelete.cancel}
              </Button>
              <Button variant="primary" onPress={onConfirm}>
                {t.riskAcknowledge}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}
