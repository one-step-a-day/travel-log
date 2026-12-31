// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { BackRow } from "@/components/BackRow"
import { Tip } from "@/components/Tip"
import { text } from "@/i18n"
import { navigate } from "@/lib/route"
import type { Neighbors } from "./detail"

const t = text.characterDetail

/**
 * The way back to the list, the tabs (`children`), and on the right the character's place in the
 * list with the previous and next buttons. Without an order only the way back shows.
 */
export function DetailHeader({ order, children }: { order?: Neighbors; children?: ReactNode }) {
  return (
    <BackRow label={t.back} onPress={() => navigate("characters")}>
      {children}
      {order && (
        <div className="ml-auto flex items-center gap-3">
          <span className="tabular text-[12px] text-muted">
            {t.position(order.at, order.total)}
          </span>
          <Step label={t.previous} to={order.previous}>
            <ChevronLeft aria-hidden />
          </Step>
          <Step label={t.next} to={order.next}>
            <ChevronRight aria-hidden />
          </Step>
        </div>
      )}
    </BackRow>
  )
}

function Step({ label, to, children }: { label: string; to: string; children: ReactNode }) {
  return (
    <Tip content={label} className="contents">
      <Button
        variant="outline"
        isIconOnly
        size="sm"
        aria-label={label}
        onPress={() => navigate("characters", to)}
      >
        {children}
      </Button>
    </Tip>
  )
}
