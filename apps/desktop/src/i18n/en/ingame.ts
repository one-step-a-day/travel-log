// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** Running as administrator, and applying gear, locking, starring and enhancing artifacts in the game. */

import type { Text } from "@/i18n"

export const ingame: Text["ingame"] = {
  settings: {
    title: "Administrator rights",
    grant: "Always run as administrator",
    grantHint:
      "Auto sync through pktmon and in-game actions need Travel Log to run as administrator; with this off, it restarts as administrator and Windows asks first. Confirm once when turning this on; after that, neither starting Travel Log nor launching the game from it asks. While it runs as administrator, other programs on this PC may also use Travel Log to gain administrator rights.",
    elevated: "Running as administrator.",
    notElevated: "Running without administrator rights.",
    grantStates: {
      outdated: "Travel Log was updated; it asks once more at the next start.",
      ready: "Allowed.",
    },
    unprotected:
      "Cannot allow this: it keeps a copy of Travel Log in the Program Files folder, which other programs may be able to change.",
    unprotectedLeft:
      "Travel Log no longer starts as administrator: the Program Files folder may be changed by other programs. The copy and its tasks are still there; turn this off to delete them.",
    folder: (folder: string) =>
      `Cannot allow this: the folder "${folder}" holds other files. Move them away and try again.`,
    declinedOn: "Administrator permission was not granted, so this stays off.",
    declinedOff: "No administrator permission; the copy and its tasks were not deleted.",
    failedOn: "Setup failed, so this stays off",
    failedOff: "Failed to delete the copy and its tasks",
    restartDeclined:
      "Administrator permission was not granted; Travel Log keeps running as before.",
    restartFailed: "Restarting as administrator failed",
    grantNeededBySchedule:
      'The daily schedule is on: turn off its switches and save in BetterGI › Schedule first, then turn off "Always run as administrator".',
  },
  lock: {
    title: (lock: boolean, n: number) =>
      `${lock ? "Lock" : "Unlock"} ${n} ${n === 1 ? "artifact" : "artifacts"} in the game`,
    titleOne: (lock: boolean, piece: string) =>
      `${lock ? "Lock" : "Unlock"} "${piece}" in the game`,
    risk: "This feature operates the game by simulating mouse clicks and key presses. Travel Log does not change the game's files or memory, but that does not mean there is no risk. Whether to use it is your decision, and the risk is yours.",
    acknowledge: "I understand, continue",
    before: "Before you start:",
    steps: [
      "The game's window is 16:9, with HDR off.",
      "Auto sync is on and you are in the game world.",
      "Once started, leave the mouse alone. Right-click or press Esc to stop at any time.",
    ],
    needElevation: "Travel Log has to run as administrator to send clicks to the game.",
    restart: "Restart as administrator",
    start: "Start",
    cancel: "Cancel",
    stop: "Stop",
    close: "Close",
    running: (done: number, total: number) => `Working: ${done} / ${total}`,
    runningHint:
      "Working in the game; leave the mouse alone. Right-click or press Esc to stop at any time.",
    doneAll: (n: number) => `Done: ${n}.`,
    partial: (done: number, total: number) => `Done: ${done} / ${total}.`,
    failures: {
      user: "The mouse moved or a stop key was pressed, so it stopped.",
      window: "The game's window left the front, moved, or is not 16:9, so it stopped.",
      input: "Windows did not take the simulated clicks, so it stopped.",
      cancelled: "Stopped.",
      notBag:
        "Could not open the Artifacts tab of the Inventory, so nothing was done. Go back to the game world and try again.",
      unknownScreen:
        "Could not tell what the game is showing, so it stopped. Go back to the game world or open the Inventory and try again.",
      covered:
        "A dialog appeared in the game, so it stopped. If it is still open, close it and try again.",
      notInOrder:
        'Could not turn on "Show 5-star artifacts in order of acquisition", so nothing was done.',
      noReply: "The game did not answer a click, so it stopped.",
      unexpected: "The game's answer was not the one expected, so it stopped.",
      unknown:
        "The inventory holds an artifact Travel Log has not read yet, so it stopped. Try again once auto sync has caught up.",
      notFound:
        "An artifact was not where it should be, so it stopped. Try again once auto sync has caught up.",
    } as Record<string, string>,
    changed: (piece: string) =>
      `The lock of "${piece}" may have been changed along the way; check it in the game.`,
    changedStar: (piece: string) =>
      `"${piece}" was starred; its star or lock may not have been put back. Check it in the game.`,
    changedUnknown:
      "The lock or star of the artifact selected at that moment may have changed; check it in the game.",
    starsLost: (n: number, names: string) =>
      `${n} of these ${n === 1 ? "is" : "are"} starred, and unlocking removes the star in the game: ${names}.`,
    separator: ", ",
    startErrors: {
      notReading: "Turn on auto sync and enter the game world first.",
      busy: "Another action is running.",
    } as Record<string, string>,
    startFailed: "Could not start",
  },
  locate: {
    button: "Find in the Inventory",
    label: (piece: string) => `Find "${piece}" in the Inventory`,
    title: (piece: string) => `Find "${piece}" in the Inventory`,
    running: "Finding it in the game",
    done: "The artifact is selected in the Inventory.",
  },
  piece: { menu: "Artifact actions", ingame: "In the game" },
  star: {
    add: "Star in game",
    remove: "Unstar in game",
    addTitle: (piece: string) => `Star "${piece}" in the game`,
    removeTitle: (piece: string) => `Unstar "${piece}" in the game`,
    addNote: "Starring it locks it in the game too.",
    removeNote: "Unstarring it leaves its lock as it is.",
    added: "The artifact is starred in the game.",
    removed: "The artifact is no longer starred in the game.",
    changed: (piece: string) =>
      `The lock or star of "${piece}" may have changed; check it in the game.`,
  },
  equip: {
    button: "Equip in the game",
    buttonAll: (n: string) => `Equip in the game (${n})`,
    title: (name: string, n: number) =>
      `Equip ${n} ${n === 1 ? "artifact" : "artifacts"} on ${name} in the game`,
    titleMany: (characters: number, n: number) =>
      `Equip ${n} ${n === 1 ? "artifact" : "artifacts"} on ${characters} characters in the game`,
    order: (names: string) => `Equips ${names} in turn, from the highest priority down.`,
    estimate: (minutes: number) =>
      `Takes about ${minutes} ${minutes === 1 ? "minute" : "minutes"} (estimate).`,
    now: (name: string, at: number, n: number) => `Equipping ${name} (character ${at} / ${n})`,
    from: (names: string) => `Takes artifacts from ${names}.`,
    separator: ", ",
    steps: [
      "The game's window is 16:9, with HDR off.",
      "Auto sync is on and you are in the open world: no menu open, and not in a dialogue, a fight or a cutscene.",
      "Once started, leave the mouse alone. Right-click or press Esc to stop at any time.",
    ],
    running: (done: number, total: number) => `Equipped: ${done} / ${total}`,
    doneAll: (n: number) => `Equipped: ${n}.`,
    partial: (done: number, total: number) => `Equipped: ${done} / ${total}.`,
    stoppedAt: (name: string) => ` Stopped at ${name}.`,
    failures: {
      user: "The mouse moved or a stop key was pressed, so it stopped.",
      window: "The game's window left the front, moved, or is not 16:9, so it stopped.",
      input: "Windows did not take the simulated clicks, so it stopped.",
      cancelled: "Stopped.",
      notCharacters:
        "Could not open the character screen, so it stopped. Go back to the game world and try again.",
      notGrid: "Could not open the character screen's filter, so it stopped.",
      filtered: "Could not turn off the artifact list's set filter, so it stopped.",
      notSorted: "Could not reset the artifact list's sort, so it stopped.",
      noReply: "The game did not answer a click, so it stopped.",
      unexpected: "The game's answer was not the one expected, so it stopped.",
      unknown:
        "The artifact list holds an artifact Travel Log has not read yet, so it stopped. Try again once auto sync has caught up.",
      characterNotFound: "The character was not found on the character screen, so it stopped.",
      notList: "Could not open the artifact list, so it stopped.",
      notFound:
        "An artifact to equip was not found in the artifact list, so it stopped. Try again once auto sync has caught up.",
      notPutOn: "The game did not confirm the artifact equipped, so it stopped.",
    } as Record<string, string>,
    changedUnknown:
      "The lock or star of the weapon or artifact selected at that moment may have changed; check it in the game.",
    noData:
      "This snapshot lacks the IDs auto sync writes, so nothing can be equipped in the game. Turn on auto sync and try again.",
  },
  enhance: {
    title: (name: string, n: number) =>
      `Enhance ${n} ${n === 1 ? "artifact" : "artifacts"} for ${name} in the game`,
    cost: "Enhancement materials and Mora spent cannot be brought back.",
    steps: [
      "The game's window is 16:9 with HDR off, and the game is in Simplified Chinese.",
      "Auto sync is on and you are in the game world.",
      "Artifacts of 4 stars and below that you want to keep are locked in the game. Those not locked are used up as material.",
      "Once started, leave the mouse alone. Right-click or press Esc to stop at any time.",
    ],
    running: (at: number, n: number) => `Enhancing artifact ${at} / ${n}`,
    levels: (from: number, to: number) => `+${from} → +${to}`,
    judging: "Working the chance out again",
    used: (n: string) => `Artifacts used up: ${n}`,
    doneAll: (n: number) => `Done: ${n}.`,
    outcomes: { top: "Max level", stopped: "Stopped", left: "Not finished" },
    settled: {
      dropped: "Marked to discard",
      useful: "Still of use to other characters",
      checking: "Checking",
    },
    spent: (n: string) => `Artifacts used up: ${n}.`,
    spentMora: (n: string, mora: string) => `Artifacts used up: ${n}. Mora spent: ${mora}.`,
    pending:
      "Materials may be added and not yet used. Press Esc in the game to leave the enhance screen, which takes them out again.",
    unread: "The last enhancement may have gone through. Check it in the game.",
    settingsChanged: (nextTier: boolean, fiveStars: boolean) => {
      const changes = [
        ...(nextTier ? ['"Enhance to Next Tier" was activated'] : []),
        ...(fiveStars
          ? ['"Allow Auto Adding of 5-Star Artifacts as Enhancement Materials" was turned off']
          : []),
      ]
      return `In "Input Settings", ${changes.join(" and ")}.`
    },
    nextTierClicked:
      'The switch of "Enhance to Next Tier" in "Input Settings" was clicked, but not seen to be on. Check it in the game.',
    fiveStarsClicked:
      'The switch of "Allow Auto Adding of 5-Star Artifacts as Enhancement Materials" in "Input Settings" was clicked, but not seen to be off. Check it in the game.',
    unlocked: (n: string) =>
      `Artifacts of 4 stars and below picked for a build that are not locked, or not read yet: ${n}. Nothing was enhanced. Lock them in the game and try again once auto sync has caught up.`,
    notRead: (n: string) =>
      `Artifacts to enhance that auto sync has not read: ${n}. Nothing was enhanced. Try again once auto sync has caught up.`,
    other: (piece: string) =>
      `One enhancement went to "${piece}", not the artifact chosen; check it in the game.`,
    otherUnknown: "One enhancement went to another artifact; check it in the game.",
    failures: {
      notBag:
        "Could not open the Artifacts tab of the Inventory, so it stopped with no more materials added. Go back to the game world and try again.",
      notInOrder:
        'Could not turn on "Show 5-star artifacts in order of acquisition", so it stopped with no more materials added. Turn it on in the game yourself and try again.',
      notEnhance:
        "Could not tell the enhance screen, so it stopped. Check what the game shows and try again.",
      unstaged:
        'The button on the enhance screen is not "Enhance to Next Tier", so it stopped with no more materials added. Activate it in "Input Settings" yourself and try again.',
      otherStars:
        'Could not tell that the materials leave out 5-star artifacts, so it stopped with no more materials added. Choose 4-star and below, or fewer stars, to the left of "Enhance to Next Tier" and try again.',
      settingsUnread:
        'Could not read "Input Settings", so it stopped with no materials added. In the game, activate "Enhance to Next Tier" and turn off "Allow Auto Adding of 5-Star Artifacts as Enhancement Materials" yourself, close that window and try again.',
      notTurnedOn:
        'Could not tell that "Enhance to Next Tier" is on after a click, so it stopped with no materials added. Activate it in the game yourself, close "Input Settings" and try again.',
      notTurnedOff:
        'Could not tell that "Allow Auto Adding of 5-Star Artifacts as Enhancement Materials" is off after a click, so it stopped with no materials added. Turn it off in the game yourself, close "Input Settings" and try again.',
      settingsOpen:
        'Could not close "Input Settings", so it stopped with no materials added. Close it in the game yourself and try again.',
      noLevel:
        'The game did not answer the F key for "Enhance", so it stopped. Enhancement materials or Mora may have run out.',
      otherLevelled: "The game enhanced another artifact than the one chosen, so it stopped.",
      noVerdict:
        "Whether to go on could not be worked out in time, so it stopped. No more materials were added.",
    },
  },
  picker: {
    bar: "Lock or unlock in the game",
    pick: "Select",
    done: "Done",
    picked: (n: number) => `${n} selected`,
    pickShown: (n: number) => `Select the ${n} shown`,
    clear: "Clear selection",
    lock: "Lock in game",
    unlock: "Unlock in game",
    hint: "Only 5-star artifacts can be locked and unlocked in the game.",
    nothing: "The selected artifacts are already set that way.",
    noUid: "This snapshot has no UID, so nothing can be done in the game.",
    toggle: (name: string) => `Select ${name}`,
  },
}
