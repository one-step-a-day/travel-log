// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { Bar } from "@/components/Bar"
import { GameIcon } from "@/components/GameIcon"
import { HoverPreview } from "@/components/HoverPreview"
import { Tag } from "@/components/Tag"
import { MAX_TALENT, type TalentKey, talentBoosts, talentLevels } from "@/domain/builds"
import type { Character } from "@/domain/good"
import {
  characterData,
  characterProfile,
  characterTalents,
  constellations,
  type Effect,
  enhancementOf,
  questPassive,
} from "@/domain/names"
import { questName } from "@/domain/quests"
import { lang, text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"
import { ELEMENT_TEXT, ELEMENT_TINT } from "./elementStyles"
import { RevealOnHover } from "./RevealOnHover"

const t = text.characterDetail
export const CONSTELLATIONS = [1, 2, 3, 4, 5, 6]
export const TALENTS: readonly TalentKey[] = ["auto", "skill", "burst"]
export type EffectsProps = {
  character: Character
  /** The account's finished main quests; missing when they were not read. */
  quests: ReadonlySet<number> | undefined
}
/**
 * The game's constellation and talent icons are white; the light theme inverts them. The
 * placeholder is hidden under an icon, or it shows through a faded one.
 */
export const GLYPH =
  "flex-none rounded-full border border-border text-[12px] [&[data-image]>span]:invisible [.light_&]:[&_img]:invert"
const FADED = "[&_img]:opacity-40"
/** Half the size of a cell's icon, which the line between two cells keeps clear of. */
const CELL = "[--r:18px] min-[1200px]:[--r:20px]"
/** Six in a row leave too little width for the words of the English names. */
const IN_A_ROW = lang !== "en"
/** Under an icon in a row or grid of them; long names, some whole lines of verse, take two lines. */
const CELL_NAME = "line-clamp-2 text-balance break-words text-center text-[11px] leading-[1.35]"

type CellProps = {
  /** What it stands for, where it is known. */
  effect?: Effect
  name: string
  /** Read out after the name. */
  note?: string
  /** Shown until there is an icon, in place of the name's first character. */
  placeholder?: string
  /** The icon's colors; faded without. */
  lit?: string
  preview?: ReactNode
  /** Over the icon's lower edge. */
  badge?: ReactNode
  /** The color of a line to the next cell's icon, while the cells are in one row. */
  line?: string
}

/** A constellation or passive talent: a round icon over its name, with its effect on hover. */
function Cell({ effect, name, note, placeholder, lit, preview, badge, line }: CellProps) {
  return (
    <HoverPreview
      preview={preview}
      previewClassName={cellPreview(effect)}
      className={cn(
        "relative min-w-0 flex-col items-center gap-[9px] px-0.5 py-1",
        CELL,
        !preview && "cursor-default",
      )}
    >
      {line && (
        <span
          aria-hidden
          className={cn(
            "absolute top-[calc(var(--r)+3px)] left-[calc(50%+var(--r))] hidden h-0.5 w-[calc(100%-2*var(--r))] min-[1000px]:block",
            line,
          )}
        />
      )}
      {/* Hidden: the name under it says the same. */}
      <span aria-hidden className="relative flex">
        <GameIcon
          icon={effect?.icon}
          label={name}
          placeholder={placeholder}
          className={cn(GLYPH, "size-[calc(2*var(--r))] [&_img]:p-[5px]", lit ?? FADED)}
        />
        {badge}
      </span>
      <span className={cn(CELL_NAME, "w-full", lit === undefined && "text-muted")}>
        {name}
        {note && <span className="sr-only">{note}</span>}
      </span>
    </HoverPreview>
  )
}

/**
 * Six icons with their names, joined in a row where the names fit, the activated ones in the
 * character's element; the two that raise a talent carry its icon.
 */
export function ConstellationCard({ character, quests }: EffectsProps) {
  const element = characterData(character.key).element
  const list = constellations(character.key)
  const profile = characterProfile(character.key)
  const { talents } = characterTalents(character.key)
  const [third, fifth] = talentBoosts(character.key)
  const active = element
    ? // The border takes the element's full color through currentColor.
      cn(ELEMENT_TINT[element], ELEMENT_TEXT[element], "border-current")
    : "border-accent bg-(--accent-soft)"
  return (
    <DetailCard
      title={t.constellations}
      lead={
        profile?.constellation && (
          <RevealOnHover
            shown={profile.constellation}
            revealed={profile.constellationRevealed}
            className="min-w-0 flex-1 truncate"
          />
        )
      }
      aside={<span className="tabular">{t.activated(character.constellation)}</span>}
    >
      <div className={cn("grid grid-cols-3 gap-y-1.5", IN_A_ROW && "min-[1000px]:grid-cols-6")}>
        {CONSTELLATIONS.map(n => {
          const on = n <= character.constellation
          const item = list[n - 1]
          const raised = n === 3 ? third : n === 5 ? fifth : undefined
          return (
            <Cell
              key={n}
              effect={item}
              name={item?.name ?? t.constellationLevel(n)}
              note={raised && t.raises(text.game.talents[raised])}
              placeholder={String(n)}
              lit={on ? active : undefined}
              preview={item && <ConstellationPreview character={character} quests={quests} n={n} />}
              badge={
                raised &&
                talents && (
                  <span
                    className={cn(
                      "-bottom-[7px] -translate-x-1/2 absolute left-1/2 flex h-3.5 items-center gap-px rounded-full bg-overlay pr-[5px] pl-[3px] font-semibold text-[10px] ring-1 ring-border",
                      on ? "text-(--accent-text)" : "text-muted",
                    )}
                  >
                    <GameIcon
                      icon={talents[raised].icon}
                      label={talents[raised].name}
                      className="size-[11px] opacity-70 [&[data-image]>span]:invisible [.light_&]:[&_img]:invert"
                    />
                    {t.raise}
                  </span>
                )
              }
              line={
                IN_A_ROW && n < CONSTELLATIONS.length
                  ? n < character.constellation
                    ? cn(element ? ELEMENT_TEXT[element] : "text-accent", "bg-current")
                    : "bg-surface-secondary"
                  : undefined
              }
            />
          )
        })}
      </div>
    </DetailCard>
  )
}

type DescriptionProps = { name: string; note: string; text: string; children?: ReactNode }

/**
 * A constellation's or a talent's name, a note on it and its description, for a hover preview, and
 * under them what a quest has to do with it.
 */
function Description({ name, note, text, children }: DescriptionProps) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-[13px]">{name}</span>
        <span className="flex-none text-[11px] text-muted">{note}</span>
      </span>
      {/* The game's text has line breaks. */}
      <span className="whitespace-pre-line">{text}</span>
      {children}
    </>
  )
}

