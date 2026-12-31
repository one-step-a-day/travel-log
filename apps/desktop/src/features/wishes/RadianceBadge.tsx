// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button, Popover } from "@heroui/react"
import { ChevronsRight, Sparkles, X } from "lucide-react"
import { useState } from "react"
import { GameIcon } from "@/components/GameIcon"
import { iconTone } from "@/components/RarityChip"
import { Tag } from "@/components/Tag"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDate } from "@/lib/format"
import { featuredChance, type Radiance, radianceChance, radianceLevel } from "./archivePresentation"
import { sayRadiance } from "./RadianceDialog"
import { RadianceMeter } from "./RadianceGauge"

const t = text.wishes.archive
const title = text.wishes.tags.radiance

/**
 * The character banner's Capturing Radiance on its card: the chance the next
 * 50/50 is won by it, after two arrows while a guarantee comes first, the
 * stronger in color the likelier. It opens the counter and what it hangs on.
 */
export function RadianceBadge({ value }: { value: Radiance | undefined }) {
  const [open, setOpen] = useState(false)
  const chance = value && radianceChance(value)
  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button
        size="sm"
        variant="ghost"
        className="pool-head-tag btn-own-bg"
        data-tone="fate"
        data-level={value && radianceLevel(value.trigger)}
        aria-label={value && chance ? t.badge(chance, value.guaranteed) : `${title} · ${t.pending}`}
      >
        <Sparkles aria-hidden size={13} />
        <span>{title}</span>
        {value?.guaranteed && <ChevronsRight aria-hidden size={12} className="opacity-70" />}
        <b>{chance ?? `· ${t.pending}`}</b>
      </Button>
      <Popover.Content
        placement="bottom end"
        offset={6}
        className="pop w-[304px] max-w-[calc(100vw-24px)] overflow-y-auto"
      >
        <Popover.Dialog aria-label={title} className="pop-pad text-[13px] outline-none">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{title}</h3>
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label={text.wishes.full.close}
              onPress={() => setOpen(false)}
            >
              <X aria-hidden size={14} />
            </Button>
          </div>
          {value ? <Counter value={value} /> : <p className="text-muted text-xs">{t.noRecords}</p>}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  )
}

/** What the badge opens: the counter in full, where Capturing Radiance can come next, and the five-stars to confirm. */
function Counter({ value }: { value: Radiance }) {
  return (
    <>
      <RadianceMeter value={value} />
      {value.startOpen && <p className="text-muted text-xs">{t.startNote}</p>}
      <Next value={value} />
      {value.values.length > 1 && value.open.length > 0 && <Open value={value} />}
      <p className="text-muted text-xs">{t.estimateNote}</p>
    </>
  )
}

/** The next five-star, and with a guarantee held the one after it: where Capturing Radiance can come. */
function Next({ value }: { value: Radiance }) {
  const { row, tags } = text.wishes
  const fifty = (
    <>
      <Tag className="justify-self-start">{row.small}</Tag>
      <span className="min-w-0">
        {tags.radianceShort}{" "}
        <b className="font-semibold text-(--fate-fg) tabular">{radianceChance(value)}</b>
        <span className="text-muted tabular">
          {" "}
          · {t.upRate} {featuredChance(value)}
        </span>
      </span>
    </>
  )
  return (
    <ol className="rad-next">
      {value.guaranteed && (
        <li>
          <span>{t.nextFive}</span>
          <Tag tone="accent" className="justify-self-start">
            {row.guaranteed}
          </Tag>
          <span className="min-w-0">
            {t.heldUp}
            <span className="text-muted"> · {t.heldCounter}</span>
          </span>
        </li>
      )}
      <li>
        <span>{value.guaranteed ? t.afterNext : t.nextFive}</span>
        {fifty}
      </li>
    </ol>
  )
}

/**
 * The five-stars the counter hangs on, each with the chance it was Capturing
 * Radiance, which the answer goes by and a long name never cuts, and the two
 * answers; one without an official record says why it has none.
 */
function Open({ value }: { value: Radiance }) {
  const { radianceAsk, tagNotes } = text.wishes
  const [busy, setBusy] = useState(false)
  const answer = (id: string, radiant: boolean) => {
    setBusy(true)
    void sayRadiance(id, radiant).finally(() => setBusy(false))
  }
  return (
    <div className="flex flex-col gap-1.5 border-(--separator) border-t pt-2">
      <p className="text-muted text-xs">
        {value.startOpen ? t.openNoteStart : t.openNote(value.values)}
      </p>
      {value.open.map(pull => (
        <div key={pull.id} className="flex items-center gap-1.5">
          <GameIcon
            icon={pull.icon}
            label={pull.name}
            className={cn("size-7 rounded-[6px] text-[11px]", iconTone(5))}
          />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="flex items-baseline gap-1.5">
              <span className="truncate">{pull.name}</span>
              <span className="flex-none text-(--fate-fg) text-[11px] tabular">
                {t.about(pull.maybe)}
              </span>
            </span>
            <span className="text-[11px] text-muted tabular">
              {pull.live ? tagNotes.locks.live : formatDate(pull.time)}
            </span>
          </span>
          {!pull.live && (
            <>
              <Button
                size="sm"
                variant="tertiary"
                isDisabled={busy}
                onPress={() => answer(pull.id, false)}
              >
                {radianceAsk.no}
              </Button>
              <Button
                size="sm"
                variant="tertiary"
                isDisabled={busy}
                onPress={() => answer(pull.id, true)}
              >
                {radianceAsk.yes}
              </Button>
            </>
          )}
        </div>
      ))}
    </div>
  )
}
