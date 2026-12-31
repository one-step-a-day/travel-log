// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/** With index.css's soft-* corners, which replace a rounded-* and one another. */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { rounded: [{ soft: ["12", "14", "16"] }] } },
})

/** Joins class names; a later Tailwind class wins over an earlier conflicting one. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
