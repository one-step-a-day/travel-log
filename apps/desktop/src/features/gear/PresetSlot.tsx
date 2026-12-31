// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Fragment } from "react"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { wielderKey } from "@/domain/builds"
import { type GearBuild, type GearData, MAIN_SLOTS, piecesOf } from "@/domain/gear"
import { pickFloor, slotRole } from "@/domain/gearPartyPresets"
import { choicesOf, type Owned, type Seat } from "@/domain/gearPartySeats"
import type { Character } from "@/domain/good"
import { characterData, statShort } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Face } from "./Face"
import { byName, setName, setsName } from "./names"
import { Floor } from "./PartyCard"
import { gearedIn } from "./presetView"
import { ABSENT, SeatFace, seatName, seatShown } from "./SeatFace"
import { SetIcon } from "./SetIcon"

const t = text.gear.party.recommended

type Props = {
  seat: Seat
  /** The slot's place in the party, from 1; the first is the main damage dealer's. */
  place: number
  /** The account's characters; with `keys` and `owned`, those that can be geared. */
  characters: readonly Character[]
  gear: GearData
  keys: readonly string[]
  owned: Owned
  onPick: (characterKey: string) => void
}

/**
 * A slot of a recommended party: who stands in it and what it is for, what that one is geared by
 * once the party is saved and the Energy Recharge the party holds it to, and the slot's picks, to
 * seat another. An empty one shows the one it is meant for.
 */
