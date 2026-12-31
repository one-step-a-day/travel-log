// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

export type Raw = Record<string, unknown>

export function record(value: unknown, what: string): Raw {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${what} is not an object`)
  }
  return value as Raw
}

export function list(value: unknown, what: string): Raw[] {
  if (!Array.isArray(value)) throw new Error(`${what} is not an array`)
  return value.map(item => record(item, what))
}
