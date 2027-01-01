// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The bag statistics report's file: writing the report itself, and the fonts
 * this computer can offer it.
 */

import { call, isNumber, isRecord, isStrings, protocolError } from "@/lib/backend/shared"

/** The font families installed on this computer, for the report's font picker. */
export async function installedFonts(): Promise<string[]> {
  const value = await call("installed_fonts")
  if (isStrings(value)) return value
  throw protocolError("installed fonts")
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
  openAfter: boolean,
): Promise<{
  path: string
  missingIcons: number
  bookPath: string | null
  bookError: string | null
  imagesPath: string | null
  imagesError: string | null
}> {
  const value = await call("export_bagstat_report", {
    html,
    fileName,
    book,
    images,
    openAfter,
  })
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
