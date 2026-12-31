// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { PencilLine } from "lucide-react"
import { useState } from "react"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import type { ShownParty } from "@/domain/gearParties"
import { partyPresetOf } from "@/domain/gearPartyPresets"
import { text } from "@/i18n"
import { changeParty, DRAFT, partyName, presetName } from "./parties"

const t = text.gear.party

/** The party's name, which can be changed, and whose party it is. */
export function PartyTitle({ party, onDelete }: { party: ShownParty; onDelete: () => void }) {
  const [name, setName] = useState<string | null>(null)
  /** Whether the field was left by a key, for the button in its place to take the focus. */
  const [byKey, setByKey] = useState(false)
  const isSaved = party.slot === undefined && party !== DRAFT
  const preset = party.from && partyPresetOf(party.from.team)
  const finish = () => {
    setName(null)
    if (name !== null && name.trim() !== party.name) changeParty(party, { name: name.trim() })
  }
  if (name !== null) {
    return (
      <input
        // biome-ignore lint/a11y/noAutofocus: it takes the place of the button just pressed
        autoFocus
        aria-label={t.name}
        value={name}
        placeholder={partyName({ ...party, name: "" })}
        maxLength={40}
        onChange={e => setName(e.currentTarget.value)}
        onBlur={finish}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key !== "Enter" && e.key !== "Escape") return
          setByKey(true)
          if (e.key === "Enter") finish()
          else setName(null)
        }}
        className="mg-field h-8 w-[220px] rounded-[8px] border bg-(--field-background) px-2.5 text-[14px] text-foreground outline-none placeholder:text-muted"
      />
    )
  }
  return (
    <>
      <h2 className="min-w-0 truncate font-semibold text-[16px]">{partyName(party)}</h2>
      {party !== DRAFT && (
        <Button
          variant="ghost"
          isIconOnly
          aria-label={t.rename}
          autoFocus={byKey}
          onPress={() => {
            setByKey(false)
            setName(party.name)
          }}
          className="btn-s min-w-0 text-muted hover:text-foreground"
        >
          <PencilLine aria-hidden className="size-3.5" />
        </Button>
      )}
      {party !== DRAFT && <Tag>{isSaved ? t.saved : t.inGame}</Tag>}
      {preset && (
        <Tip content={t.recommended.from(presetName(preset))} className="flex">
          <Tag tone="accent">{t.recommended.tag}</Tag>
        </Tip>
      )}
      {isSaved && (
        <Button variant="tertiary" className="btn-s" onPress={onDelete}>
          {t.delete}
        </Button>
      )}
    </>
  )
}
