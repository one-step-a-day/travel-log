// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type CSSProperties, type ReactNode, useEffect, useState } from "react"
import { GameIcon } from "@/components/GameIcon"
import { Tip } from "@/components/Tip"
import { characterData, lookup, splashArt, unnamed } from "@/domain/names"
import type { ShownNotice } from "@/domain/notices"
import { itemOf, poolOf } from "@/domain/wishes"
import { formatCountdown } from "@/features/tasks/taskText"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { noticePeriod } from "./parts"

const t = text.home.wishes
const SEPARATOR = text.tasks.detail.separator
/** The faces a tile has room for, the count of the rest among them; a tile across the card has more. */
const FACES = 5
const FACES_WIDE = 10
/** How long the splash art may take before the face stands in: art that is cached comes sooner. */
const FACE_AFTER = 200

type Props = {
  wish: ShownNotice
  now: number
  /** The wishes do not end together: each says how long it has. */
  showLeft: boolean
  /** Across both columns: the last of an odd number. */
  wide: boolean
}

/**
 * A wish running. A character wish is the character's name over their element's color, with the
 * splash art down the right; a weapon wish is gold, with its weapons; any other names itself over
 * its five-star characters' faces.
 */
export function WishTile({ wish, now, showLeft, wide }: Props) {
  const pool = wish.banner && poolOf(wish.banner.type)
  const fives = (wish.banner?.up5 ?? []).map(itemOf).filter(item => item !== undefined)
  const characters = fives.filter(item => item.kind === "characters").map(item => item.key)
  const weapons = fives.filter(item => item.kind === "weapons").map(item => item.key)
  const [lead] = characters
  const kind =
    pool === "character" && lead !== undefined
      ? "character"
      : pool === "weapon" && weapons.length > 0
        ? "weapon"
        : "other"
  // Characters newer than this version's names say less than the wish's own name.
  const byCharacter = kind === "character" && unnamed("characters", characters).length === 0
  const element = lead === undefined ? undefined : characterData(lead).element
  const tone =
    kind === "weapon"
      ? "var(--rarity-5-tint)"
      : kind === "character" && element
        ? `var(--el-${element})`
        : "var(--muted)"
  const names = (keys: readonly string[], of: "characters" | "weapons") =>
    keys.map(key => lookup(of, key).name).join(SEPARATOR)
  const title = (
    <span className="flex min-w-0 items-center gap-1.5">
      <b className="truncate font-semibold text-[16px] leading-5">
        {byCharacter ? names(characters, "characters") : wish.label}
      </b>
      {showLeft && (
        <span className="tabular flex-none rounded-full bg-overlay px-1.5 text-[11px]">
          {t.left(formatCountdown(wish.end - now))}
        </span>
      )}
    </span>
  )
  const full = pool
    ? `${text.home.notices.wish(text.wishes.pools[pool])}${SEPARATOR}${wish.label}`
    : wish.label
  // Every five-star by name: the tile may cut the names short, and counts those it has no room for.
  const all = [names(characters, "characters"), names(weapons, "weapons")]
    .filter(Boolean)
    .join(SEPARATOR)
  return (
    <Tip
      as="li"
      content={[full, all, wish.detail, noticePeriod(wish)].filter(Boolean).join("\n")}
      style={{ "--c": tone } as CSSProperties}
      className={cn(
        "relative flex min-w-0 overflow-hidden soft-12 border border-border bg-[image:linear-gradient(100deg,color-mix(in_oklab,var(--c)_14%,var(--surface-secondary)),color-mix(in_oklab,var(--c)_42%,var(--surface-secondary)))]",
        wide && "col-span-2",
      )}
    >
      {kind === "character" && lead !== undefined ? (
        <>
          <Art key={lead} characterKey={lead} />
          {/*
            The name may run onto the art, where a glow in the page's color keeps it readable; the
            wish's name stops short of the face.
          */}
          <Words
            title={title}
            small="max-w-[50%]"
            className={cn(
              "flex-1 [text-shadow:0_0_2px_var(--background),0_0_6px_var(--background)]",
              wide ? "px-4" : "px-3",
            )}
          >
            {byCharacter && wish.label}
          </Words>
        </>
      ) : wide ? (
        <span className="@container relative flex min-w-0 flex-1 items-center gap-3 px-4">
          <Words title={title} className="flex-1">
            {kind === "weapon" && names(weapons, "weapons")}
          </Words>
          {kind === "weapon" ? (
            <Weapons
              keys={weapons}
              className="h-[92%] max-h-18 gap-4 self-end pr-2 @[420px]:max-h-28"
              size="h-full"
            />
          ) : (
            <Faces characters={characters} total={fives.length} slots={FACES_WIDE} />
          )}
        </span>
      ) : (
        <span
          className={cn(
            "relative flex min-w-0 flex-1 flex-col px-3 pt-2",
            kind !== "weapon" && "pb-1.5",
          )}
        >
          {title}
          {/* The pictures sit in the corner, under the name; the weapons' names stop short of them. */}
          <span className="flex min-h-0 flex-1 items-end justify-end gap-2">
            <Small className="flex-1 self-start">
              {kind === "weapon" && names(weapons, "weapons")}
            </Small>
            {kind === "weapon" ? (
              <Weapons keys={weapons} className="gap-0.5" size="size-10" />
            ) : (
              <Faces characters={characters} total={fives.length} slots={FACES} />
            )}
          </span>
        </span>
      )}
    </Tip>
  )
}

