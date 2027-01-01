// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The workbook that goes with the report: the same rows as four sheets the
 * reader can sort and sum. Built as the parts of an xlsx package, which the
 * backend zips into the file.
 */

import { UNSORTED } from "@/domain/bagstat"
import type { BagStatRow } from "@/features/bagstat/compare"
import type { Text } from "@/i18n"
import { zh } from "@/i18n/zh"
import { day, grouped, nameTag, span, stamp } from "./format"
import { REPORT_TABS } from "./tables"

const text: Text = zh

export type BookInput = {
  /** Every row in scope, changed or not. */
  rows: readonly BagStatRow[]
  start: { id: number; takenAt: number }
  end: { id: number; takenAt: number; uid: number | null }
}

type Value = string | number | null
type Cell = { value: Value; style: number }
type SheetRow = Cell[]

/** The five columns every sheet but the notes has. */
const COLUMNS = ["A", "B", "C", "D", "E"]

const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")

function cellXml(reference: string, { value, style }: Cell): string {
  const s = style === 0 ? "" : ` s="${style}"`
  if (value === null) return `<c r="${reference}"${s}/>`
  if (typeof value === "number") return `<c r="${reference}"${s}><v>${value}</v></c>`
  return (
    `<c r="${reference}"${s} t="inlineStr"><is><t xml:space="preserve">` +
    `${escapeXml(value)}</t></is></c>`
  )
}

function sheetXml(rows: SheetRow[], widths: number[], freeze: boolean, filter = false): string {
  const views = freeze
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
  const cols = widths
    .map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`)
    .join("")
  const body = rows
    .map(
      (row, r) =>
        `<row r="${r + 1}">${row
          .map((cell, c) => cellXml(`${COLUMNS[c] ?? "F"}${r + 1}`, cell))
          .join("")}</row>`,
    )
    .join("")
  const last = COLUMNS[Math.max(0, widths.length - 1)] ?? "A"
  const blank = filter ? `<autoFilter ref="A1:${last}${Math.max(1, rows.length)}"/>` : ""
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<dimension ref="A1:${last}${Math.max(1, rows.length)}"/>${views}` +
    `<cols>${cols}</cols><sheetData>${body}</sheetData>${blank}</worksheet>`
  )
}

/** One row of five cells, each with its own style. */
const line = (values: Value[], style: number | number[]): SheetRow =>
  values.map((value, i) => ({ value, style: Array.isArray(style) ? (style[i] ?? 0) : style }))

/** By key, so a tie keeps the same row first whatever the page's order was. */
const byKey = (x: BagStatRow, y: BagStatRow) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0)

/** The main sheet: one block per tab, a specialty's rows under its nations. */
function mainSheet(rows: readonly BagStatRow[]): SheetRow[] {
  const t = text.bagstat.report
  const ordered = [...rows].sort(byKey)
  const out: SheetRow[] = [line([null, t.bookName, t.bookNow, t.bookBefore, t.bookDelta], 1)]
  for (const tab of REPORT_TABS) {
    const all = ordered.filter(row => row.tab === tab)
    const changed = all.filter(row => row.delta !== 0)
    if (changed.length === 0) continue
    const up = changed.filter(row => row.delta > 0).reduce((sum, row) => sum + row.delta, 0)
    const down = changed.filter(row => row.delta < 0).reduce((sum, row) => sum + row.delta, 0)
    // 养成, 货币 and 道具 carry no sums, as the report project's own table does.
    const sums = tab === "develop" || tab === "currency" || tab === "item"
    const title =
      `▎${text.materials.tabs[tab]}（${t.bookChanged(changed.length)}` +
      (sums ? "" : ` · ${t.bookSums(grouped(up), grouped(Math.abs(down)))}`) +
      "）"
    out.push(line([title, null, null, null, null], 2))
    // Biggest gain first; a tie keeps the key order, as the web page's blocks do.
    const shown = [...changed].sort((x, y) => y.delta - x.delta)
    const emit = (row: BagStatRow) => {
      const fill = row.delta > 0 ? 3 : row.delta < 0 ? 4 : 0
      out.push(line([null, row.name, row.end, row.start, row.delta], [0, fill, fill, fill, fill]))
    }
    if (tab !== "specialty") {
      for (const row of shown) emit(row)
      continue
    }
    const buckets = new Map<string, BagStatRow[]>()
    for (const row of shown) {
      const nation = row.region === undefined ? t.otherRegion : text.bagstat.regions[row.region]
      const bucket = buckets.get(nation) ?? []
      bucket.push(row)
      buckets.set(nation, bucket)
    }
    const known = Object.values(text.bagstat.regions)
    const nations = [
      ...known.filter(nation => buckets.has(nation)),
      ...[...buckets.keys()].filter(nation => !known.includes(nation)),
    ]
    for (const nation of nations) {
      out.push(line([`  · ${nation}`, null, null, null, null], 5))
      for (const row of buckets.get(nation) ?? []) emit(row)
    }
  }
  return out
}

