// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * The interface font for the whole app, chosen in Settings below language.
 *
 * Kept apart from the bag statistics report's font (`bagstatFont` in
 * `accountStore` and the report's `moongazer:bagstat:font-uses` history):
 * this one only changes the app's own interface through `--font-sans` on
 * `<html>`, and never touches what a report or workbook is written in.
 */

import { readStored } from "@/lib/storage"

/** localStorage key holding the chosen interface font. */
export const APP_FONT_KEY = "moongazer:ui:font"
/** The app's built-in interface font: `--font-sans` stays at its stylesheet value. */
export const APP_FONT_DEFAULT = "default"
/** The device's own font stack, the same `DEVICE_FONTS` the report's system option uses. */
export const APP_FONT_SYSTEM = "system"

/** The OS font stack, which a chosen family also falls back to for glyphs it lacks. */
export const DEVICE_FONT_STACK =
  'system-ui,"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC","Source Han Sans SC",sans-serif'

/** The app's built-in stack, matching `index.css`'s `--font-sans`; used for previews. */
export const BUILTIN_FONT_STACK =
  '"Moongazer Digits","Moongazer Sarasa","Microsoft YaHei UI","Microsoft YaHei",sans-serif'

/** A family name inside double quotes in a CSS font stack: nothing can close the string. */
function cleanFontName(name: string): string {
  return name
    .replace(/["'\\{};<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * The `--font-sans` value a choice stands for, or `null` for the app's own
 * default (remove any inline override). A chosen family comes first, with the
 * device's font stack behind it so a Latin-only font still draws Chinese text.
 */
export function appFontStack(choice: string): string | null {
  if (choice === APP_FONT_DEFAULT) return null
  if (choice === APP_FONT_SYSTEM) return DEVICE_FONT_STACK
  const name = cleanFontName(choice)
  return name === "" ? DEVICE_FONT_STACK : `"${name}",${DEVICE_FONT_STACK}`
}

/** The family a row's `Aa` sample draws in: always that choice's own face. */
export function appFontPreviewStack(value: string): string {
  return appFontStack(value) ?? BUILTIN_FONT_STACK
}

/** The saved choice, or `default` when nothing valid is stored. */
export function loadAppFont(): string {
  const saved = readStored(APP_FONT_KEY)
  return saved !== null && saved.trim() !== "" ? saved : APP_FONT_DEFAULT
}

/** Applies a choice to an element's inline style (`<html>` in the app). */
export function applyAppFontTo(root: HTMLElement, choice: string): void {
  const stack = appFontStack(choice)
  if (stack === null) root.style.removeProperty("--font-sans")
  else root.style.setProperty("--font-sans", stack)
}

export type AppFontLabels = {
  defaultLabel: string
  systemLabel: string
  installedLabel: (count: number) => string
}

export type AppFontChoice = {
  value: string
  label: string
  group?: string
}

/**
 * The picker's rows: the app's default and the device's own first (no
 * report-count `most-used` entry here), then every family installed on this
 * computer under one heading. A picked family no longer installed stays listed
 * so the trigger still names it.
 */
export function appFontChoices(
  installed: readonly string[] | null,
  chosen: string,
  labels: AppFontLabels,
): AppFontChoice[] {
  const families = installed ?? []
  return [
    { value: APP_FONT_DEFAULT, label: labels.defaultLabel },
    { value: APP_FONT_SYSTEM, label: labels.systemLabel },
    ...(chosen !== APP_FONT_DEFAULT && chosen !== APP_FONT_SYSTEM && !families.includes(chosen)
      ? [{ value: chosen, label: chosen }]
      : []),
    ...families.map(name => ({
      value: name,
      label: name,
      group: labels.installedLabel(families.length),
    })),
  ]
}
