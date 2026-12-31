// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useMemo } from "react"
import type { Account } from "@/domain/account"
import type { Character, Weapon } from "@/domain/good"
import type { Labeled } from "@/lib/format"
import { ChangesCard } from "./ChangesCard"
import { type DetailZoom, zoomed } from "./detailZoom"
import { FriendshipCard } from "./FriendshipCard"
import type { Friendship } from "./friendship"
import { IdentityCard } from "./IdentityCard"
import { NeedCard } from "./NeedCard"
import { needOf } from "./need"
import { ConstellationCard, TalentsCard } from "./TalentCards"
import { WeaponCard } from "./WeaponCard"
import { WishesCard } from "./WishesCard"

type Props = {
  account: Account
  uid: number | undefined
  character: Character
  weapon?: Weapon
  friendship?: Friendship
  /** Undefined while the previous snapshot is read. */
  changes: Labeled[] | null | undefined
  zoom: DetailZoom
}

const COLUMN = "flex min-w-0 flex-col gap-2.5 [&>:last-child]:flex-1"

/**
 * The growth tab: who the character is, how far they are raised, and what is left to raise. The
 * last card of each column reaches down to the end of the art beside them.
 */
export function GrowthView(props: Props) {
  const { account, uid, character, weapon, friendship, changes, zoom } = props
  const { key } = character
  const need = useMemo(() => needOf(account, key), [account, key])
  const quests = account.collections?.quests
  return (
    <div
      // A list of materials needs the height; without one, the cards are as large as the other tabs'.
      style={zoomed(need?.rows.length ? zoom.growth : zoom.page, zoom.page)}
      className="flex flex-col gap-2.5 min-[1200px]:min-h-(--pane)"
    >
      <IdentityCard characterKey={key} obtainedAt={account.characterInfo.get(key)?.obtainedAt} />
      <div className="grid flex-1 grid-cols-2 gap-2.5">
        <div className={COLUMN}>
          <TalentsCard character={character} quests={quests} />
          <NeedCard account={account} uid={uid} characterKey={key} need={need} />
          {changes !== undefined && <ChangesCard changes={changes} />}
        </div>
        <div className={COLUMN}>
          <ConstellationCard character={character} quests={quests} />
          <WeaponCard weapon={weapon} />
          {friendship && <FriendshipCard characterKey={key} friendship={friendship} />}
          {uid !== undefined && <WishesCard uid={uid} characterKey={key} />}
        </div>
      </div>
    </div>
  )
}
