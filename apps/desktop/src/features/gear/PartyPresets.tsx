// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { Check, ChevronDown, Users, X } from "lucide-react"
import { useEffect, useMemo } from "react"
import { EmptyLine } from "@/components/EmptyState"
import { CARD_CLICK } from "@/components/Panel"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import type { ShownParty } from "@/domain/gearParties"
import { partyPresets } from "@/domain/gearPartyPresets"
import { type ListedPreset, listedPresets, ownedOf, wantedChoices } from "@/domain/gearPartySeats"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { useSubpageScroll } from "@/lib/useSubpageScroll"
import { useGearViewStore } from "@/stores/gearViewStore"
import type { GearProps } from "@/stores/useSolo"
import { useGearKeys } from "./CharacterTab"
import { Face } from "./Face"
import { MemberPicker } from "./MemberPicker"
import { PartyPresetDetail } from "./PartyPresetDetail"
import { isMadeOf, presetName } from "./parties"
import { byLead } from "./presetView"
import { SeatFace, seatName } from "./SeatFace"

const t = text.gear.party.recommended

type Props = Pick<GearProps, "account" | "gear"> & {
  /** The player's parties, to show the one already made of a recommended party. */
  saved: readonly ShownParty[]
}

/**
 * The recommended parties the account has someone to lead, by who leads them and each as it can be
 * filled; or the one of them opened.
 */
export function PartyPresets({ account, gear, saved }: Props) {
  const keys = useGearKeys(account, gear)
  const owned = useMemo(
    () => ownedOf(account.characters.filter(({ key }) => keys.includes(key))),
    [account, keys],
  )
  // Other parties come with other builds: `gear` is another object by then.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  const presets = useMemo(() => partyPresets(), [gear])
  const candidates = useMemo(() => wantedChoices(presets, owned, keys), [presets, owned, keys])
  const chosen = useGearViewStore(s => s.wanted)
  const wanted = chosen !== null && candidates.includes(chosen) ? chosen : undefined
  const listed = useMemo(() => listedPresets(presets, owned, wanted), [presets, owned, wanted])
  const groups = useMemo(() => byLead(listed), [listed])
  const openedId = useGearViewStore(s => s.preset)
  const opened = listed.find(({ preset }) => preset.id === openedId)
  useEffect(() => {
    // One no longer listed is not to open by itself once it is listed again.
    if (openedId !== null && !opened) useGearViewStore.getState().setPreset(null)
  }, [openedId, opened])
  useSubpageScroll("gear", opened?.preset.id)
  if (opened) {
    return (
      <PartyPresetDetail
        key={opened.preset.id}
        {...opened}
        account={account}
        gear={gear}
        keys={keys}
        owned={owned}
        wanted={wanted}
        saved={saved}
      />
    )
  }
  const whole = listed.filter(({ missing }) => missing === 0).length
  return (
    <>
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <h2 className="font-semibold text-[16px]">{t.title}</h2>
        {listed.length > 0 && (
          <span className="tabular text-[12px] text-muted">{t.count(whole, listed.length)}</span>
        )}
        {candidates.length > 0 && <Wanted candidates={candidates} wanted={wanted} />}
      </div>
      {listed.length === 0 ? (
        <EmptyLine>{t.none}</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-2">
          {groups.map(({ lead, parties }) => (
            <li
              key={lead}
              className="glass-inset flex min-w-0 gap-3 soft-12 bg-surface-secondary py-2 pr-2 pl-3"
            >
              <Lead characterKey={lead} />
              <ul className="grid min-w-0 flex-1 grid-cols-2 gap-2 min-[1000px]:grid-cols-3">
                {parties.map(each => (
                  <li key={each.preset.id} className="flex min-w-0">
                    <Card
                      {...each}
                      isSaved={saved.some(party => isMadeOf(party, each.preset, each.seats))}
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

type WantedProps = { candidates: readonly string[]; wanted: string | undefined }

/** The character the parties listed are to have: a button that opens those to choose from. */
function Wanted({ candidates, wanted }: WantedProps) {
  const { setWanted } = useGearViewStore.getState()
  return (
    <div className="ml-auto flex items-center gap-1">
      <MemberPicker
        wall
        label={t.wanted}
        characterKeys={candidates}
        onPick={setWanted}
        className={cn(
          "btn-s btn-own-bg min-w-0 gap-1.5 rounded-[8px] border border-(--field-border) bg-(--field-background) pr-2 font-normal text-[13px] text-foreground",
          wanted === undefined ? "pl-2.5" : "pl-1",
        )}
      >
        {wanted === undefined ? (
          <>
            <Users aria-hidden className="size-3.5 flex-none text-muted" />
            {t.filter}
          </>
        ) : (
          <>
            <Face characterKey={wanted} className="size-[22px] text-[10px]" />
            {characterData(wanted).name}
          </>
        )}
        <ChevronDown aria-hidden className="size-3.5 flex-none text-muted" />
      </MemberPicker>
      {wanted !== undefined && (
        <Button
          variant="ghost"
          isIconOnly
          aria-label={t.clear}
          onPress={() => setWanted(null)}
          className="btn-s min-w-0 text-muted hover:text-foreground"
        >
          <X aria-hidden className="size-3.5" />
        </Button>
      )}
    </div>
  )
}

/** Who leads a group of parties. */
function Lead({ characterKey }: { characterKey: string }) {
  const { name } = characterData(characterKey)
  return (
    <div className="flex w-16 flex-none flex-col items-center justify-center gap-1.5">
      <Face
        characterKey={characterKey}
        element="size-5"
        className="size-12 text-[16px] outline-2 outline-(--accent) outline-offset-1"
      />
      <Tip whenCut content={name} className="max-w-full truncate text-[12px]">
        {name}
      </Tip>
    </div>
  )
}

type CardProps = ListedPreset & {
  /** Whether the player has a party made of it as it is seated. */
  isSaved: boolean
}

/** One recommended party of its lead's: who stands with the lead; opens the party. */
function Card({ preset, seats, missing, isSaved }: CardProps) {
  const name = presetName(preset)
  const others = seats.slice(1)
  return (
    <button
      type="button"
      onClick={() => useGearViewStore.getState().setPreset(preset.id)}
      className={cn(
        "flex w-full min-w-0 flex-col gap-1.5 rounded-[8px] border border-(--separator) p-2",
        CARD_CLICK,
        // In an inset box, not on a card's surface: the hover of a row.
        "hover:bg-surface-secondary",
      )}
    >
      <span className="flex gap-1.5">
        {others.map(seat => (
          <SeatFace key={seat.slot.id} seat={seat} isLead={false} className="size-9 text-[13px]" />
        ))}
      </span>
      {/* A name too long to stand beside what the party misses leaves that to the next line. */}
      <span className="flex min-h-[22px] w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <Tip whenCut content={name} className="min-w-0 truncate text-[12px]">
            {name}
          </Tip>
          {/* The faces are pictures only: this names who they are to a screen reader. */}
          <span className="sr-only">{t.seated(others.map(seatName))}</span>
          {isSaved && (
            <Tip
              content={text.gear.party.saved}
              className="flex size-4 flex-none items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--ok)_18%,transparent)] text-(--ok)"
            >
              <Check
                role="img"
                aria-label={text.gear.party.saved}
                strokeWidth={3}
                className="size-2.5"
              />
            </Tip>
          )}
        </span>
        {missing > 0 && <Tag tone="warn">{t.missing(missing)}</Tag>}
      </span>
    </button>
  )
}
