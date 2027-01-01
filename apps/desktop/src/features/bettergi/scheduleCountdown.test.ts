// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { nextRunAfter, scheduleCountdownLines } from "./scheduleCountdown"

const t = text.bettergi
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2027, 0, day, hour, minute, second).getTime()

describe("schedule countdown", () => {
  it("finds the next local occurrence, rolling to tomorrow at or after the time", () => {
    expect(nextRunAfter("09:10", at(1, 8, 0))).toBe(at(1, 9, 10))
    expect(nextRunAfter("09:10", at(1, 9, 10))).toBe(at(2, 9, 10))
    expect(nextRunAfter("07:30", at(1, 23, 0))).toBe(at(2, 7, 30))
    expect(nextRunAfter("bad", at(1, 8, 0))).toBeNull()
  })

  it("lists the launch and shutdown countdowns enabled in the saved schedule", () => {
    const now = at(1, 8, 0)
    expect(
      scheduleCountdownLines(
        {
          launchEnabled: true,
          launchTime: "09:10",
          shutdownEnabled: true,
          shutdownTime: "07:30",
        },
        now,
      ),
    ).toEqual([
      t.scheduleNextLaunch(text.tasks.countdown.hours(1, 10), "09:10"),
      t.scheduleNextShutdown(text.tasks.countdown.hours(23, 30), "07:30"),
    ])
  })

  it("leaves out a switch that is off", () => {
    const now = at(1, 8, 0)
    expect(
      scheduleCountdownLines(
        {
          launchEnabled: false,
          launchTime: "09:10",
          shutdownEnabled: true,
          shutdownTime: "09:00",
        },
        now,
      ),
    ).toEqual([t.scheduleNextShutdown(text.tasks.countdown.hours(1, 0), "09:00")])
    expect(
      scheduleCountdownLines(
        {
          launchEnabled: false,
          launchTime: "09:10",
          shutdownEnabled: false,
          shutdownTime: "09:00",
        },
        now,
      ),
    ).toEqual([])
  })
})
