// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { CalendarClock, Sparkles } from "lucide-react"
import { CardEmpty } from "@/components/CardEmpty"
import { CardHeader } from "@/components/CardHeader"
import { LinkButton } from "@/components/LinkButton"
import { Panel } from "@/components/Panel"
import { Tip } from "@/components/Tip"
import { serverMonthDay, serverZone, type Zone } from "@/domain/gameTime"
import { type ShownNotice, shownNotices } from "@/domain/notices"
import { formatCountdown } from "@/features/tasks/taskText"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { formatDateTime } from "@/lib/format"
import { navigate } from "@/lib/route"
import { useNoticeStore, useNotices } from "@/stores/noticeStore"
import { usePublicDataStore } from "@/stores/publicDataStore"
import { noticePeriod, TIMELINE } from "./parts"
import { WishTile } from "./WishTile"

const t = text.home.wishes
const n = text.home.notices

type Props = { uid: number | null; now: number; className?: string }

/**
 * The wishes running, by the game's notices, two to a row with the last of an odd number across
 * the card, and below them what the notices say starts next; the rest of them is on the timeline.
 * The time left is in the header, or on each wish when they do not end together.
 */
export function WishesCard({ uid, now, className }: Props) {
  // Which wish a notice is of, and its items, come from the wish data.
  usePublicDataStore(s => s.wishes)
  const shown = shownNotices(useNotices(uid), now)
  const fetchedAt = useNoticeStore(s => s.fetchedAt)
  const read = fetchedAt !== null
  const failed = useNoticeStore(s => s.failed)
  const wishes = shown.filter(notice => notice.wish && notice.start <= now)
  const coming = shown.filter(notice => notice.start > now).toSorted((a, b) => a.start - b.start)
  const [first] = wishes
  const together = wishes.every(wish => wish.end === first?.end)
  return (
    <Panel aria-label={t.title} className={cn("min-w-0 gap-0 px-4 pt-3 pb-3", className)}>
      <CardHeader
        title={t.title}
        icon={Sparkles}
        tone="gold"
        lead={
          first &&
          together && (
            <span className="tabular ml-auto text-[11px] text-muted">
              {t.left(formatCountdown(first.end - now))}
            </span>
          )
        }
      >
        <LinkButton label={text.home.timeline} onPress={() => navigate("home", TIMELINE)} />
      </CardHeader>
      {wishes.length + coming.length === 0 ? (
        <CardEmpty icon={Sparkles}>
          {failed
            ? read && fetchedAt !== null
              ? n.stale(formatDateTime(fetchedAt))
              : n.failed
            : read
              ? t.none
              : t.reading}
        </CardEmpty>
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          {wishes.length > 0 && (
            <ul className="grid flex-1 auto-rows-[minmax(76px,1fr)] grid-cols-2 gap-2">
              {wishes.map((wish, i) => (
                <WishTile
                  key={wish.id}
                  wish={wish}
                  now={now}
                  showLeft={!together}
                  wide={i === wishes.length - 1 && wishes.length % 2 === 1}
                />
              ))}
            </ul>
          )}
          {coming.length > 0 && (
            <ul className="flex flex-col gap-2">
              {coming.map(notice => (
                <Coming key={notice.id} notice={notice} now={now} zone={serverZone(uid)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  )
}

type ComingProps = { notice: ShownNotice; now: number; zone: Zone }

/** A wish or an event that has not started: its day on the account's server, and how long till then. */
function Coming({ notice, now, zone }: ComingProps) {
  return (
    <Tip
      as="li"
      content={[notice.label, notice.detail, noticePeriod(notice)].filter(Boolean).join("\n")}
      className="flex items-center gap-2 rounded-[8px] border border-(--field-border) border-dashed px-3 py-2 text-[12px]"
    >
      <CalendarClock aria-hidden size={16} className="flex-none text-muted" />
      <span className="min-w-0 truncate font-semibold">{notice.label}</span>
      <span className="tabular flex-none text-muted">
        {t.starts(serverMonthDay(notice.start, zone))}
      </span>
      <span className="tabular ml-auto flex-none">
        {t.startsIn(formatCountdown(notice.start - now))}
      </span>
    </Tip>
  )
}
