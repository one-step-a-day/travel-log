// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The bag statistics report's file: what the report project knows about the
 * account, and writing the report itself.
 */

import { call, isNumber, isRecord, protocolError } from "@/lib/backend/shared"

/** The account's active days at a known date; the days since are added to it. */
export type ReportBaseline = { date: string; value: number }

/** The report project's note of the account's active days; null when it has none. */
export async function bagstatReportBaseline(): Promise<ReportBaseline | null> {
  const value = await call("bagstat_report_baseline")
  if (value === null) return null
  if (isRecord(value) && typeof value.date === "string" && isNumber(value.value)) {
    return { date: value.date, value: value.value }
  }
  throw protocolError("report baseline")
}

/** Writes the report to the desktop and opens it; says where it is. */
export async function exportBagstatReport(
  html: string,
  fileName: string,
): Promise<{ path: string; missingIcons: number }> {
  const value = await call("export_bagstat_report", { html, fileName })
  if (isRecord(value) && typeof value.path === "string" && isNumber(value.missingIcons)) {
    return { path: value.path, missingIcons: value.missingIcons }
  }
  throw protocolError("report export")
}
