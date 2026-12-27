// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { AlertDialog, Button, toast } from "@heroui/react"
import { Download, FolderOpen } from "lucide-react"
import { useState } from "react"
import { Notice } from "@/components/Notice"
import { formatFileSize } from "@/domain/gallery"
import { text } from "@/i18n"
import { toBackendError } from "@/lib/backend"
import {
  type GalleryIndex,
  type GalleryItem,
  type GalleryState,
  galleryOriginalUrl,
  gallerySaveOriginal,
  galleryThumbUrl,
} from "@/lib/backend/gallery"
import { cn } from "@/lib/cn"

const t = text.gallery

type Props = {
  item: GalleryItem | undefined
  index: GalleryIndex
  library: GalleryState | null
  onClose: () => void
  onConnect: () => void
}

/** One icon's picture, its facts and the button that saves its original file. */
export function GalleryDetail({ item, index, library, onClose, onConnect }: Props) {
  // The last one stays rendered while the dialog fades out.
  const [shown, setShown] = useState(item)
  if (item && item.id !== shown?.id) setShown(item)
  return (
    <AlertDialog
      isOpen={item !== undefined}
      onOpenChange={open => {
        if (!open) onClose()
      }}
    >
      <AlertDialog.Backdrop isDismissable isKeyboardDismissDisabled={false}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="w-[720px] max-w-full">
            {shown && (
              <Detail
                key={shown.id}
                item={shown}
                index={index}
                library={library}
                onConnect={onConnect}
              />
            )}
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

function saveErrorText(error: unknown) {
  const failed = toBackendError(error)
  switch (failed.kind) {
    case "notConnected":
      return t.notConnected
    case "missingOriginal":
      return t.missingOriginal
    case "sameFile":
      return t.sameFile
    default:
      return failed.message
  }
}

type DetailProps = {
  item: GalleryItem
  index: GalleryIndex
  library: GalleryState | null
  onConnect: () => void
}

function Detail({ item, index, library, onConnect }: DetailProps) {
  const connected = library?.connected === true
  // A missing original falls back to the bundled thumbnail.
  const [originalFailed, setOriginalFailed] = useState(false)
  const original = connected && !originalFailed
  const src = original
    ? galleryOriginalUrl(index.rev, item.id)
    : galleryThumbUrl(index.rev, item.id)
  const [saving, setSaving] = useState(false)
  const download = async () => {
    setSaving(true)
    try {
      const saved = await gallerySaveOriginal(item.id)
      if (saved) toast(t.saved, { description: saved.path, variant: "success" })
    } catch (error: unknown) {
      toast(t.saveFailed, {
        description: saveErrorText(error),
        variant: "danger",
        timeout: 0,
      })
    } finally {
      setSaving(false)
    }
  }
  const meta: { label: string; value: string }[] = []
  const add = (label: string, value: string) => {
    if (value !== "") meta.push({ label, value })
  }
  add(t.fields.category, index.categories[item.category] ?? "")
  add(t.fields.sub, item.sub)
  add(t.fields.kind, item.kind)
  add(t.fields.region, item.region)
  add(t.fields.rarity, item.rarity)
  add(t.fields.source, index.sources[item.source] ?? "")
  meta.push({ label: t.fields.bg, value: item.bg ? t.bgYes : t.bgNo })
  meta.push({ label: t.fields.size, value: `${item.width} × ${item.height}` })
  meta.push({ label: t.fields.bytes, value: formatFileSize(item.bytes) })
  add(t.fields.gameId, item.gameId)
  add(t.fields.iconName, item.iconName)
  meta.push({ label: t.fields.path, value: item.path })
  return (
    <>
      <AlertDialog.Header>
        <AlertDialog.Heading className="min-w-0 [overflow-wrap:anywhere]">
          {item.name}
        </AlertDialog.Heading>
      </AlertDialog.Header>
      <AlertDialog.Body className="flex flex-col gap-4 text-[13px]">
        <div className="flex flex-wrap items-start gap-4">
          <div
            className={cn(
              "flex flex-none items-center justify-center rounded-[12px] border border-border bg-(--surface-secondary)",
              original ? "size-[240px] p-2" : "size-[184px] p-4",
            )}
          >
            <img
              src={src}
              alt={item.name}
              draggable={false}
              onError={() => {
                if (original) setOriginalFailed(true)
              }}
              className="gallery-pic max-h-full max-w-full object-contain"
            />
          </div>
          <dl className="grid min-w-[220px] flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
            {meta.map(row => (
              <div key={row.label} className="contents">
                <dt className="text-muted">{row.label}</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {!connected && (
          <Notice
            tone="info"
            title={t.needLibraryTitle}
            detail={t.needLibraryDetail}
            actions={
              <Button size="sm" variant="tertiary" onPress={onConnect}>
                <FolderOpen aria-hidden size={14} />
                {t.connect}
              </Button>
            }
          />
        )}
      </AlertDialog.Body>
      <AlertDialog.Footer>
        <Button slot="close" variant="tertiary">
          {t.close}
        </Button>
        <Button variant="primary" isDisabled={!connected || saving} onPress={() => void download()}>
          <Download aria-hidden size={15} />
          {saving ? t.saving : t.downloadOriginal}
        </Button>
      </AlertDialog.Footer>
    </>
  )
}
