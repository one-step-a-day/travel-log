// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ProfileAvatar } from "@/components/ProfileAvatar"
import { text } from "@/i18n"
import { accountName, shownGroup, useAccountStore } from "@/stores/accountStore"
import { useCaptureStore } from "@/stores/captureStore"

/** The account whose data the page shows, when more than one account exists. */
export function AccountScopeChip() {
  const accounts = useAccountStore(s => s.accounts)
  const group = useAccountStore(shownGroup)
  const names = useAccountStore(s => s.names)
  const faces = useAccountStore(s => s.faces)
  if (accounts.length <= 1 || !group) return null
  const name = accountName(accounts, names, group.token) ?? text.accounts.unnamed(1)
  const face = faces[group.token]
  const tail = group.uid === null ? null : String(group.uid).slice(-4)
  return (
    <button
      type="button"
      title={text.accounts.scopeSwitch(name)}
      onClick={() => useCaptureStore.getState().setPanelOpen(true)}
      className="flex h-8 max-w-[220px] flex-none cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-2.5 text-left transition-colors duration-150 hover:bg-default/60 focus-visible:outline-2 focus-visible:outline-(--focus) focus-visible:outline-offset-2 motion-reduce:transition-none"
    >
      <span aria-hidden className="flex flex-none">
        <ProfileAvatar picture={face?.picture} frame={face?.frame} label={name} size="small" />
      </span>
      <span className="min-w-0 truncate font-semibold text-[12px]">{name}</span>
      {tail && <span className="tabular flex-none text-[11px] text-muted">UID ••••{tail}</span>}
    </button>
  )
}
