// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type CSSProperties, useState } from "react"
import { ElementIcon } from "@/components/ElementIcon"
import { GameIcon } from "@/components/GameIcon"
import { HoverPreview } from "@/components/HoverPreview"
import { RarityChip } from "@/components/RarityChip"
import { Tip } from "@/components/Tip"
import { levelCap, talentLevels } from "@/domain/builds"
import { characterData, characterTalents, constellations, splashArt } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { ConstellationTag } from "./ConstellationTag"
import { ELEMENT_TEXT, ELEMENT_TINT } from "./elementStyles"
import { FriendshipHeart } from "./FriendshipHeart"
import type { Friendship } from "./friendship"
import {
  CONSTELLATIONS,
  ConstellationPreview,
  cellPreview,
  type EffectsProps,
  TALENTS,
  TalentPreview,
  talentPreview,
} from "./TalentCards"

const t = text.characterDetail

type Props = EffectsProps & { friendship?: Friendship }

/**
 * The character on their splash art: a banner over the cards, or from 1200 px a column beside
 * them, as tall as the window, with the name on top and the levels at the bottom. The art is dark
 * at its edges in both themes, so everything on it takes the dark theme's colors.
 */
export function CharacterHero({ character, quests, friendship }: Props) {
  const { name, element, rarity } = characterData(character.key)
  return (
    <section
      aria-label={name}
      style={{ "--el": element ? `var(--el-${element})` : "var(--accent)" } as CSSProperties}
      className="dark relative isolate grid h-[104px] grid-cols-[minmax(0,1fr)_auto] grid-rows-2 items-center gap-x-2 overflow-hidden soft-14 border border-border bg-[image:linear-gradient(160deg,color-mix(in_srgb,var(--el)_43%,black),color-mix(in_srgb,var(--el)_12%,var(--art-ground))_55%,var(--background))] py-4 pr-4 pl-[248px] text-foreground min-[1200px]:sticky min-[1200px]:top-[calc(24px/var(--zoom,1))] min-[1200px]:flex min-[1200px]:h-(--pane) min-[1200px]:flex-col min-[1200px]:items-stretch min-[1200px]:justify-between min-[1200px]:p-0"
    >
      <Art characterKey={character.key} />
      <div className="flex min-w-0 items-center gap-2 min-[1200px]:bg-(image:--art-shade-top) min-[1200px]:px-3.5 min-[1200px]:pt-3 min-[1200px]:pb-8">
        {element && (
          <span className="hidden min-[1200px]:flex">
            <ElementIcon element={element} className="size-[26px] text-[12px]" />
          </span>
        )}
        <h1 className="flex min-w-0 font-semibold text-[20px] leading-[1.3] [text-shadow:var(--name-card-text-shadow)] min-[1400px]:text-[24px]">
          <Tip whenCut content={name} className="truncate min-[1200px]:whitespace-normal">
            {name}
          </Tip>
        </h1>
        {rarity !== undefined && <RarityChip rarity={rarity} />}
        <span className="flex min-[1200px]:hidden">
          <ConstellationTag constellation={character.constellation} />
        </span>
      </div>
      {/* No box of its own in the banner, where its parts take their places in the grid. */}
      <div className="contents min-[1200px]:flex min-[1200px]:flex-col min-[1200px]:gap-2.5 min-[1200px]:bg-(image:--art-shade) min-[1200px]:p-3 min-[1200px]:pt-12 min-[1400px]:p-4 min-[1400px]:pt-16">
        <Levels character={character} friendship={friendship} />
        <Glyphs character={character} quests={quests} />
      </div>
    </section>
  )
}

/**
 * The level out of its cap with the constellation and the friendship; in the banner, which has the
 * constellation beside the name, a line of text that ends in the weapon type.
 */
function Levels({ character, friendship }: Omit<Props, "quests">) {
  const { level, ascension, constellation } = character
  const { weapon } = characterData(character.key)
  const cap = t.levelCap(levelCap(ascension, level))
  const line = [
    `${t.talentLevel(level)}${cap}`,
    friendship && t.friendshipLevel(friendship.level),
    weapon && text.game.weaponTypes[weapon],
  ]
    .filter(Boolean)
    .join(" · ")
  return (
    <>
      <Tip
        whenCut
        content={line}
        className="tabular truncate text-[12px] text-muted min-[1200px]:hidden"
      >
        {line}
      </Tip>
      <div className="hidden items-center gap-2 whitespace-nowrap min-[1200px]:flex">
        <span className="tabular flex items-baseline gap-2 text-[12px] text-muted">
          <span className="font-semibold text-[16px] text-foreground">{t.talentLevel(level)}</span>
          <span>{cap}</span>
        </span>
        <ConstellationTag constellation={constellation} />
        {friendship && (
          <span className="ml-auto flex">
            <FriendshipHeart
              friendship={friendship}
              className="font-normal text-[13px] text-foreground [&_svg]:size-3 [&_svg]:text-current"
            />
          </span>
        )}
      </div>
    </>
  )
}

