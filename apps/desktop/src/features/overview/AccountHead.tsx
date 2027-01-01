// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { GameIcon } from "@/components/GameIcon"
import { Panel } from "@/components/Panel"
import { ProfileAvatar } from "@/components/ProfileAvatar"
import { RollingNumber } from "@/components/RollingNumber"
import { Tip } from "@/components/Tip"
import { UidLine } from "@/components/UidLine"
import type { Account, Player } from "@/domain/account"
import { lookup } from "@/domain/names"
import { nameCardPicture } from "@/domain/overviewData"
import { text } from "@/i18n"
import type { Snapshot } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { formatNumber } from "@/lib/format"
import { iconUrl } from "@/lib/iconUrl"
import { useArt } from "@/lib/useArt"
import { type Stock, stock } from "./stock"

type Props = { account: Account | undefined; snapshot: Snapshot; older: Snapshot[] }

/** The Fates shown beside Mora and Primogems where there is room. */
const FATES = ["IntertwinedFate", "AcquaintFate"]

/**
 * Who the account is, on its name card: avatar, name, ranks, UID, birthday and signature, and at
 * the right what it holds. A snapshot without its export has only what it holds.
 *
 * The name card is dark behind the text in both themes, so with it the head takes the dark theme's
 * colors. The art fades in once loaded; where no host has it, the head keeps its own look.
 */
export function AccountHead({ account, snapshot, older }: Props) {
  const player = account?.player
  const card = player?.nameCard === undefined ? undefined : nameCardPicture(player.nameCard)
  const { art, isShown, onLoad, onError } = useArt(card)
  const primogems = stock(snapshot, older, "primogems")
  const mora = stock(snapshot, older, "mora")
  // Both are an older snapshot's or neither is, so one line says it for the two.
  const borrowed = primogems.borrowed ? primogems.note : mora.borrowed ? mora.note : undefined
  // A file without materials knows no count of them, which is not none.
  const fates = account && account.materials.size > 0 ? account.materials : undefined
  return (
    <Panel
      aria-label={text.account.label}
      className={cn(
        "relative isolate flex-row flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden px-5 py-3",
        account ? "min-h-[124px]" : "self-start",
        isShown && "dark border-(--art-line) text-foreground [--muted:var(--name-card-muted)]",
        account &&
          !isShown &&
          "bg-[image:linear-gradient(100deg,color-mix(in_oklab,var(--accent)_24%,transparent),transparent_58%)]",
      )}
    >
      {art && (
        // On a layer of its own: drawn with the panel, so wide and low a picture in rounded corners
        // shows broken light lines from corner to corner on some graphics cards.
        <span
          aria-hidden
          className={cn(
            "-z-10 absolute inset-0 will-change-[opacity] transition-opacity duration-300 ease-out motion-reduce:transition-none",
            !isShown && "opacity-0",
          )}
        >
          <img
            src={iconUrl(art)}
            alt=""
            decoding="async"
            draggable={false}
            onLoad={onLoad}
            onError={onError}
            className="size-full object-cover object-[60%_38%]"
          />
          <span className="absolute inset-0 bg-(image:--name-card-shade)" />
        </span>
      )}
      {account && <Identity player={player} onArt={isShown} />}
      <div
        className={cn(
          "flex flex-none flex-col items-end gap-1",
          account && "ml-auto soft-12 px-5 py-2.5",
          account && (isShown ? "bg-(--name-card-strip)" : "glass-inset bg-surface-secondary"),
        )}
      >
        <dl className="flex gap-7">
          <Held item="Primogem" stock={primogems} />
          <Held item="Mora" stock={mora} />
          {account &&
            FATES.map(key => (
              <Held
                key={key}
                item={key}
                stock={{ value: fates ? formatNumber(fates.get(key) ?? 0) : text.number.missing }}
                className="@max-[1000px]/overview:hidden"
              />
            ))}
        </dl>
        {borrowed && <p className="text-[11px] text-muted">{borrowed}</p>}
      </div>
    </Panel>
  )
}

/** Avatar, name and ranks, then the UID, the birthday and the signature on one line. */
function Identity({ player, onArt }: { player: Player | undefined; onArt: boolean }) {
  const birthday = player?.birthday
  return (
    <div className="flex min-w-0 flex-[1_1_320px] items-center gap-3">
      <ProfileAvatar
        picture={player?.profilePicture}
        frame={player?.profileFrame}
        label={player?.nickname ?? ""}
        size="large"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2
            className={cn(
              "truncate font-semibold text-[20px] leading-[1.3]",
              onArt && "[text-shadow:var(--name-card-text-shadow)]",
            )}
          >
            {player?.nickname ?? text.number.missing}
          </h2>
          <Rank label={text.account.ar} value={player?.ar} onArt={onArt} />
          <Rank label={text.account.wl} value={player?.wl} onArt={onArt} />
        </div>
        {/* One line: a long signature is cut short and whole in its tip. */}
        <div className="flex min-w-0 items-center gap-2 text-[12px] text-muted">
          <UidLine
            uid={player?.uid}
            className="flex-none"
            buttonClassName={cn("size-[26px]", onArt && "hover:bg-white/15 hover:text-white")}
          />
          {birthday && (
            <>
              <span aria-hidden>·</span>
              <span className="flex-none">
                {text.account.birthday(birthday.month, birthday.day)}
              </span>
            </>
          )}
          {player?.signature && (
            <>
              <span aria-hidden>·</span>
              <Tip whenCut content={player.signature} className="min-w-0 truncate">
                {player.signature}
              </Tip>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

type RankProps = { label: string; value: number | undefined; onArt: boolean }

/** Adventure Rank or World Level in a pill beside the name. */
function Rank({ label, value, onArt }: RankProps) {
  return (
    <span
      className={cn(
        "flex flex-none items-baseline gap-1 whitespace-nowrap rounded-full px-2 py-px text-[11px]",
        onArt
          ? "bg-white/15 text-[#f4ecdc]"
          : "bg-[color-mix(in_oklab,var(--foreground)_9%,transparent)] text-muted",
      )}
    >
      {label}
      <span className="tabular font-semibold text-[13px] text-foreground">
        {value === undefined ? text.number.missing : formatNumber(value)}
      </span>
    </span>
  )
}

type HeldProps = { item: string; stock: Stock; className?: string }

/** One thing the account holds: its icon and name over the count. */
function Held({ item, stock: held, className }: HeldProps) {
  const { name, icon } = lookup("materials", item)
  return (
    <div className={cn("flex flex-col items-end whitespace-nowrap", className)}>
      <dt className="flex items-center gap-1 text-[13px] text-muted">
        {/* Hidden: the name follows it. */}
        <span aria-hidden className="contents">
          <GameIcon icon={icon} label={name} placeholder="" className="size-4" />
        </span>
        {name}
      </dt>
      <dd className={cn("tabular font-semibold text-[20px]", held.borrowed && "text-muted")}>
        {held.number === undefined ? (
          held.value
        ) : (
          <RollingNumber text={held.value} value={held.number} />
        )}
      </dd>
    </div>
  )
}
