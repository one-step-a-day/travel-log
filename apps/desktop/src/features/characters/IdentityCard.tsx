// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { ReactNode } from "react"
import { Panel } from "@/components/Panel"
import { characterData, characterProfile } from "@/domain/names"
import { text } from "@/i18n"
import { formatDate } from "@/lib/format"
import { GuideLinks } from "./GuideLinks"
import { RevealOnHover } from "./RevealOnHover"

const t = text.characterDetail

type Props = { characterKey: string; obtainedAt?: number }

/** Who the character is, in one strip: title, Vision, constellation, weapon type and join date. */
export function IdentityCard({ characterKey, obtainedAt }: Props) {
  const { element, weapon } = characterData(characterKey)
  const profile = characterProfile(characterKey)
  return (
    <Panel
      aria-label={t.info}
      className="min-h-[54px] flex-row flex-wrap items-center gap-x-[22px] gap-y-1.5 soft-14 px-3.5 py-2 text-[12px] text-muted empty:hidden"
    >
      {profile?.title && <Fact label={t.identity.title}>{profile.title}</Fact>}
      {profile && element && (
        <Fact
          label={
            <RevealOnHover
              shown={profile.vision || t.identity.vision}
              revealed={profile.visionRevealed}
            />
          }
        >
          {text.game.elements[element]}
        </Fact>
      )}
      {profile && (
        <Fact label={t.identity.constellation}>
          <RevealOnHover shown={profile.constellation} revealed={profile.constellationRevealed} />
        </Fact>
      )}
      {weapon && <Fact label={t.weapon}>{text.game.weaponTypes[weapon]}</Fact>}
      {obtainedAt !== undefined && (
        <Fact label={t.identity.joined}>
          <span className="tabular">{formatDate(obtainedAt)}</span>
        </Fact>
      )}
      <GuideLinks characterKey={characterKey} />
    </Panel>
  )
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      {label}
      <span className="text-[13px] text-foreground">{children}</span>
    </span>
  )
}