export function PresetSlot({ seat, place, characters, gear, keys, owned, onPick }: Props) {
  const { slot, pick } = seat
  const shown = seatShown(seat)
  if (!shown) return null
  const { name } = characterData(shown.character)
  const { key, builds, by } = gearedIn(gear, keys, shown)
  const build = builds.find(({ id }) => id === by)
  const own = pick && characters.find(each => each.key === key)
  // Constellations are an element's own: those of a Traveler of another than the pick's say nothing
  // of the pick's, so none are shown and the floor is that of none.
  const isSame = key === shown.character
  const floor = own && pickFloor(shown, isSame ? own.constellation : 0)
  const role = slotRole(slot)
  const choices = choicesOf(slot, owned)
  const under = own
    ? isSame
      ? text.gear.party.level(own.constellation, own.level)
      : text.gear.party.levelAlone(own.level)
    : !owned.wielders.has(wielderKey(shown.character)) && t.unowned
  return (
    <section
      aria-label={t.slot(place, seatName(seat))}
      className="glass-inset flex w-full min-w-0 flex-col gap-2 soft-12 bg-surface-secondary p-3"
    >
      <div className="flex min-w-0 items-center gap-2">
        <SeatFace seat={seat} isLead={place === 1} className="size-10 text-[14px]" />
        <span className="flex min-w-0 flex-1 flex-col">
          <Tip
            whenCut
            content={name}
            className={cn("truncate font-semibold text-[13px]", !pick && "text-muted")}
          >
            {name}
          </Tip>
          {under && <span className="tabular truncate text-[12px] text-muted">{under}</span>}
        </span>
        <span className="flex flex-none gap-1 self-start">
          {!pick && <Tag tone="warn">{t.vacant}</Tag>}
          {role && <Tag>{t.roles[role]}</Tag>}
        </span>
      </div>
      <div
        className={cn(
          "flex flex-1 items-center gap-3 rounded-[8px] bg-surface p-2",
          !pick && "opacity-55",
        )}
      >
        {build ? (
          <>
            <Sets build={build} />
            <Mains build={build} />
          </>
        ) : (
          <span className="text-[12px] text-muted">{byName(by, builds)}</span>
        )}
      </div>
      {(floor !== undefined || choices.length > 1) && (
        <div className="flex items-start gap-2">
          {floor !== undefined && (
            <span className="flex h-6 flex-none items-center">
              <Floor floor={floor} />
            </span>
          )}
          {choices.length > 1 && (
            <div className="ml-auto flex min-w-0 items-start gap-1.5">
              <span className="flex-none text-[11px] text-muted leading-6">{t.picksShort}</span>
              <ul aria-label={t.picks} className="flex min-w-0 flex-wrap justify-end gap-1.5">
                {choices.map(({ pick: each, has }) => (
                  <li key={each.character} className="flex">
                    <Choice
                      character={each.character}
                      constellation={each.constellation}
                      has={has}
                      isSeated={each.character === pick?.character}
                      onPick={onPick}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/** A build's sets as icons, with how many pieces of one are worn, and their names under them. */
function Sets({ build }: { build: GearBuild }) {
  const sets = [...new Set(build.sets)]
  const [first, second] = sets
  if (!first) return <span className="flex-none text-[12px] text-muted">{setsName(build)}</span>
  return (
    <Tip
      content={sets.map(setName).join(" / ")}
      className="flex w-[88px] flex-none flex-col items-center gap-1"
    >
      {second ? (
        <span className="flex gap-1">
          <SetIcon setKey={first} className="size-8 rounded-[8px] text-[12px]" />
          <SetIcon setKey={second} className="size-8 rounded-[8px] text-[12px]" />
        </span>
      ) : (
        <span className="relative flex">
          <SetIcon setKey={first} className="size-10 rounded-[8px] text-[14px]" />
          <span className="tabular absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-overlay text-[10px] shadow-[0_0_0_1px_var(--border)]">
            {piecesOf(build)}
          </span>
        </span>
      )}
      <span className="line-clamp-2 max-w-full text-center text-[11px] text-muted leading-[14px]">
        {second ? setsName(build) : setName(first)}
      </span>
    </Tip>
  )
}

/** The main stats a build's sands, goblet and circlet may have. */
function Mains({ build }: { build: GearBuild }) {
  return (
    <span className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[12px] leading-[18px]">
      {MAIN_SLOTS.map(slot => {
        const stats = build.mains[slot]
        const said =
          stats.length > 0
            ? stats.map(stat => statShort(stat)).join(" / ")
            : text.gear.builds.anyMain
        return (
          <Fragment key={slot}>
            <span className="text-muted">{text.game.slotsShort[slot]}</span>
            <Tip whenCut content={said} className="truncate">
              {said}
            </Tip>
          </Fragment>
        )
      })}
    </span>
  )
}

type ChoiceProps = {
  character: string
  /** The fewest constellations it takes to stand in the slot; none for any. */
  constellation?: number
  /** Whether the account has someone for it. */
  has: boolean
  isSeated: boolean
  onPick: (characterKey: string) => void
}

/** One of a slot's picks: pressed in when seated, seated when pressed, in gray when not owned. */
function Choice({ character, constellation, has, isSeated, onPick }: ChoiceProps) {
  const { name } = characterData(character)
  const state = !has
    ? t.unowned
    : constellation === undefined
      ? undefined
      : t.needsTip(constellation)
  const said = state ? t.withState(name, state) : name
  const isOpen = has && !isSeated
  return (
    <Tip content={said} className="flex">
      <button
        type="button"
        aria-label={said}
        aria-pressed={isSeated}
        aria-disabled={!has}
        onClick={() => {
          if (isOpen) onPick(character)
        }}
        className={cn(
          "group flex w-6 flex-col items-center gap-0.5 rounded-[6px] focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2",
          isOpen && "cursor-pointer",
        )}
      >
        <Face
          characterKey={character}
          className={cn(
            "size-6 text-[10px] outline-2 outline-transparent outline-offset-1 transition-colors duration-200 ease-[ease] motion-reduce:transition-none",
            !has && ABSENT,
            isSeated && "outline-(--accent-text)",
            isOpen && "group-hover:outline-(--field-hover)",
          )}
        />
        {constellation !== undefined && (
          <span className="tabular whitespace-nowrap text-[10px] text-muted leading-3">
            {t.needs(constellation)}
          </span>
        )}
      </button>
    </Tip>
  )
}
