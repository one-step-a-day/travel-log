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

/** The game's own names for the areas, by area id; empty when the data cache is not there. */
export async function bagstatReportAreas(): Promise<Record<string, string>> {
  const value = await call("bagstat_report_areas")
  if (!isRecord(value)) throw protocolError("report areas")
  const names: Record<string, string> = {}
  for (const [id, name] of Object.entries(value)) {
    if (typeof name === "string") names[id] = name
  }
  return names
}

/** The workbook's parts, and the name it is written under. */
export type ReportBook = { name: string; entries: Record<string, string> }

/** Where the pictures go, and which of them. */
export type ReportImages = {
  dir: string
  stem: string
  sections: boolean
  preview: boolean
  small: boolean
}

/**
 * Writes the report to the desktop and opens it, with the workbook and the
 * pictures the page asked for beside it; says where each of them is, or why
 * it was not written.
 */
export async function exportBagstatReport(
  html: string,
  fileName: string,
  book: ReportBook | null,
  images: ReportImages | null,
): Promise<{
  path: string
  missingIcons: number
  bookPath: string | null
  bookError: string | null
  imagesPath: string | null
  imagesError: string | null
}> {
  const value = await call("export_bagstat_report", { html, fileName, book, images })
  if (isRecord(value) && typeof value.path === "string" && isNumber(value.missingIcons)) {
    return {
      path: value.path,
      missingIcons: value.missingIcons,
      bookPath: typeof value.bookPath === "string" ? value.bookPath : null,
      bookError: typeof value.bookError === "string" ? value.bookError : null,
      imagesPath: typeof value.imagesPath === "string" ? value.imagesPath : null,
      imagesError: typeof value.imagesError === "string" ? value.imagesError : null,
    }
  }
  throw protocolError("report export")
}
