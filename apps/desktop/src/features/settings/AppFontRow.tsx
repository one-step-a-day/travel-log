// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Type } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { LabeledSelect, type SelectOption } from "@/components/LabeledSelect"
import { Row } from "@/components/SettingRow"
import { text } from "@/i18n"
import { type AppFontLabels, appFontChoices, appFontPreviewStack } from "@/lib/appFont"
import { installedFonts } from "@/lib/backend/report"
import { useAppearanceStore } from "@/stores/appearanceStore"

const t = text.settings
const LABELS: AppFontLabels = {
  defaultLabel: t.fontDefault,
  systemLabel: t.fontSystem,
  installedLabel: count => t.fontInstalled(count),
}

/**
 * The settings row for the whole app's interface font, below language.
 * Its list and stored choice are its own: `bagstatFont` on the travel log page
 * still picks only the font exported reports ask for.
 */
export function AppFontRow() {
  const chosen = useAppearanceStore(s => s.font)
  const [fonts, setFonts] = useState<string[] | null>(null)
  const reloadFonts = useCallback(() => {
    installedFonts()
      .then(setFonts)
      .catch(() => setFonts([]))
  }, [])
  useEffect(() => {
    reloadFonts()
  }, [reloadFonts])

  const options: SelectOption[] = useMemo(
    () =>
      appFontChoices(fonts, chosen, LABELS).map(option => ({
        ...option,
        icon: (
          <span
            className="flex size-full items-center justify-center text-[12px] leading-none"
            style={{ fontFamily: appFontPreviewStack(option.value) }}
          >
            Aa
          </span>
        ),
      })),
    [fonts, chosen],
  )

  return (
    <Row title={t.font} hint={t.fontHint}>
      <LabeledSelect
        label={t.font}
        mark={<Type aria-hidden className="size-3.5 flex-none text-muted" />}
        value={chosen}
        options={options}
        onOpenChange={open => {
          if (open) reloadFonts()
        }}
        onChange={next => useAppearanceStore.getState().setFont(next)}
        className="w-56 flex-none"
      />
    </Row>
  )
}
