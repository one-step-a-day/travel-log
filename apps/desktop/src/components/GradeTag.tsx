// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { cn } from "@/lib/cn"
import { Tag, type TagTone } from "./Tag"

/** The grades from the top down; those lower are plain. */
const TONES: Record<string, TagTone> = {
  MAX: "gold",
  ACE: "gold",
  SSS: "gold",
  SS: "gold",
  S: "purple",
  A: "accent",
  B: "ok",
}

/** An artifact score's grade as a small colored tag. */
export function GradeTag({ grade }: { grade: string }) {
  return (
    <Tag tone={TONES[grade]} className="font-semibold tracking-[0.02em]">
      {grade}
    </Tag>
  )
}

type Props = { score: number; grade: string; className?: string }

/** A score to one decimal and its grade. */
export function GradedScore({ score, grade, className }: Props) {
  return (
    <span
      className={cn("flex flex-none items-center gap-1.5 font-semibold text-[13px]", className)}
    >
      <span className="tabular">{score.toFixed(1)}</span>
      <GradeTag grade={grade} />
    </span>
  )
}