type WordsProps = { title: ReactNode; small?: string; className?: string; children?: ReactNode }

/** The name and a smaller line under it, halfway down the tile. */
function Words({ title, small, className, children }: WordsProps) {
  return (
    <span className={cn("relative flex min-w-0 flex-col justify-center gap-0.5", className)}>
      {title}
      <Small className={small}>{children}</Small>
    </span>
  )
}

function Small({ className, children }: { className?: string; children?: ReactNode }) {
  return children ? (
    <span className={cn("min-w-0 truncate text-[11px] text-foreground/70", className)}>
      {children}
    </span>
  ) : null
}

/**
 * The character's splash art down the tile's right, fading in from the left. It is framed the same
 * for everyone, as tall as shows the faces of both those drawn high and those drawn low. Their
 * face stands in when the art is long in coming or no host has it.
 */
function Art({ characterKey }: { characterKey: string }) {
  const art = splashArt(characterKey)
  const { icon } = characterData(characterKey)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [late, setLate] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), FACE_AFTER)
    return () => clearTimeout(timer)
  }, [])
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {icon && (
        <img
          src={iconUrl(icon)}
          alt=""
          decoding="async"
          draggable={false}
          className={cn(
            "absolute right-1.5 bottom-0 h-full drop-shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-opacity duration-300 ease-out motion-reduce:transition-none",
            (loaded || !(late || failed)) && "opacity-0",
          )}
        />
      )}
      {art && !failed && (
        <span className="absolute inset-0 [mask-image:linear-gradient(to_right,transparent_22%,#000_62%)]">
          {/* Its own ends fade too: on a tile across the card they are inside it. */}
          <img
            src={iconUrl(art)}
            alt=""
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={cn(
              "absolute top-[-30%] left-[68%] aspect-[2/1] h-[250%] max-w-none -translate-x-1/2 object-cover transition-opacity duration-300 ease-out [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)] motion-reduce:transition-none",
              !loaded && "opacity-0",
            )}
          />
        </span>
      )}
    </span>
  )
}

type WeaponsProps = { keys: readonly string[]; size: string; className: string }

/** The weapons, on the tile's bottom edge: the game's pictures cut them off at theirs. */
function Weapons({ keys, size, className }: WeaponsProps) {
  return (
    <span className={cn("flex flex-none", className)}>
      {keys.map(key => {
        const { name, icon } = lookup("weapons", key)
        return (
          <GameIcon
            key={key}
            icon={icon}
            label={name}
            className={cn(size, "aspect-square text-[12px] drop-shadow-[0_2px_4px_rgb(0_0_0/0.4)]")}
          />
        )
      })}
    </span>
  )
}

type FacesProps = { characters: readonly string[]; total: number; slots: number }

/** The five-star characters' faces, overlapping; with more five-stars than room, how many more. */
function Faces({ characters, total, slots }: FacesProps) {
  const shown = characters.slice(0, total > slots ? slots - 1 : slots)
  const more = total - shown.length
  const face =
    "relative -ml-3 size-9 rounded-full bg-(--surface-tertiary) shadow-[0_0_0_2px_var(--overlay)] first:ml-0"
  return (
    <span className="flex flex-none items-center">
      {shown.map(key => {
        const { name, icon } = lookup("characters", key)
        return <GameIcon key={key} icon={icon} label={name} className={cn(face, "text-[12px]")} />
      })}
      {more > 0 && (
        <span
          className={cn(face, "tabular flex items-center justify-center font-semibold text-[11px]")}
        >
          {t.more(more)}
        </span>
      )}
    </span>
  )
}
