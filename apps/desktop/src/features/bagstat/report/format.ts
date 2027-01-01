// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The report's own number and time formats. They follow the report's page,
 * which is written in one language whatever the app is in.
 */

import type { Text } from "@/i18n"
import { zh } from "@/i18n/zh"

const text: Text = zh

const pad = (n: number) => String(n).padStart(2, "0")

/** 1234567 as "1,234,567". */
export function grouped(n: number): string {
  const digits = String(Math.abs(Math.trunc(n)))
  let out = ""
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ","
    out += digits[i]
  }
  return n < 0 ? `-${out}` : out
}

/** A change with its sign: "+883,693", "-100" and "0". */
export function signed(n: number): string {
  if (n === 0) return "0"
  return `${n > 0 ? "+" : "-"}${grouped(Math.abs(n))}`
}

/** "2026-12-10" in local time. */
export function day(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Escapes text for HTML text and quoted attributes. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

/** Escapes a value that came from an export, braces included so the placeholder pass never reads it. */
export function escapeUserHtml(value: string): string {
  return escapeHtml(value).replaceAll("{", "&#123;").replaceAll("}", "&#125;")
}

/** Makes a value valid between a report placeholder's delimiters. */
export function placeholderArg(value: string): string {
  return value.replace(/[{}|<>"'&]/g, " ")
}

/** "12-10" in local time. */
export function monthDay(d: Date): string {
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "2026-12-10 09:49:46" in local time. */
export function stamp(ms: number): string {
  const d = new Date(ms)
  return `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** "20261210-094946" in local time: one time as a file name writes it. */
export function fileStamp(ms: number): string {
  const d = new Date(ms)
  const time = `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  return `${day(d).replaceAll("-", "")}-${time}`
}

/**
 * The span's two ends for a file name: "20261210-094946_20261211-111433".
 * A name that carries both ends keeps one run from overwriting another's.
 */
export function spanStamp(start: number, end: number): string {
  return `${fileStamp(start)}_${fileStamp(end)}`
}

/**
 * A file name's tag for a span: the span's two ends and the account's UID,
 * "20261210-094946_20261211-111433_100000001"; just the ends when the
 * snapshot has no UID.
 */
export function nameTag(start: number, end: number, uid: number | null): string {
  const ends = spanStamp(start, end)
  return uid === null ? ends : `${ends}_${uid}`
}

/** "25 分钟", "24 小时 42 分" or "2 天 3 小时". */
export function span(ms: number): string {
  const t = text.bagstat.report
  const minutes = ms / 60_000
  if (minutes < 90) return t.spanMinutes(Math.round(minutes))
  const hours = minutes / 60
  const whole = Math.trunc(hours)
  if (hours < 36) return t.spanHours(whole, Math.round((hours - whole) * 60))
  const days = Math.trunc(hours / 24)
  return t.spanDays(days, Math.round(hours - days * 24))
}
