// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { text } from "@/i18n"
import type { GameNotice } from "@/lib/backend/notices"
import { formatDateTime } from "@/lib/format"

/** The home page's sub-page, as in #/home/timeline: the event timeline. */
export const TIMELINE = "timeline"

/** When a notice starts and ends, for its tip. */
export const noticePeriod = (notice: Pick<GameNotice, "start" | "end">) =>
  text.home.notices.period(formatDateTime(notice.start), formatDateTime(notice.end))