/** A flat sheet: every row with its tab, the biggest movement first. */
function flatSheet(rows: readonly BagStatRow[]): SheetRow[] {
  const t = text.bagstat.report
  const out: SheetRow[] = [
    line([t.bookName, t.bookCategory, t.bookNow, t.bookBefore, t.bookDelta], 1),
  ]
  const ordered = [...rows].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || byKey(x, y))
  for (const row of ordered) {
    out.push(line([row.name, text.materials.tabs[row.tab], row.end, row.start, row.delta], 0))
  }
  return out
}

/** The notes sheet: where the numbers come from, one line each. */
function notesSheet({ rows, start, end }: BookInput): SheetRow[] {
  const t = text.bagstat.report
  const changed = rows.filter(row => row.delta !== 0).length
  const unnamed = rows.filter(row => row.name === row.key).length
  const unclassified = rows.filter(row => row.section === UNSORTED && row.name !== row.key).length
  const lines = [
    t.bookSource,
    ...(end.uid === null ? [] : [t.bookUid(String(end.uid))]),
    t.bookStart(start.id, stamp(start.takenAt)),
    t.bookEnd(end.id, stamp(end.takenAt)),
    t.bookSpan(span(end.takenAt - start.takenAt)),
    t.bookCounts(rows.length, changed),
    t.bookUnnamed(unnamed),
    t.bookUnclassified(unclassified, text.materials.tabs.other),
    t.bookBasis,
  ]
  return lines.map(value => [{ value, style: 0 }])
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="DengXian"/></font><font><b/><sz val="11"/><name val="DengXian"/></font></fonts>' +
  '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFE8E4DA"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFD8EEDC"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFF6D8D8"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="6">' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  "</cellXfs>" +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '<dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2"/>' +
  "</styleSheet>"

/** The workbook's parts, and the name it is written under. */
export function buildBook(input: BookInput): { name: string; entries: Record<string, string> } {
  const t = text.bagstat.report
  const date = day(new Date(input.end.takenAt)).replaceAll("-", "")
  // The workbook is part of the always-Chinese report, whatever the UI's language.
  const rows = input.rows.map(row => ({ ...row, name: row.zhName ?? row.name }))
  const book = { ...input, rows }
  const names = [date, t.bookSheetChanged, t.bookSheetAll, t.bookSheetNotes]
  const sheets = [
    sheetXml(mainSheet(rows), [4, 26, 12, 12, 12], true),
    sheetXml(flatSheet(rows.filter(row => row.delta !== 0)), [26, 14, 12, 12, 12], true, true),
    sheetXml(flatSheet(rows), [26, 14, 12, 12, 12], true, true),
    sheetXml(notesSheet(book), [80], false),
  ]
  const entries: Record<string, string> = {
    "[Content_Types].xml":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("") +
      "</Types>",
    "_rels/.rels":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>",
    "xl/workbook.xml":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      `<sheets>${names
        .map(
          (name, i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
        )
        .join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join("") +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      "</Relationships>",
    "xl/styles.xml": STYLES,
  }
  sheets.forEach((sheet, i) => {
    entries[`xl/worksheets/sheet${i + 1}.xml`] = sheet
  })
  return {
    name: t.bookFile(nameTag(input.start.takenAt, input.end.takenAt, input.end.uid)),
    entries,
  }
}
