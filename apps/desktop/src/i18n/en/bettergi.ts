// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import type { Text } from "@/i18n"

export const bettergi: Text["bettergi"] = {
  title: "BetterGI",
  subEmbedded: "Runs in the app · control BetterGI below",
  openOfficial: "Open official site in browser",
  embedFailed: "Could not open BetterGI in the app",
  closedTitle: "BetterGI was closed",
  closedBody: "Click below to start BetterGI again and embed it here.",
  reopen: "Open BetterGI again",
  subFound: "BetterGI found on this PC",
  subBundled: "Using the bundled BetterGI",
  bundledReady: "bundled copy ready",
  subMissing: "BetterGI not found on this PC",
  choose: "Choose BetterGI.exe",
  website: "Website / download",
  riskTitle: "Know the risks before using BetterGI",
  risk: "BetterGI is a separate third-party Genshin Impact automation tool. It simulates mouse and keyboard input and can start the game and run tasks on its own. Genshin Impact's terms of service list third-party tools and simulated input as violations, with penalties ranging from warnings to account bans. Travel Log only starts and embeds BetterGI; it does not change the game's files or memory, but that does not mean there is no risk. Whether to use it is your decision, and the risk is yours.",
  riskShort:
    "BetterGI is a third-party automation tool that simulates input. Genshin Impact's terms list this as a violation, with penalties from warnings to account bans. You bear the risk.",
  riskAcknowledge: "I understand the risk, continue",
  schedulePausedTitle: "The daily BetterGI schedule is paused",
  schedulePausedDetail: (time: string) =>
    `The daily BetterGI schedule at ${time} was saved by an older version. Confirm the automation risk to resume it with its existing time and settings.`,
  schedulePausedResume: "Confirm risk and resume schedule",
  scheduleRestored: "Schedule resumed",

  scheduleRestoreFailed: "Could not resume the schedule",
  refresh: "Refresh status",
  setupTitle: "Preparing the bundled BetterGI",
  setupDownloading: (mb: string) =>
    `No BetterGI was found on this PC. The first use downloads the bundled BetterGI 0.69.0 (about ${mb} MB), then starts and embeds it automatically.`,
  setupVerifying: "Verifying the downloaded BetterGI bundle…",
  setupExtracting: "Extracting the bundled BetterGI…",
  setupProgress: (done: string, total: string, percent: number) =>
    `Downloaded ${done} / ${total} MB (${percent}%)`,
  setupDownloaded: (done: string) => `Downloaded ${done} MB`,
  loading: "Looking for BetterGI on this PC…",
  loadFailed: "Could not read BetterGI status",
  missingTitle: "BetterGI was not found on this PC",
  missingBody:
    "BetterGI is a separate third-party Genshin Impact automation tool. An existing BetterGI on this PC is used first; you can also click Choose BetterGI.exe to pick an install and the choice is remembered. Without a local install, the bundled copy is downloaded automatically.",
  launchTitle: "Launch BetterGI",
  launchHint: "Opens the BetterGI window with all of its features as you configured them.",
  launch: "Launch BetterGI",
  path: "Program path",
  oneDragonTitle: "One-dragon",
  oneDragonHint:
    "Runs the chosen one-dragon config right away; BetterGI starts the game and carries it out itself.",
  oneDragonConfig: "One-dragon config",
  runOneDragon: "Run one-dragon",
  noOneDragon: "No one-dragon config found; BetterGI's default config will be used",
  groupsTitle: "Script groups and task progress",
  groupsHint:
    "Tick the script groups to run: run the whole group, or run them in task-progress mode.",
  noGroups: "No script group found",
  runGroups: "Run selected groups",
  runProgress: "Run by task progress",
  pickGroupFirst: "Tick at least one script group first",
  launched: "BetterGI launched",
  launchFailed: "Could not launch BetterGI",
  chooseFailed: "Could not choose BetterGI.exe",
  emptyExe: "Install BetterGI or choose BetterGI.exe first",
  selected: "Selected",
  selectAll: "Select all",
  clearAll: "Clear",
  schedule: "Schedule",
  scheduleTitle: "Daily schedule",
  scheduleHint:
    "Start Travel Log and BetterGI every day at the chosen time and run the chosen one-dragon and script groups in order; a daily shutdown can also be scheduled.",
  scheduleLaunch: "Start Travel Log and BetterGI daily",
  scheduleLaunchHint:
    "Starts Travel Log in the background as administrator at that time, and Travel Log starts BetterGI.",
  scheduleTime: "Start time",
  scheduleGroups:
    "Script groups to run after startup (can be combined with one-dragon; runs after it, in click order)",
  scheduleOneDragon: "Run a one-dragon config first (optional; can be combined with script groups)",
  scheduleNoOneDragon:
    "No one-dragon config found. Create one in BetterGI's One-dragon page first.",
  scheduleSequenceHint:
    "A one-dragon config and script groups can be selected together: the one-dragon runs first, then the script groups in click order after it finishes (skipped if it is cancelled or fails).",
  scheduleOrderHint:
    "Numbers show the actual run order: the one-dragon is 1 and groups start at 2; without a one-dragon, groups start at 1. Clearing and re-picking a group moves it to the end.",
  schedulePreHint: "Set up script groups and one-dragon configs in BetterGI first",
  scheduleNoGroups: "No script group found. Create one in BetterGI's scheduler first.",
  scheduleShutdown: "Daily shutdown",
  scheduleShutdownTime: "Shutdown time",
  scheduleShutdownHint:
    "Windows starts a 60-second shutdown countdown; run shutdown /a in a terminal to cancel it.",
  scheduleWindowsHint:
    "Windows Task Scheduler only starts Travel Log, which then runs or shuts down; turning a switch off and saving removes its task. Disable any manually created task that does the same thing to avoid running twice.",
  scheduleSave: "Save and apply",
  scheduleSaving: "Saving…",
  scheduleSaved: "Schedule saved",
  scheduleListSeparator: "; ",
  scheduleNextLaunch: (left: string, at: string) =>
    `The scheduled task will start in ${left} (daily at ${at})`,
  scheduleNextShutdown: (left: string, at: string) =>
    `The system will shut down in ${left} (daily at ${at})`,
  scheduleLoading: "Reading schedule…",
  scheduleRetry: "Retry",
  scheduleLoadFailed: "Could not read the schedule",
  scheduleSaveFailed: "Could not save the schedule",
  scheduleNeedsAdmin:
    'Travel Log must run as administrator to change Windows scheduled tasks. Turn on "Always run as administrator" in Settings, or restart Travel Log as administrator and try again.',
  scheduleNeedsGrant:
    'Turn on "Always run as administrator" in Settings first, so daily tasks can reliably start Travel Log and BetterGI with administrator rights.',
}
