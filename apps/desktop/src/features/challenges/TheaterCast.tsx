// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Star } from "lucide-react"
import { Face } from "@/components/Faces"
import { Tip } from "@/components/Tip"
import type { ArcanaChallenge } from "@/domain/account"
import { lookup } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { Section } from "./period"
import type { CastGroup } from "./theater"

const t = text.challengePage.theater

/** Some of a season's cast by face and name, each with what sets it apart. */
export function Cast({ title, hint, members }: CastGroup) {
  return (
    <Section title={title} hint={hint}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-x-2 gap-y-3">
        {members.map(({ key, mark, guest }) => {
          const { name } = lookup("characters", key)
          return (
            <li key={key} className="flex min-w-0 flex-col items-center gap-1.5 text-[12px]">
              <span className="relative flex">
                {/* Hidden: the name under it says the same. */}
                <span aria-hidden className="contents">
                  <Face
                    of={key}
                    className={cn(
                      "size-12 text-[16px]",
                      guest && "border-(--gold-fg)",
                      mark === "supporting" && "border-(--accent-text)",
                    )}
                  />
                </span>
                {mark && (
                  <Tip
                    content={t.markTips[mark]}
                    className={cn(
                      "-bottom-1.5 -translate-x-1/2 absolute left-1/2 h-[15px] whitespace-nowrap rounded-full bg-overlay px-1.5 text-[10px] leading-[15px] ring-1 ring-border",
                      mark === "supporting" ? "text-(--accent-text)" : "text-muted",
                    )}
                  >
                    {t.marks[mark]}
                  </Tip>
                )}
              </span>
              <Tip whenCut content={name} className="max-w-full truncate">
                {name}
              </Tip>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** Lunar Mode's Arcana Challenges played: whether each won its Stella, and its team. */
export function ArcanaTeams({ challenges }: { challenges: readonly ArcanaChallenge[] }) {
  return (
    <Section title={t.arcana}>
      <ul className="grid gap-2 @[640px]/detail:grid-cols-2">
        {challenges.map(({ won, team }, i) => {
          const label = text.challenges.arcanaStates[won ? "starred" : "missed"]
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: told apart by place only
              key={i}
              className="glass-inset flex items-center gap-3 soft-12 bg-surface-secondary px-3 py-2.5"
            >
              <Tip role="img" aria-label={label} content={label} className="flex flex-none">
                <Star
                  aria-hidden
                  strokeWidth={1.5}
                  className={cn(
                    "size-5",
                    won ? "fill-current text-(--gold-fg)" : "text-muted opacity-60",
                  )}
                />
              </Tip>
              <ul className="flex min-w-0 flex-wrap gap-2">
                {team.map(key => {
                  const { name } = lookup("characters", key)
                  return (
                    <Tip as="li" key={key} role="img" aria-label={name} content={name}>
                      <Face of={key} className="size-10 text-[14px]" />
                    </Tip>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
