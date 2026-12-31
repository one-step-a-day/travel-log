// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type CSSProperties, Fragment, type ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { GameIcon } from "@/components/GameIcon"
import { GlyphIcon } from "@/components/GlyphIcon"
import { GradedScore } from "@/components/GradeTag"
import { CARD_CLICK } from "@/components/Panel"
import { iconTone } from "@/components/RarityChip"
import { SetEffectTooltip } from "@/components/SetEffectTooltip"
import { Tip } from "@/components/Tip"
import { WeaponTooltip } from "@/components/WeaponTooltip"
import { MAX_TALENT } from "@/domain/builds"
import { ELEMENT_ICONS } from "@/domain/elements"
import type { Character } from "@/domain/good"
import { characterData } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { navigate } from "@/lib/route"
import { useArt } from "@/lib/useArt"
import { CharacterAvatar } from "./CharacterAvatar"
import { ConstellationTag } from "./ConstellationTag"
import type { CardInfo, CardSet } from "./cardInfo"
import { FriendshipHeart } from "./FriendshipHeart"
import type { Friendship } from "./friendship"
import { MAX_LEVEL } from "./order"

const t = text.characters

type Props = { character: Character; info: CardInfo; friendship?: Friendship }

/**
 * One character in the list, on its element's color, or on the name card it gave: what is trained
 * with bars, then what is worn. The whole card opens its details.
 *
 * The name card is dark behind the text in both themes, so with it the card takes the dark theme's
 * colors.
 */
