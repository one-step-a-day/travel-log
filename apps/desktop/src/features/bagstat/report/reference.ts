// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The report is written in Chinese whatever language the app is in, so its
 * growth block reads the Chinese generated tables. Under a Chinese UI those
 * are the tables already loaded; under another UI they are loaded on demand
 * right before a report is built.
 */

import { collection, names, overview } from "@/domain/gameData"
import { lang } from "@/i18n"

type ZhNames = typeof import("@/generated/zh/names.json")
type ZhCollection = typeof import("@/generated/zh/collection.json")
type ZhOverview = typeof import("@/generated/zh/overview.json")

export type ReportReference = {
  names: ZhNames
  collection: ZhCollection
  overview: ZhOverview
}

let current: ReportReference = { names, collection, overview }
let ready = lang === "zh"
let pending: Promise<void> | undefined

export function reportReference(): ReportReference {
  return current
}

/** Loads the Chinese tables for a report written under another UI language. */
export async function ensureReportReference(): Promise<void> {
  if (ready) return
  pending ??= (async () => {
    const [zhNames, zhCollection, zhOverview] = await Promise.all([
      import("@/generated/zh/names.json"),
      import("@/generated/zh/collection.json"),
      import("@/generated/zh/overview.json"),
    ])
    current = {
      names: zhNames.default,
      collection: zhCollection.default,
      overview: zhOverview.default,
    }
    ready = true
  })().catch((error: unknown) => {
    pending = undefined
    throw error
  })
  await pending
}