/**
 * The talents with their levels, then the constellations, the activated ones lit; resting the
 * pointer on one tells what it does, as on the growth tab.
 */
function Glyphs({ character, quests }: EffectsProps) {
  const element = characterData(character.key).element
  const { talents } = characterTalents(character.key)
  const list = constellations(character.key)
  const levels = talentLevels(character)
  const lit = element
    ? cn(ELEMENT_TINT[element], ELEMENT_TEXT[element], "border-current")
    : "border-accent bg-(--accent-soft)"
  return (
    <div className="col-start-2 row-span-2 row-start-1 flex flex-col items-end gap-2 min-[1200px]:items-start min-[1200px]:gap-2.5">
      {talents && (
        <div className="flex gap-3.5">
          {TALENTS.map(talent => (
            <HoverPreview
              key={talent}
              preview={<TalentPreview character={character} quests={quests} talent={talent} />}
              previewClassName={talentPreview(talents[talent])}
              className="relative"
            >
              <GameIcon
                icon={talents[talent].icon}
                label={text.game.talents[talent]}
                className="size-[34px] rounded-full border border-(--art-line) bg-(--art-inset) text-[12px] [&_img]:p-1"
              />
              <span
                className={cn(
                  "tabular -right-1.5 -bottom-1 absolute min-w-[18px] rounded-full bg-overlay px-1 text-center font-semibold text-[10px] leading-4 ring-1 ring-border",
                  levels[talent].boosted && "text-(--accent-text)",
                )}
              >
                {levels[talent].total}
              </span>
            </HoverPreview>
          ))}
        </div>
      )}
      {/* Hidden: the tag says how many are activated, and the growth tab names them. */}
      <div aria-hidden className="flex gap-1">
        {list.length > 0 &&
          CONSTELLATIONS.map(n => (
            <HoverPreview
              key={n}
              preview={
                list[n - 1] && <ConstellationPreview character={character} quests={quests} n={n} />
              }
              previewClassName={cellPreview(list[n - 1])}
            >
              <GameIcon
                icon={list[n - 1]?.icon}
                label={String(n)}
                className={cn(
                  "size-[22px] rounded-full border bg-(--art-inset) text-[10px]",
                  n <= character.constellation ? lit : "border-transparent opacity-35",
                )}
              />
            </HoverPreview>
          ))}
      </div>
    </div>
  )
}

/** Those whose splash art has the face too low for the banner. */
const DRAWN_LOW: readonly string[] = ["Chevreuse", "Iansan", "Klee", "Mavuika", "Nahida"]

/**
 * The splash art, fading in over the element's color once loaded; the avatar, enlarged, when no
 * host has it, and nothing when none has that either. In the banner it is as small as it takes to
 * show the faces of both the tallest and the shortest characters, and fades out to the right; the
 * few upright ones are cut off below the face, and those drawn low have it moved up.
 */
function Art({ characterKey }: { characterKey: string }) {
  const { icon } = characterData(characterKey)
  const art = splashArt(characterKey)
  const [loaded, setLoaded] = useState<string>()
  const [failed, setFailed] = useState<readonly string[]>([])
  const picture = [art, icon].find(name => name !== undefined && !failed.includes(name))
  if (picture === undefined) return null
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
      <img
        src={iconUrl(picture)}
        alt=""
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(picture)}
        onError={() => setFailed(names => [...names, picture])}
        className={cn(
          "absolute max-w-none transition-opacity duration-300 ease-out motion-reduce:transition-none",
          loaded !== picture && "opacity-0",
          picture === art && (DRAWN_LOW.includes(characterKey) ? "top-[-97px]" : "top-[-61px]"),
          picture === art
            ? "left-[-264px] h-[360px] w-[720px] object-[50%_10%] object-cover [mask-image:linear-gradient(to_right,#000_62%,transparent_72%)] min-[1200px]:inset-0 min-[1200px]:size-full min-[1200px]:object-[50%_0] min-[1200px]:[mask-image:none]"
            : "top-1 left-12 size-24 min-[1200px]:top-auto min-[1200px]:bottom-28 min-[1200px]:left-1/2 min-[1200px]:h-auto min-[1200px]:w-[min(100%,360px)] min-[1200px]:-translate-x-1/2",
        )}
      />
    </span>
  )
}
