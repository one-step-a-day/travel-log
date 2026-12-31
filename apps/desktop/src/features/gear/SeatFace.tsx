// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ArrowLeftRight } from "lucide-react"
import { Tip } from "@/components/Tip"
import type { Seat } from "@/domain/gearPartySeats"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Face } from "./Face"

const t = text.gear.party.recommended
/** How a character is drawn where it does not stand. */
export const ABSENT = "border-(--field-border) border-dashed opacity-60 grayscale"

/** Who a seat shows: the one standing in it, else the one its slot is meant for. */
export const seatShown = ({ slot, pick }: Seat) => pick ?? slot.picks[0]

/** A seat by name: who it shows, and whether that one stands in for another or does not stand. */
export function seatName(seat: Seat) {
  const shown = seatShown(seat)
  if (!shown) return ""
  const { name } = characterData(shown.character)
  const state = seat.pick ? (seat.rank ? t.standIn : undefined) : t.vacant
  return state ? t.withState(name, state) : name
}

type Props = {
  seat: Seat
  /** The first slot's: the main damage dealer. */
  isLead: boolean
  /** The face's size. */
  className: string
}

/**
 * Who stands in a slot, marked when standing in for another; where no one does, the one the slot
 * is meant for, in gray.
 */
export function SeatFace({ seat, isLead, className }: Props) {
  const shown = seatShown(seat)
  if (!shown) return null
  return (
    <Tip content={seatName(seat)} className="relative flex flex-none">
      <Face
        characterKey={shown.character}
        element="size-4"
        className={cn(
          className,
          !seat.pick && ABSENT,
          isLead && "outline-2 outline-(--accent) outline-offset-1",
        )}
      />
      {seat.pick && !!seat.rank && (
        <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-(--on-accent)">
          <ArrowLeftRight aria-hidden strokeWidth={2.5} className="size-2.5" />
        </span>
      )}
    </Tip>
  )
}
