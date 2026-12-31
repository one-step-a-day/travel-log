// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The to-do and the resin cards, and the planner's upgrade panel. */

import type { Text } from "@/i18n"

/** "1 type", "3 types". */
const counted = (value: number, one: string, many = `${one}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`

export const tasks: Text["tasks"] = {
  countdown: {
    days: (days: number, hours: number) => `${days}d ${hours}h`,
    hours: (hours: number, minutes: number) => `${hours}h ${minutes}m`,
    minutes: (minutes: number) => `${minutes}m`,
  },
  todo: "To-do",
  tabsLabel: "Task categories",
  tabs: { all: "All", standing: "Regular", events: "Events", custom: "Custom" },
  hideDone: "Incomplete only",
  shown: "Shown tasks",
  shownHint:
    "Choose which tasks the To-do card shows. Custom tasks are always shown and can be edited here.",
  newTask: "New task",
  noUid:
    "This snapshot has no UID, so tasks cannot be checked manually and custom tasks cannot be added.",
  loadFailed: (error: string) => `Failed to load tasks: ${error}`,
  saveFailed: (error: string) => `Failed to save tasks; recent changes are not saved: ${error}`,
  empty: "No tasks",
  allDone: "All tasks completed",
  noneDue: "All tasks completed or not due yet",
  customEmpty: 'No custom tasks. Click "+" at the top right to add one.',
  auto: "Checked automatically from the snapshot",
  autoOff: "Automatic check is off; check manually",
  autoTip: "Checked automatically from the snapshot. Click to turn this off and check manually",
  autoOffTip: "Automatic check is off; check manually. Click to turn it back on",
  lockedTick:
    "Checked automatically from the snapshot. To check it manually, click the sync icon on the right",
  markLabel: (task: string, state: string) => `${task}: ${state}`,
  notDue: "Not yet due",
  more: (n: number) => `${n} more`,
  standing: {
    commissions: "Daily Commissions",
    welkin: "Welkin Moon",
    expeditions: "Expeditions",
    transformer: "Parametric Transformer",
    realm: "Realm Currency",
    abyss: "Spiral Abyss",
    theater: "Imaginarium Theater",
    stygian: "Stygian Onslaught",
    battlePass: "Battle Pass weekly missions",
    reputation: "Reputation",
    shop: "Paimon's Bargains",
    arRewards: "Adventure Rank Rewards",
  },
  standingTips: {
    commissions:
      "Finish the day's commissions, then claim the reward from Katheryne of the Adventurers' Guild. Counts as done once claimed.",
    welkin:
      "While the Blessing of the Welkin Moon is active, the first login of each day brings Primogems.",
    expeditions: "Once characters are back, collect the rewards and send them out again.",
    transformer: "Can be used again once its cooldown ends.",
    realm: "Stops adding up once it is full; collect it in the Serenitea Pot.",
    abyss: "Counts as done with every Abyssal Star of this period.",
    theater: "Counts as done with every Stella of this season.",
    stygian: "Counts as done once every battle is cleared at difficulty 5 or above.",
    battlePass: "Complete this week's Battle Pass missions for BP EXP (up to 10,000 a week).",
    reputation: "Each region's weekly bounties and requests, which earn Reputation EXP.",
    shop: "Each month, trade Masterless Stardust for 5 Intertwined Fates and 5 Acquaint Fates at Paimon's Bargains in the Shop. Resets on the 1st.",
    arRewards: "Each new Adventure Rank brings a reward to claim.",
  },
  groupTips: {
    limited: "A limited-time event; see its gameplay and rewards on the game's Events page.",
    gcg: "A limited-time Genius Invokation TCG event; see it on the game's Events page.",
    challenge: "A recurring challenge; see it on the game's Events page.",
    quest: "A quest or area open for a limited time; go there from the game's Events page.",
    trial: "Try this banner's characters; finish the trial battle for Primogems.",
    banner: "An in-game promotion, such as a new character or boss; usually nothing to complete.",
    notice:
      "An event the game's notices list that the snapshot does not show, such as a web event; tick it by hand.",
  },
  detail: {
    count: (done: number | string, total: number | string) => `${done}\u00a0/\u00a0${total}`,
    fate: (name: string, bought: number, limit: number) => `${name} ${bought}\u00a0/\u00a0${limit}`,
    toCollect: (n: number) => `${n} to collect`,
    welkinLeft: (days: number) => `${days}d left`,
    arRewards: (n: number) => (n > 0 ? `${n} to claim` : "None to claim"),
    separator: " · ",
  },
  times: {
    rest: (time: string) => `Next ${time}`,
    aboutDays: (n: number) => `About ${n}d`,
    aboutHours: (n: number) => `About ${n}h`,
    withinHour: "Within 1h",
  },
  eventUnnamed: (id: number) => `Event ${id}`,
  eventTags: { quest: "Quest", exploration: "Exploration" },
  groups: {
    limited: "Limited-time events",
    gcg: "Genius Invokation TCG",
    challenge: "Challenges",
    quest: "Quests and areas",
    trial: "Trial characters",
    banner: "Banners",
    notice: "From the notices",
  },
  repeat: {
    daily: "Daily",
    weekly: "Weekly",
    days: (n: number) => (n === 1 ? "Every day" : `Every ${n} days`),
  },
  byDone: " (from completion)",
  shownSections: { standing: "Regular", events: "Events", custom: "Custom" },
  shownLabel: (name: string) => `Show ${name}`,
  edit: (name: string) => `Edit ${name}`,
  noCustom: "No custom tasks",
  dialog: {
    newTitle: "New task",
    editTitle: "Edit task",
    name: "Name",
    repeat: "Repeat",
    repeats: { daily: "Daily", weekly: "Weekly", days: "Every N days" },
    days: "Interval in days",
    daysUnit: "days",
    startDay: "Start date",
    anchor: "Count from",
    anchors: { start: "Start date", done: "Completion" },
    anchorHint: {
      start: "Repeats on a fixed cycle from the start date.",
      done: "Comes back one cycle after it is completed.",
    },
    dayHint: (reset: string) => `Each day starts at the daily reset (${reset}).`,
    note: "Note",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    deleteAsk: "Delete this task? This cannot be undone.",
  },
}

export const resinPlan: Text["resinPlan"] = {
  title: "Resin today",
  notRead: "Not read",
  fullIn: (duration: string) => `Full in about ${duration}`,
  full: "Full",
  usable: "Usable before the daily reset",
  usableTip: (now: number, gain: number) => `${now} now, and ${gain} more before the daily reset`,
  halves: "Weekly bosses",
  halvesLeft: (n: number) => (n === 1 ? "1 half-cost run left" : `${n} half-cost runs left`),
  item: (name: string, count: number) => `${name} ×${count}`,
  spare: (n: number) => `${n} of today's resin left`,
  ready: (n: number) => `Materials ready for ${counted(n, "upgrade")}`,
  planner: "Planner",
  tags: {
    weeklyBoss: "Weekly boss",
    book: "Talent · Open today",
    weapon: "Weapon · Open today",
    boss: "Boss",
    blossom: "Ley line",
    rest: "Leftover resin",
  },
  series: (_names: readonly string[], shown: string) => shown,
  for: "For",
  short: (n: string) => `${n} short`,
  runs: (n: number) => counted(n, "run"),
  aboutRuns: (n: number) => `About ${counted(n, "run")}`,
  inAll: (n: number) => `About ${n} in all`,
  half: "Half cost",
  condensed: (n: number) => `×${n}`,
  cut: "Today's resin ends here",
  cutLeft: (n: number) => `${n} left`,
  more: (n: number) => `${n} more`,
  training: {
    title: "To Temper Thyself and Journey Far",
    value: (spent: number, goal: number) => `${spent} / ${goal}`,
    tip: "Original Resin spent today (Condensed Resin not counted)",
  },
  burst: {
    title: "Disturbance Outbreak",
    left: (time: string) => `${time} left`,
    modes: { all: "Artifacts", prestige: "Prestige" },
    /** Beside the time left: what the chosen way means for the rows below. */
    notes: { all: "Items below can wait", prestige: "Goal 1,200, about 120 a day" },
    all: "All on Artifacts: after clearing a Stygian Onslaught battle on Hard or above, spend resin at Disturbance-affected Ley Line Blossoms to claim rewards from a Domain of Blessing of your choice. The items below can wait until the Outbreak ends.",
    prestige:
      "1,200 Dire Prestige first: spend 1,200 resin in total at Disturbance-affected Ley Line Blossoms (10 days in all, 120 a day on average) to claim the Dust of Enlightenment, and use the rest of the resin in the order below.",
  },
  anyBoss: {
    name: "Any",
    note: "Half-cost runs left after what the plan needs",
  },
  rest: { artifacts: "Domains of Blessing", note: "As set for leftover resin" },
  settings: {
    title: "Resin today settings",
    condensed: {
      title: "Condensed Resin",
      name: "Count Condensed Resin",
      note: "For Domains and Ley Line Blossoms, 3 runs' worth each",
    },
    weekly: {
      title: "Weekly bosses",
      which: "Bosses to fight",
      halves: { plan: "Plan only", all: "Use every half-cost run" },
      fullPrice: "Go on at full cost",
      fullPriceNote: "Only for materials the plan is short of, 60 resin each",
    },
    other: {
      title: "Other",
      rest: "Leftover resin",
      restNote: "When some is left after what the plan needs",
      uses: {
        none: "Nothing",
        artifacts: "Domains of Blessing",
        mora: "Mora",
        exp: "Character EXP",
      },
    },
  },
  places: {
    weekly: "Weekly bosses",
    worldBoss: "World bosses",
  },
  tomorrow: (names: string) => `Open tomorrow: ${names}`,
  blossomParts: { exp: "Character EXP", mora: "Mora" },
  free: (parts: string) => `No resin needed: ${parts}`,
  freeParts: {
    specialty: (n: number) => counted(n, "Local Specialty", "Local Specialties"),
    enemy: (n: number) => counted(n, "enemy drop"),
    weaponExp: "Weapon EXP (forging)",
  },
  empty: {
    noPlan: "No goals yet",
    noPlanDetail: "Add character or weapon goals in Planner to see what to spend today's resin on.",
    allOff: "All goals in the Planner are disabled",
    enough: "All planned materials are covered",
    notToday: "No planned material needs resin today",
  },
  planFailed: (error: string) =>
    error ? `Failed to load the plan: ${error}` : "Failed to load the plan",
}

export const upgrade: Text["upgrade"] = {
  title: "Ready to level",
  ascend: (from: string, to: string) => `Ascend ${from} → ${to}`,
  level: (from: string, to: string) => `Level ${from} → ${to}`,
  recipeKinds: { combine: "Craft", convert: "Convert" },
  times: (count: string) => `×${count}`,
  /** Read out in place of the recipe's plus and arrow. */
  and: "and",
  makes: "makes",
  none: "No goals ready to level",
}
