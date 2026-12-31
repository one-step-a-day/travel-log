// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ChevronRight } from "lucide-react"
import { useMemo, useState } from "react"
import { ElementIcon } from "@/components/ElementIcon"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { elementOf, wielderKey } from "@/domain/builds"
import type { ShownParty } from "@/domain/gearParties"
import { type ListedPreset, type Owned, seatsOf } from "@/domain/gearPartySeats"
import { text } from "@/i18n"
import { useGearViewStore } from "@/stores/gearViewStore"
import type { GearProps } from "@/stores/useSolo"
import { PresetSlot } from "./PresetSlot"
import { isMadeOf, LEAST_MEMBERS, presetName, savePreset } from "./parties"

const t = text.gear.party.recommended

type Props = ListedPreset &
  Pick<GearProps, "account" | "gear"> & {
    /** The characters the account has, by key, and with their constellations. */
    keys: readonly string[]
    owned: Owned
    wanted: string | undefined
    /** The player's parties, to show the one already made of this one. */
    saved: readonly ShownParty[]
  }

/**
 * One recommended party: who stands in each slot, which the player can change, how each is geared
 * there, and the way to use it. Whom the player chose is forgotten when it is left.
 */
export function PartyPresetDetail(props: Props) {
  const { preset, seats: found, account, gear, keys, owned, wanted, saved } = props
  /** The characters the player chose, by the id of their slots. */
  const [fixed, setFixed] = useState<Record<string, string>>({})
  const seats = useMemo(
    () => (Object.keys(fixed).length === 0 ? found : seatsOf(preset, owned, fixed, wanted)),
    [found, preset, owned, fixed, wanted],
  )
  const members = seats.flatMap(({ pick }) => (pick ? [pick.character] : []))
  const missing = seats.length - members.length
  const made = saved.find(party => isMadeOf(party, preset, seats))
  const name = presetName(preset)
  const isShort = members.length < LEAST_MEMBERS
  const { setParty, setPreset } = useGearViewStore.getState()
  return (
    <>
      <div className="flex min-h-9 items-center gap-2">
        <button
          type="button"
          aria-label={text.page.back(t.title)}
          onClick={() => setPreset(null)}
          className="flex-none cursor-pointer rounded-[6px] text-[16px] text-muted transition-colors duration-200 ease-[ease] hover:text-foreground focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
          {t.entry}
        </button>
        <ChevronRight aria-hidden className="size-3.5 flex-none text-muted" />
        <Tip as="h2" whenCut content={name} className="min-w-0 truncate font-semibold text-[16px]">
          {name}
        </Tip>
        <span className="flex flex-none gap-0.5">
          {members.map(key => {
            const element = elementOf(key)
            return (
              element && (
                <ElementIcon key={key} element={element} className="size-[18px] text-[10px]" />
              )
            )
          })}
        </span>
        {missing > 0 && <Tag tone="warn">{t.missing(missing)}</Tag>}
        <Tip content={isShort ? t.few : undefined} className="ml-auto flex flex-none">
          <Button
            variant={made ? "outline" : "primary"}
            isDisabled={isShort}
            onPress={() => (made ? setParty(made.id) : savePreset(gear, preset, seats, keys))}
          >
            {made ? t.open : t.use}
          </Button>
        </Tip>
      </div>
      <ul className="grid gap-2 min-[1000px]:grid-cols-2">
        {seats.map((seat, at) => (
          <li key={seat.slot.id} className="flex min-w-0">
            <PresetSlot
              seat={seat}
              place={at + 1}
              characters={account.characters}
              gear={gear}
              keys={keys}
              owned={owned}
              onPick={character =>
                setFixed(before => ({
                  ...Object.fromEntries(
                    Object.entries(before).filter(
                      ([, key]) => wielderKey(key) !== wielderKey(character),
                    ),
                  ),
                  [seat.slot.id]: character,
                }))
              }
            />
          </li>
        ))}
      </ul>
    </>
  )
}
