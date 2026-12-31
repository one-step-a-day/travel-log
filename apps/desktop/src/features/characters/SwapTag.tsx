// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { ArrowLeftRight } from "lucide-react"
import { tagClass } from "@/components/Tag"
import { Tip } from "@/components/Tip"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"

type Props = {
  /** How much more the change does, as in "+3.9%". */
  by?: string
  /** Says "Can swap" before the number as well, which otherwise stands alone. */
  isNamed?: boolean
  className?: string
}

/** Marks a piece the optimizer would change. */
export function SwapTag({ by, isNamed, className }: Props) {
  const name = text.characterDetail.swappable
  return (
    <Tip
      content={by && text.gear.pieces.backTip}
      className={cn(
        tagClass({ tone: "ok" }),
        "tabular h-5 gap-1 rounded-full font-semibold",
        className,
      )}
    >
      <ArrowLeftRight aria-hidden size={11} />
      {by ? (
        <>
          <span className={isNamed ? undefined : "sr-only"}>{name}</span>
          {by}
        </>
      ) : (
        name
      )}
    </Tip>
  )
}
