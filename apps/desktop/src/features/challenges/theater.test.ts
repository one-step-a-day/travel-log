// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { castGroups, seasonGroups } from "./theater"

const t = text.challengePage.theater
/** A season's own cast, every name made up. */
const SEASON = { openers: ["OpenA", "OpenB", "OpenC"], guests: ["GuestA", "GuestB"] }

describe("who played a run of the Imaginarium Theater", () => {
  const cast = {
    own: ["OwnB", "GuestB", "OpenC", "OwnA", "OpenA"],
    trial: ["OpenB", "TrialA"],
    supporting: ["Friend"],
  }

  it("opens with the season's Opening Characters in the season's order", () => {
    const [openers] = castGroups(cast, SEASON)
    expect(openers?.title).toBe(t.openers)
    expect(openers?.members).toEqual([
      { key: "OpenA", guest: false },
      { key: "OpenB", mark: "trial" },
      { key: "OpenC", guest: false },
    ])
  })

  it("lists the rest as the Alternate Cast: the friend's, the guests, then the others", () => {
    const [, alternates, ...more] = castGroups(cast, SEASON)
    expect(more).toEqual([])
    expect(alternates?.title).toBe(t.alternates)
    expect(alternates?.members.map(member => member.key)).toEqual([
      "Friend",
      "GuestB",
      "OwnB",
      "OwnA",
      "TrialA",
    ])
    expect(alternates?.members[0]?.mark).toBe("supporting")
    expect(alternates?.members[1]?.guest).toBe(true)
    // The note on the gold ring is there with a guest to ring.
    expect(alternates?.hint).toBe(t.guestRing)
    const [, plain] = castGroups({ ...cast, own: ["OwnA"] }, SEASON)
    expect(plain?.hint).toBeUndefined()
  })

  it("leaves out an opening character who did not play, and a group with nobody", () => {
    const groups = castGroups({ own: ["OpenB"], trial: [], supporting: [] }, SEASON)
    expect(groups.map(group => [group.title, group.members.length])).toEqual([[t.openers, 1]])
  })

  it("has one group where the table lacks the season", () => {
    const groups = castGroups(cast)
    expect(groups.map(group => group.title)).toEqual([t.cast])
    expect(groups[0]?.members).toHaveLength(8)
    expect(groups[0]?.members[0]).toEqual({ key: "Friend", mark: "supporting" })
  })
})

describe("a season's own cast", () => {
  it("has the Special Guest Stars, ringed, then the Opening Characters", () => {
    const groups = seasonGroups(SEASON)
    expect(groups.map(group => group.title)).toEqual([t.guests, t.openers])
    expect(groups[0]?.members).toEqual([
      { key: "GuestA", guest: true },
      { key: "GuestB", guest: true },
    ])
  })
})
