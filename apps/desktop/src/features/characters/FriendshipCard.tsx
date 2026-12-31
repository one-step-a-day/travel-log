// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Check } from "lucide-react"
import { Bar } from "@/components/Bar"
import { Tag } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { MAX_FRIENDSHIP } from "@/domain/friendship"
import { friendshipCardPicture } from "@/domain/overviewData"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { iconUrl } from "@/lib/iconUrl"
import { useArt } from "@/lib/useArt"
import { DetailCard } from "./DetailCard"
import { FriendshipIcon } from "./FriendshipHeart"
import { type Friendship, friendshipLines, friendshipTip } from "./friendship"

const t = text.characterDetail

type Props = { characterKey: string; friendship: Friendship }

/**
 * The friendship level, and below 10 how far into it, the EXP left and the days to 10; beside it
 * the name card the character gives at 10.
 */
export function FriendshipCard({ characterKey, friendship }: Props) {
  const { level, progress } = friendship
  const { art, isShown, onLoad, onError } = useArt(friendshipCardPicture(characterKey))
  const full = level >= MAX_FRIENDSHIP
  return (
    <DetailCard title={t.friendship} className="relative gap-1">
      <div
        className={cn("flex h-7 items-center gap-2", art && "pr-[134px] min-[1200px]:pr-[182px]")}
      >
        <FriendshipIcon friendship={friendship} className="size-5" />
        <span className="tabular font-semibold text-[20px] leading-none">{level}</span>
        {full && <Tag tone="gold">{t.friendshipMax}</Tag>}
        {progress && (
          <Tip content={friendshipTip(friendship)} className="min-w-0 flex-1 py-1">
            <Bar value={progress.percent / 100} className="h-1" />
          </Tip>
        )}
      </div>
      {friendshipLines(friendship).map(line => (
        <p key={line} className="tabular text-[12px] text-muted">
          {line}
        </p>
      ))}
      {art && (
        <Tip
          content={full ? undefined : t.nameCardAhead}
          className={cn(
            "dark absolute top-2.5 right-3.5 h-[58px] w-[120px] overflow-hidden rounded-[10px] text-[11px] text-foreground transition-opacity duration-300 ease-out min-[1200px]:w-[168px] motion-reduce:transition-none",
            !isShown && "opacity-0",
          )}
        >
          <img
            src={iconUrl(art)}
            alt={full ? "" : t.nameCardAhead}
            decoding="async"
            draggable={false}
            onLoad={onLoad}
            onError={onError}
            className={cn("size-full object-cover", !full && "brightness-50")}
          />
          {full && (
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-(image:--name-card-foot) px-2 pt-3 pb-1">
              <Check aria-hidden strokeWidth={3} className="size-[11px] flex-none text-(--ok)" />
              <span className="truncate">{t.nameCardOwned}</span>
            </span>
          )}
        </Tip>
      )}
    </DetailCard>
  )
}
