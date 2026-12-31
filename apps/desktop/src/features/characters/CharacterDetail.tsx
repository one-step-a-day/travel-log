// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { useMemo } from "react"
import { Notice, type NoticeTone } from "@/components/Notice"
import { Segmented } from "@/components/Segmented"
import { TabFrame } from "@/components/TabFrame"
import type { Account } from "@/domain/account"
import { artifactMarks } from "@/domain/artifactMark"
import { wielderKey } from "@/domain/builds"
import { weightsOf } from "@/domain/gear"
import type { Character } from "@/domain/good"
import { travelerGains } from "@/domain/travelerGains"
import { useEmptyBody } from "@/features/overview/emptyBody"
import { text } from "@/i18n"
import { useCurrentAccount, usePreviousAccount } from "@/stores/accountStore"
import { DETAIL_VIEWS, useCharacterListStore } from "@/stores/characterListStore"
import { useSnapshotStore } from "@/stores/snapshotStore"
import { useGear } from "@/stores/useGear"
import { ownerOf } from "@/stores/useSolo"
import { ArtifactsView } from "./ArtifactsView"
import { CharacterHero } from "./CharacterHero"
import { CharacterRail } from "./CharacterRail"
import { cardInfos } from "./cardInfo"
import { characterChanges } from "./changes"
import { DetailHeader } from "./DetailHeader"
import { comparedAccount, detailOrder, neighbors } from "./detail"
import { useDetailZoom, zoomed } from "./detailZoom"
import { useFriendships } from "./friendship"
import { GrowthView } from "./GrowthView"
import { OverviewView } from "./OverviewView"
import { useSuggested } from "./useSuggested"

const t = text.characterDetail

/**
 * One character's details: the way back, the tabs and the previous and next buttons on top; below,
 * the list as a column of avatars, the character on their art, and the tab's cards. Blocks are
 * direct children of the page's root so they rise in one after another.
 */
export function CharacterDetail({ characterKey }: { characterKey: string }) {
  const snapshots = useSnapshotStore(s => s.snapshots)
  const loadError = useSnapshotStore(s => s.loadError)
  const emptyBody = useEmptyBody()
  const { snapshot, entry, account } = useCurrentAccount()
  const compared = comparedAccount(usePreviousAccount())

  const character = account?.characters.find(c => c.key === characterKey)
  let notice: { title: string; detail?: string; tone?: NoticeTone } | undefined
  if (loadError && !snapshots) {
    notice = { title: text.overview.loadFailed, detail: loadError, tone: "err" }
  } else if (snapshots?.length === 0) {
    notice = { title: text.overview.emptyTitle, detail: emptyBody }
  } else if (snapshot && (!snapshot.hasRaw || entry?.status === "summaryOnly")) {
    notice = { title: text.snapshot.summaryOnly }
  } else if (entry?.status === "failed") {
    notice = { title: text.snapshot.loadFailed, detail: entry.message, tone: "err" }
  } else if (account && !character) {
    notice = { title: text.characterDetail.notFound(characterKey) }
  }

  return (
    // --pane: the height below the title bar, the page's padding and the header row with its gap
    // (33 + 24 + 36 + 12 + 24 px).
    <div className="flex flex-col gap-3 p-6 [--pane:calc(100vh-129px)]">
      {account && character ? (
        <Detail
          account={account}
          uid={snapshot?.uid ?? undefined}
          owner={ownerOf(snapshot)}
          character={character}
          previous={compared}
        />
      ) : (
        <>
          <DetailHeader />
          {notice && <Notice title={notice.title} detail={notice.detail} tone={notice.tone} />}
        </>
      )}
    </div>
  )
}

type Props = {
  account: Account
  uid: number | undefined
  /** Whose account it is, for the optimizer. */
  owner: string
  character: Character
  /** The account to compare with; undefined while it is read, null when there is none. */
  previous: Account | null | undefined
}

const ID_BASE = "character-detail"

function Detail({ account, uid, owner, character, previous }: Props) {
  const view = useCharacterListStore(s => s.detailView)
  const filters = useCharacterListStore(s => s.filters)
  const sort = useCharacterListStore(s => s.sort)
  const { key } = character
  const gear = useGear()
  const infos = useMemo(() => cardInfos(account, gear), [account, gear])
  const friendship = useFriendships(account).get(character.key)
  const order = detailOrder(account.characters, filters, sort, infos, key)
  const wielder = wielderKey(key)
  const weapon = account.weapons.find(w => w.location === wielder)
  const artifacts = account.artifacts.filter(a => a.location === wielder)
  const marks = artifactMarks(character, weapon, artifacts, weightsOf(gear, key))
  const gains = wielder === "Traveler" ? travelerGains(account) : undefined
  const changes = previous && characterChanges(account, previous, key)
  const suggested = useSuggested({ account, gear, owner }, key, view !== "growth")
  const zoom = useDetailZoom()

  return (
    <>
      <DetailHeader
        order={neighbors(
          order.map(c => c.key),
          key,
        )}
      >
        <Segmented
          mode="tab"
          idBase={ID_BASE}
          label={t.viewLabel}
          value={view}
          options={DETAIL_VIEWS.map(value => ({ value, label: t.views[value] }))}
          onPick={useCharacterListStore.getState().setDetailView}
        />
      </DetailHeader>
      <div className="flex items-start gap-3">
        <CharacterRail characters={order} selected={key} />
        {/* Keyed, so each character's cards are new and rise in through the
            page's entrance styles. Those move the glass panels themselves:
            opacity on an ancestor would cut them off from the glow behind.
            The art takes the width the cards, at most 900 px, leave. */}
        <div
          key={key}
          style={zoomed(zoom.page)}
          className="grid min-w-0 flex-1 items-start gap-2.5 min-[1200px]:grid-cols-[240px_minmax(0,1fr)] min-[1400px]:grid-cols-[minmax(300px,1fr)_minmax(0,900px)]"
        >
          <CharacterHero
            character={character}
            quests={account.collections?.quests}
            friendship={friendship}
          />
          <TabFrame
            value={view}
            order={DETAIL_VIEWS}
            idBase={ID_BASE}
            className="min-w-0"
            render={of =>
              of === "overview" ? (
                <OverviewView
                  account={account}
                  gear={gear}
                  uid={uid}
                  character={character}
                  weapon={weapon}
                  artifacts={artifacts}
                  marks={marks}
                  gains={gains}
                  suggested={suggested}
                />
              ) : of === "artifacts" ? (
                <ArtifactsView
                  characterKey={key}
                  weapon={weapon}
                  artifacts={artifacts}
                  marks={marks}
                  suggested={suggested}
                />
              ) : (
                <GrowthView
                  account={account}
                  uid={uid}
                  character={character}
                  weapon={weapon}
                  friendship={friendship}
                  changes={changes}
                  zoom={zoom}
                />
              )
            }
          />
        </div>
      </div>
    </>
  )
}