type EnhancementProps = EffectsProps & {
  effect: Effect | undefined
  /** What the effect itself still has to be. */
  lacks?: "activated" | "unlocked"
}

/**
 * What a character's quest adds to an effect, under the name the game gives it (that of the passive
 * talent from the quest), set off from the plain text by a line at its side, and whether it counts
 * or what it takes to; nothing for an effect no quest changes.
 */
function Enhancement({ character, quests, effect, lacks }: EnhancementProps) {
  const added = effect && enhancementOf(effect)
  const passive = questPassive(character.key)
  if (!added || !passive) return null
  const isDone = quests?.has(passive.quest) ?? false
  const isOn = isDone && !lacks
  const after = lacks ? t.enhancedAfterBoth[lacks] : t.enhancedAfter
  const once = lacks ? t.enhancedOnce[lacks] : t.enhancedOn
  const state = isDone ? once : after(questName(passive.quest) ?? "")
  return (
    <span
      className={cn(
        "mt-1 flex flex-col gap-1.5 border-l-2 pl-2.5",
        isOn ? "border-(--ok)" : "border-border",
      )}
    >
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted">
        <Tag tone={isOn ? "ok" : "default"}>{passive.name}</Tag>
        {added.isWhole ? `${t.enhancedWhole} · ${state}` : state}
      </span>
      <span className={cn("whitespace-pre-line", !isOn && "text-muted")}>{added.text}</span>
    </span>
  )
}

/** The bubbles of the previews below, by how long the game's texts are. */
const TALENT_PREVIEW = "w-[440px] gap-1.5"
const CELL_PREVIEW = "w-[340px] gap-1.5"
/** With what a quest adds, up to twice the text: as wide as it needs, or it would leave the window. */
const ENHANCED_PREVIEW = "w-max min-w-[340px] max-w-[800px] gap-1.5"
export const talentPreview = (effect: Effect | undefined) =>
  effect?.enhanced ? ENHANCED_PREVIEW : TALENT_PREVIEW
export const cellPreview = (effect: Effect | undefined) =>
  effect?.enhanced ? ENHANCED_PREVIEW : CELL_PREVIEW