export function CharacterCard({ character, info, friendship }: Props) {
  const { element, name } = characterData(character.key)
  const { art, isShown, onLoad, onError } = useArt(info.nameCard)
  return (
    <button
      type="button"
      onClick={() => navigate("characters", character.key)}
      style={{ "--el": element && `var(--el-${element})` } as CSSProperties}
      className={cn(
        "glass relative isolate flex min-w-0 flex-col gap-2.5 overflow-hidden soft-12 border border-border bg-surface pt-3 pr-3.5 pb-2.5 pl-3",
        isShown &&
          "dark border-(--art-line) text-foreground [--accent-text:var(--name-card-accent)] [--muted:var(--name-card-muted)]",
        element &&
          !isShown &&
          "border-[color-mix(in_srgb,var(--el)_30%,var(--border))] bg-[image:radial-gradient(120%_170%_at_100%_0%,color-mix(in_srgb,var(--el)_30%,transparent),transparent_66%)]",
        CARD_CLICK,
        // Inside: the dark theme's ring would not show on the light theme's page.
        isShown && "focus-visible:-outline-offset-2",
      )}
    >
      {element && (
        <GlyphIcon
          icon={ELEMENT_ICONS[element]}
          className="-top-6 -right-5 -z-10 absolute size-[120px] text-(--el) opacity-10"
        />
      )}
      {art && (
        <span
          aria-hidden
          className={cn(
            "-z-10 absolute inset-0 transition-[opacity,filter] duration-300 ease-out motion-reduce:transition-none [button:hover>&]:brightness-115",
            !isShown && "opacity-0",
          )}
        >
          <img
            src={iconUrl(art)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={onLoad}
            onError={onError}
            className="size-full object-cover"
          />
          <span className="absolute inset-0 bg-(image:--name-card-ground)" />
        </span>
      )}
      <span className="flex w-full items-center gap-3">
        {/* Hidden: the card's text names the character already. */}
        <span aria-hidden className="contents">
          <CharacterAvatar characterKey={character.key} size="card" />
        </span>
        <span className="flex h-[60px] min-w-0 flex-1 flex-col justify-between py-px">
          <span className="flex h-[22px] min-w-0 items-center gap-1.5">
            <Tip whenCut content={name} className="truncate font-semibold text-[15px]">
              {name}
            </Tip>
            <ConstellationTag constellation={character.constellation} />
            {/* The avatar showing the element is hidden from screen readers. */}
            {element && (
              <span className="sr-only">{text.game.elementLong(text.game.elements[element])}</span>
            )}
            {friendship && (
              <span className="ml-auto flex flex-none">
                <FriendshipHeart friendship={friendship} />
              </span>
            )}
          </span>
          <span className="flex min-w-0 items-end gap-4">
            <Level level={character.level} />
            <TalentBars talents={info.talents} />
          </span>
        </span>
      </span>
      <span
        className={cn(
          "flex min-h-9 items-center gap-2.5 border-(--separator) border-t pt-[9px] text-[12px]",
          isShown &&
            "-mr-3.5 -mb-2.5 -ml-3 border-(--art-line) bg-(--name-card-strip) pr-3.5 pb-2.5 pl-3",
        )}
      >
        {info.weapon ? (
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <Cornered number={info.weapon.refinement} name={t.refinement(info.weapon.refinement)}>
              <WeaponIcon weapon={info.weapon} className="size-[26px]" />
            </Cornered>
            <Tip whenCut content={info.weapon.name} className="min-w-0 truncate">
              {info.weapon.name}
            </Tip>
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-muted">{t.noWeapon}</span>
        )}
        {info.sets === undefined ? (
          <span className="flex-none text-muted">{t.noArtifacts}</span>
        ) : (
          info.sets.length > 0 && (
            <span className="flex flex-none gap-[9px] pr-[3px]">
              {info.sets.map(set => (
                <Cornered
                  key={set.key}
                  number={set.count}
                  name={`${set.name} ${t.pieces(set.count)}`}
                >
                  <SetIcon set={set} className="size-[26px]" />
                </Cornered>
              ))}
            </span>
          )
        )}
        {info.mark && <Mark mark={info.mark} />}
      </span>
    </button>
  )
}

const METER_LABEL = "flex-none text-[11px] text-muted"
const METER_NUMBER = "font-semibold text-[14px] leading-[17px] tabular"

/** The level over its share of 90, with one more light at 95 and two at 100. */
function Level({ level }: { level: number }) {
  const past = level >= 100 ? 2 : level > MAX_LEVEL ? 1 : 0
  return (
    <span className="flex flex-none items-baseline gap-[7px]">
      <span className={METER_LABEL}>{t.level}</span>
      <span className="flex w-11 flex-col gap-[3px]">
        <span className={cn(METER_NUMBER, past > 0 && "text-(--gold-fg)")}>{level}</span>
        <span className="flex gap-0.5">
          <Bar
            value={level / MAX_LEVEL}
            tone={level >= MAX_LEVEL ? "gold" : "accent"}
            faint
            className="h-[3px] flex-1"
          />
          {[1, 2].slice(0, past).map(light => (
            <span
              key={light}
              className="h-[3px] w-1.5 rounded-full bg-(--gold-lit) shadow-[0_0_5px_var(--gold-fg)]"
            />
          ))}
        </span>
      </span>
    </span>
  )
}

/** Each talent's level over how far it is trained, which leaves its constellation out. */
function TalentBars({ talents }: { talents: CardInfo["talents"] }) {
  return (
    <span className="flex min-w-0 max-w-[150px] flex-1 items-baseline gap-[7px]">
      <span className={METER_LABEL}>{t.talents}</span>
      {talents.map(talent => (
        <span key={talent.key} className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className={cn(METER_NUMBER, talent.boosted && "text-(--accent-text)")}>
            {talent.total}
          </span>
          <Bar
            value={talent.base / MAX_TALENT}
            tone={talent.base >= MAX_TALENT ? "gold" : "accent"}
            faint
            className="h-[3px]"
          />
        </span>
      ))}
    </span>
  )
}

type CorneredProps = { number: number; name: string; children: ReactNode }

/** An icon with a number on its bottom right corner; `name` reads both out. */
function Cornered({ number, name, children }: CorneredProps) {
  return (
    <span className="relative flex flex-none">
      {children}
      <span
        aria-hidden
        className="tabular -right-[5px] -bottom-1 pointer-events-none absolute h-[14px] min-w-[14px] rounded-full bg-overlay px-[3px] text-center font-semibold text-[10px] leading-[14px] ring-1 ring-border"
      >
        {number}
      </span>
      <span className="sr-only">{name}</span>
    </span>
  )
}

/** "9/9/13", the levels the constellations raise in the accent color. */
export function Talents({ talents }: { talents: CardInfo["talents"] }) {
  return talents.map((talent, i) => (
    <Fragment key={talent.key}>
      {i > 0 && <span className="text-muted">/</span>}
      <span className={cn(talent.boosted && "text-(--accent-text)")}>{talent.total}</span>
    </Fragment>
  ))
}

/** The artifacts' total score and its grade. */
export function Mark({ mark }: { mark: NonNullable<CardInfo["mark"]> }) {
  return (
    <span className="flex flex-none">
      <span className="sr-only">{text.characterDetail.mark}</span>
      <GradedScore score={mark.total} grade={mark.grade} />
    </span>
  )
}

type IconProps = { icon?: string; label: string; rarity?: number; className: string }

/** A weapon's or set's icon on its rarity's color; hidden, as the name beside it says the same. */
export function ItemIcon({ icon, label, rarity, className }: IconProps) {
  return (
    <span aria-hidden className="contents">
      <GameIcon
        icon={icon}
        label={label}
        className={cn("rounded-[6px] text-[11px]", iconTone(rarity), className)}
      />
    </span>
  )
}

type CardWeapon = NonNullable<CardInfo["weapon"]>

/** A weapon's icon that shows its passive and description on hover. */
export function WeaponIcon({ weapon, className }: { weapon: CardWeapon; className: string }) {
  return (
    <WeaponTooltip weaponKey={weapon.key} refinement={weapon.refinement}>
      <ItemIcon
        icon={weapon.icon}
        label={weapon.name}
        rarity={weapon.rarity}
        className={className}
      />
    </WeaponTooltip>
  )
}

/** A set's icon that shows its effects on hover, muting those that need more pieces. */
export function SetIcon({ set, className }: { set: CardSet; className: string }) {
  return (
    <SetEffectTooltip setKey={set.key} equipped={set.count}>
      <ItemIcon icon={set.icon} label={set.name} rarity={set.rarity} className={className} />
    </SetEffectTooltip>
  )
}
