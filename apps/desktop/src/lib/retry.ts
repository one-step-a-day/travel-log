// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** An online read that failed once is made again this soon: it may have been a slip. */
const RETRY_SOON = 30_000
/** One that failed again is made again this often. */
export const RETRY = 5 * 60_000

/** How long to wait after the `misses`th read in a row that failed. */
export const retryAfter = (misses: number) => (misses === 1 ? RETRY_SOON : RETRY)
