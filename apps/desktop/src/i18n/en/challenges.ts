// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The Challenges page's text. */

import type { Text } from "@/i18n"

export const challengePage: Text["challengePage"] = {
  /** The line under the title. */
  summary: n => `${n} ${n === 1 ? "period" : "periods"} in the last two years`,
  updatedBy: "Updated by the Challenge Summary in the game",
  source: "The last two years come from the Challenge Summary in the game",
  emptyTitle: "No past periods read",
  emptyBody:
    "With auto sync on, open the Challenge Summary of the Spiral Abyss in the game: Travel Log reads the stars, characters and figures of every period of the last two years.",
  /** The details of all periods, and the row that shows them. */
  overview: "All periods",
  tiles: {
    recorded: "Recorded",
    full: "Full stars",
    streak: "Longest full-star run",
    average: "Average stars",
  },
  periodCount: n => `${n}`,
  starsChart: "Stars by period",
  starsChartHint: "Select a bar to see the period",
  ranking: "Most picked overall",
  rankingHint: "Each period's top four, summed",
  inPeriods: n => `In ${n} ${n === 1 ? "period" : "periods"}`,
  records: "Records",
  lineups: "Line-ups over time",
  lineupsHint: "Stronger color means picked more",
  moreCharacters: n => `${n} more ${n === 1 ? "character" : "characters"} listed`,
  current: "Current",
  unknownDates: "Dates unknown",
  stars: "Stars",
  sincePrevious: "vs. previous",
  picked: "Picked",
  pickedNote: "Level, constellation and weapon as of this snapshot",
  build: (level, constellation) => `Lv. ${level} · C${constellation}`,
  level: level => `Lv. ${level}`,
  newPick: "New",
  times: n => `${n} ${n === 1 ? "time" : "times"}`,
  /** As the game's Challenge Summary names it, and the figures in it. */
  stats: "Combat Stats",
  figures: {
    defeats: "Most Defeats",
    strike: "Strongest Single Strike",
    damageTaken: "Most Damage Taken",
    skills: "Elemental Skills Unleashed",
    bursts: "Elemental Bursts Unleashed",
  },
  /** On the small bars under each figure. */
  barsHint: "Bars compare all periods",
  /** Where a figure stands among the periods. */
  best: "Best",
  rank: (rank, of) => `#${rank} of ${of}`,
  /** A period's stars, floor by floor and chamber by chamber. */
  chambers: "Stars by chamber",
  chambersHint: "Only for periods synced while they ran",
  floor: (n: number) => `Floor ${n}`,
  /** A chamber, as "12-3", with its stars. */
  chamberStars: (chamber: string, stars: number, of: number) =>
    `${chamber} · ${stars} / ${of} stars`,
  /** Under a period the record book lacks. */
  runningNote:
    "Once this period ends, open the Challenge Summary in the game to read how often characters were picked and the other figures.",
  endedNote:
    "Open the Challenge Summary in the game to read how often characters were picked and the other figures.",
  /** Under a period the record book lists without picked characters or figures. */
  noDetail: "This period's picked characters and figures were not read.",
  /** Of the challenges whose periods are seasons. */
  onRecord: n => (n === 1 ? "1 season on record" : `${n} seasons on record`),
  unknownSeason: "Season not in Travel Log yet",
  /** What the kept snapshots tell of the Theater and the Abyss could not be read. */
  historyFailed: "Could not read the kept snapshots",
  /** The tabs that switch between the challenges. */
  viewLabel: "Challenge",
  /** The Stygian Onslaught's seasons, from the game's Battle Records Review. */
  stygian: {
    updatedBy: "Updated by the Battle Records Review in the game",
    emptyTitle: "No past seasons read",
    emptyBody:
      "With auto sync on, open Battle Records Review in Stygian Onslaught in the game. Travel Log then reads each season's difficulty, times, teams and figures.",
    tiles: {
      recorded: "On record",
      cleared: "All cleared",
      hardest: "Highest difficulty",
      fastest: "Fastest total",
    },
    fastestHint: (difficulty: string) =>
      `Shortest total time with every fight cleared on ${difficulty}`,
    medals: "Medals",
    medalsHint: "The highest of each season",
    perilous: "Perilous Objective",
    perilousHint: (difficulty: string, seconds: number) =>
      `Single Player on ${difficulty}, every fight cleared within ${seconds}s in all`,
    medal: (difficulty: string, perilous: boolean) =>
      perilous ? `${difficulty} · Perilous Objective` : difficulty,
    chart: "Difficulty by season",
    chartHint: "Total time or fights cleared below; select a bar to see the season",
    ranking: "Most fielded",
    rankingHint: "Counts every fight, Single Player and Co-Op",
    fights: (n: number) => (n === 1 ? "1 fight" : `${n} fights`),
    inSeasons: (n: number) => (n === 1 ? "In 1 season" : `In ${n} seasons`),
    difficulty: "Difficulty",
    constellation: (n: number) => `C${n}`,
    solo: "Single Player",
    coop: "Co-Op",
    coopNote: "Your own team only",
    setAt: (date: string) => `Set on ${date}`,
    fight: (n: number) => `Fight ${n}`,
    figures: { strike: "Strongest Single Strike", damage: "Highest Total Damage Dealt" },
  },
  /** The Imaginarium Theater's seasons, as Past Performances and the kept snapshots tell them. */
  theater: {
    source: "From Travel Log's snapshots, the last one of each season",
    updatedBy: "Updated by the Imaginarium Theater's Past Performances in the game",
    reading: "Reading the kept snapshots",
    emptyTitle: "No Imaginarium Theater seasons read",
    emptyBody:
      "With auto sync on, open the Imaginarium Theater's Past Performances in the game to read the seasons the game keeps, with their casts. From then on every season leaves a record in the snapshots as well.",
    tiles: {
      recorded: "On record",
      full: "All Stellas",
      level: "Highest difficulty",
      stars: "Stellas in total",
    },
    chart: "Stellas by season",
    chartHint: "Select a bar to see the season",
    note: "A login tells only the running season, so each season here is from the last snapshot Travel Log kept of it. With auto sync on, open the Imaginarium Theater's Past Performances in the game to read the seasons the game keeps, with their casts.",
    noteReviewed:
      "The seasons are from the game's Past Performances, which keeps the best performance of each, and update when it is opened again; a season it no longer lists stays as it was last read. A season never read from it, or one with a better performance since, is from the last snapshot Travel Log kept of it and has no cast.",
    seenAt: (date: string) => `From the snapshot of ${date}`,
    fromReview: "From the game's Past Performances",
    seasons: "Season records",
    level: "Difficulty",
    acts: "Acts cleared",
    stella: "Star Challenge Stellas",
    notPlayed: "Not attempted",
    guests: "Special Guest Stars",
    openers: "Opening Characters",
    alternates: "Alternate Cast",
    guestRing: "A gold ring marks the season's Special Guest Stars",
    cast: "Cast",
    arcana: "Arcana Challenges",
    marks: { supporting: "Supporting", trial: "Trial" },
    markTips: { supporting: "A friend's Supporting Cast character", trial: "Trial character" },
  },
}