/** One of the three talents: its name, what it is and its level, and what it does. */
export function TalentPreview({ character, quests, talent }: EffectsProps & { talent: TalentKey }) {
  const info = characterTalents(character.key).talents?.[talent]
  const { total, boosted } = talentLevels(character)[talent]
  if (!info) return null
  const note = [text.game.talents[talent], t.talentLevel(total), boosted && t.boosted]
  return (
    <Description name={info.name} note={note.filter(Boolean).join(" · ")} text={info.text}>
      <Enhancement character={character} quests={quests} effect={info} />
    </Description>
  )
}

/** The `n`th constellation: its name, whether it is activated, and what it does. */
export function ConstellationPreview({ character, quests, n }: EffectsProps & { n: number }) {
  const item = constellations(character.key)[n - 1]
  if (!item) return null
  const isActive = n <= character.constellation
  const state = isActive ? t.constellationActive : t.constellationInactive
  return (
    <Description name={item.name} note={`${t.constellationLevel(n)} · ${state}`} text={item.text}>
      <Enhancement
        character={character}
        quests={quests}
        effect={item}
        lacks={isActive ? undefined : "activated"}
      />
    </Description>
  )
}

/**
 * The three talents with their names, the constellation bonus in the level and the base level as
 * a bar; then the passive talents, the one a quest unlocks last, those still locked faded. Resting
 * the pointer on any shows its description.
 */
export function TalentsCard({ character, quests }: EffectsProps) {
  const { passives } = characterTalents(character.key)
  const byQuest = questPassive(character.key)
  const isDone = byQuest && quests?.has(byQuest.quest)
  return (
    <DetailCard title={t.talents}>
      {TALENTS.map(talent => (
        <TalentRow key={talent} character={character} quests={quests} talent={talent} />
      ))}
      {passives.length > 0 && (
        <>
          <h3 className="mt-2.5 mb-1.5 text-[12px] text-muted">{t.passives}</h3>
          <div className="grid grid-cols-3 gap-y-1.5">
            {passives.map(passive => {
              const unlocked = character.ascension >= passive.ascension
              const unlock = passive.ascension > 0 ? t.unlockAt(passive.ascension) : t.unlockDefault
              return (
                <Cell
                  key={passive.name}
                  effect={passive}
                  name={passive.name}
                  lit={unlocked ? "" : undefined}
                  preview={
                    <Description
                      name={passive.name}
                      note={unlocked ? unlock : `${t.passiveLocked} · ${unlock}`}
                      text={passive.text}
                    >
                      <Enhancement
                        character={character}
                        quests={quests}
                        effect={passive}
                        lacks={unlocked ? undefined : "unlocked"}
                      />
                    </Description>
                  }
                />
              )
            })}
            {byQuest && (
              <Cell
                effect={byQuest}
                name={byQuest.name}
                lit={isDone ? "" : undefined}
                preview={
                  <Description
                    name={byQuest.name}
                    note={isDone === false ? t.passiveLocked : t.unlockByQuest}
                    text={byQuest.text}
                  >
                    {!isDone && (
                      <span className="text-muted">
                        {t.unlockAfter(questName(byQuest.quest) ?? "")}
                      </span>
                    )}
                  </Description>
                }
              />
            )}
          </div>
        </>
      )}
    </DetailCard>
  )
}

function TalentRow({ character, quests, talent }: EffectsProps & { talent: TalentKey }) {
  const { base, total, boosted } = talentLevels(character)[talent]
  const maxed = base >= MAX_TALENT
  const info = characterTalents(character.key).talents?.[talent]
  const label = text.game.talents[talent]
  return (
    <HoverPreview
      preview={info && <TalentPreview character={character} quests={quests} talent={talent} />}
      previewClassName={talentPreview(info)}
      className={cn("min-h-[46px] items-center gap-3", !info && "cursor-default")}
    >
      {info && (
        <span aria-hidden className="contents">
          <GameIcon
            icon={info.icon}
            label={info.name}
            className={cn(GLYPH, "size-[34px] [&_img]:p-1")}
          />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-2 text-[13px]">
          <span className="min-w-0 flex-1 truncate">
            {label}
            {info && <span className="text-muted">{t.talentName(info.name)}</span>}
          </span>
          {maxed && <Tag tone="gold">{t.maxed}</Tag>}
          <span
            className={cn(
              "tabular min-w-10 text-right font-semibold",
              boosted && "text-(--accent-text)",
            )}
          >
            {t.talentLevel(total)}
          </span>
        </span>
        <Bar value={base / MAX_TALENT} tone={maxed ? "gold" : "accent"} faint className="h-1" />
      </span>
    </HoverPreview>
  )
}
