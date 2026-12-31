// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import planner from "@/generated/game/planner.json"
import { lang } from "@/i18n"

/**
 * The generated game data in the UI's language. Each file with text is there twice, under
 * generated/zh/ and generated/en/, with the same entries, ids and numbers: only the text differs,
 * and only the language in use is loaded. Planner costs have no text.
 */

export { planner }

const en = lang === "en"

export const names: typeof import("@/generated/zh/names.json") = (
  en ? await import("@/generated/en/names.json") : await import("@/generated/zh/names.json")
).default

export const overview: typeof import("@/generated/zh/overview.json") = (
  en ? await import("@/generated/en/overview.json") : await import("@/generated/zh/overview.json")
).default

export const collection: typeof import("@/generated/zh/collection.json") = (
  en
    ? await import("@/generated/en/collection.json")
    : await import("@/generated/zh/collection.json")
).default

export const activities: typeof import("@/generated/zh/activities.json") = (
  en
    ? await import("@/generated/en/activities.json")
    : await import("@/generated/zh/activities.json")
).default

export const wishes: typeof import("@/generated/zh/wishes.json") = (
  en ? await import("@/generated/en/wishes.json") : await import("@/generated/zh/wishes.json")
).default
