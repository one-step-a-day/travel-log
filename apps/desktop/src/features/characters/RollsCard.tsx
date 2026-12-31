// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Info } from "lucide-react"
import { Tip } from "@/components/Tip"
import { statName } from "@/domain/names"
import { text } from "@/i18n"
import { cn } from "@/lib/cn"
import { DetailCard } from "./DetailCard"
import { REST } from "./EffectiveRolls"
import { countText, type RollRow, sumRolls } from "./rolls"

const t = text.characterDetail

/** Fainter the less a stat counts, and still seen at the least weight. */
const strength = (weight: number) => 0.25 + 0.75 * Math.min(weight / 100, 1)

/** HP, ATK and DEF as percentages are named as the flat ones; they get a % to tell them apart. */
function rowName(key: string) {
  return key === "hp_" || key === "atk_" || key === "def_" ? `${statName(key)}%` : statName(key)
}

/** The rolls of every stat over the pieces: how many, and how much of them counts. */
export function RollsCard({ rows }: { rows: readonly RollRow[] }) {
  const total = sumRolls(rows)
  const most = Math.max(1, ...rows.map(({ rolls }) => rolls?.count ?? 0))
  return (
    <DetailCard
      title={t.rollsTitle}
      lead={
        <Tip content={t.rollsNote} className="flex rounded-full">
          <Info role="img" aria-label={t.rollsNote} size={13} />
        </Tip>
      }
      aside={
        <span className="tabular">
          {`${t.rollsShort} ${total.effective.toFixed(1)} ${t.rollsOf(countText(total))}`}
        </span>
      }
      className="min-w-0 flex-1"
    >
      <ul aria-hidden className="mb-1 flex flex-wrap gap-x-2 text-[11px] text-muted">
        <Key className="bg-accent">{t.rollsKeys.longer}</Key>
        <Key className="bg-accent opacity-40">{t.rollsKeys.fainter}</Key>
        <Key className={REST}>{t.markNone}</Key>
      </ul>
      <div className="min-h-0 flex-1" style={{ maxHeight: 24 + (rows.length + 1) * 34 }}>
        <table className="h-full w-full table-fixed text-[12px]">
          <colgroup>
            <col className="w-[86px]" />
            <col className="w-[34px]" />
            <col />
            <col className="w-[34px]" />
            <col className="w-[50px]" />
          </colgroup>
          <thead>
            <tr className="h-6 text-[11px] text-muted">
              <th className="text-left font-normal">{t.rollsStat}</th>
              <th className="text-right font-normal">{t.rollsWeight}</th>
              <th colSpan={2} className="text-right font-normal">
                {t.rollsCount}
              </th>
              <th className="text-right font-normal">{t.rollsShort}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, weight, rolls }) => (
              <tr
                key={key}
                className={cn("h-6 border-(--separator) border-t", weight === 0 && "opacity-60")}
              >
                <td>
                  <Tip as="div" whenCut content={rowName(key)} className="truncate">
                    {rowName(key)}
                  </Tip>
                </td>
                <td className="tabular text-right text-muted">{Math.round(weight)}</td>
                {rolls ? (
                  <>
                    <td aria-hidden className="pl-2">
                      <span
                        className={cn("block h-2 rounded-[2px]", weight > 0 ? "bg-accent" : REST)}
                        style={{
                          width: `${(rolls.count / most) * 100}%`,
                          opacity: weight > 0 ? strength(weight) : undefined,
                        }}
                      />
                    </td>
                    <td className="tabular text-right">{countText(rolls)}</td>
                    <td className="tabular text-right font-semibold text-(--accent-text)">
                      {rolls.effective.toFixed(1)}
                    </td>
                  </>
                ) : (
                  <td colSpan={3} className="text-right text-muted">
                    {t.rollsMainOnly}
                  </td>
                )}
              </tr>
            ))}
            <tr className="h-6 border-(--separator) border-t font-semibold">
              <td colSpan={2}>{t.rollsTotal}</td>
              <td aria-hidden className="pl-2">
                <span className={cn("block h-2 overflow-hidden rounded-[2px]", REST)}>
                  <span
                    className="block h-full bg-accent"
                    style={{ width: `${(total.effective / Math.max(total.count, 1)) * 100}%` }}
                  />
                </span>
              </td>
              <td className="tabular text-right">{countText(total)}</td>
              <td className="tabular text-right text-(--accent-text)">
                {total.effective.toFixed(1)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-auto pt-2 text-[11px] text-muted">{t.markSource}</p>
    </DetailCard>
  )
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <li className="flex items-center gap-1">
      <span className={cn("h-1.5 w-3.5 rounded-[2px]", className)} />
      {children}
    </li>
  )
}
