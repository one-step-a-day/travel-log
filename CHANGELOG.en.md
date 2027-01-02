# Changelog

All notable changes to this project will be documented in this file. The
Chinese version is [CHANGELOG.md](CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.1] - 2027-01-02

### Added

- BetterGI now works out of the box for every download: an existing BetterGI on the PC (a remembered path, the uninstall registry entry, common install folders or a folder beside the app) is used first; when none is found, the first visit to the BetterGI page downloads the clean BetterGI 0.69.0 copy published with this release (about 480 MB), verifies its SHA-256, unpacks it into Travel Log's app data folder and starts and embeds it directly. Launch-together and daily schedules prepare that copy before they need it too. Download and extraction show progress in the page; failures explain the reason and keep the actions to choose an existing `BetterGI.exe` or open the release page. Users updating automatically from an older version get the same bootstrap without downloading a larger installer.
- GPL-3.0 compliance for the bundled BetterGI: v1.2.1 also publishes `BetterGI_bundle_0.69.0.zip` with BetterGI's official `LICENSE` and a source-address notice `SOURCE.txt` inside, without any local user configuration, cache or WebView2 data; the About page's third-party licenses, `THIRD_PARTY_NOTICES.md` and the READMEs now list BetterGI 0.69.0 (GPL-3.0).

### Fixed

- Fixed the BetterGI page, launch-together and daily schedules failing to start BetterGI on a PC that does not have BetterGI installed.

## [1.2.0] - 2027-01-02

### Added

- Merged upstream 0.9.0: a new Challenges page, a redesigned Home, grouped navigation in the settings rail, redesigned character, weapon and artifact detail pages, Optimizer teams, damage and enhance views, device statistics and error reporting, online metadata downloads, world and collectibles capture, and more; this fork's 2.0 travel log report theme, embedded BetterGI and schedules, icon gallery, community site shortcuts, auto-save snapshots and Battle Pass reading are kept.
- Local features (travel log and navigation brand icons, BetterGI embedding and scheduled tasks, icon gallery) were adapted to the upstream redesign; the settings rail, overview roster cards, panel radii, selected states and notices now keep the brand palette and readable contrast on the new components.

### Fixed

- Fixed the travel log page's broken classification and report data under the English UI: rules now read the game's Chinese names and type text while the page shows English names; the report and workbook always stay in Chinese, with Chinese reference data and regression tests added.
- The travel log report's Spiral Abyss, Imaginarium Theater and Stygian Onslaught rows now list every period in the snapshot span with its best record: most Abyss stars, best Theater run, and the best Stygian solo or co-op record by fights won, difficulty, medal and time; histories saved by the game's Challenge Summary, Past Performances and Battle Records Review are merged with the endpoints' current states, and every period stays visible without folding; the Stygian row keeps its full name and existing icon.
- Fixed travel log report and growth block edge cases: partial snapshots missing characters, weapons, artifacts, quests, achievements or exploration fields no longer invent changes; exploration repair now borrows only area points instead of the fallback snapshot's offerings and reputation; a Theater season's opening date uses the previous season's end on China's clock; the Temple of Space area counts toward Mondstadt again; spans with no changes still write their full-page preview and small copy; the probe grows when a long page is cut off; tiled shots no longer repeat sticky bookmark tabs; cleaning the section folder removes only pictures this tool wrote.
- Fixed other travel log report and workbook issues: report and workbook names are limited to a single safe file name, `[Content_Types].xml` is always the first workbook zip part, and the blank `UID:` line is omitted without a UID; report pins are scoped to one report instead of being overwritten by another report of the same account; saved span snapshots that no longer exist fall back to defaults and reversed ends are put back in time order; ties for "most used" font pick the device's own or a stable alphabetical choice.
- Fixed BetterGI integration and schedules: a failure to close the running BetterGI before launching no longer continues to start another; stale attach or detach calls no longer overwrite newer embedded state; scheduled tasks use the corrected multiple-instance and start-when-available settings, and one-dragon completion watches start reading the log after the new instance launches, so an old instance's cancel lines are not mistaken for the new run ending.
- Fixed Battle Pass, snapshot retention and bundles: a zero-point tick still updates the current reading but only exports when visible fields move; snapshot keep days are at least one day and repeated snapshot IDs are deleted and counted once; imported snapshot bundles are written to a temporary file and atomically replaced.
- Fixed the icon gallery service's CORS header to allow only the app and local dev origins; the side panel's delete confirmation is no longer covered by the embedded webview window; removed unused code and cleared all Rust Clippy checks.
- Fixed the black "Script Repository" window in embedded BetterGI when it is installed under Program Files: before launching BetterGI, opening its page or running a scheduled task, its `WebView2Data` folder now gets inherited write access for the signed-in user, so WebView2's browser process no longer fails with `0x800700AA`.
- Hardened the BetterGI integration further: the bundled BetterGI folder is no longer looked for inside Travel Log's elevated Program Files copy folder and is found beside the original exe or in Travel Log's app data folder instead; revoking the elevation grant now removes only files the grant itself created, so turning off "Always run as administrator" or refreshing the grant cannot delete BetterGI and its user data in the same folder; the WebView2 folder permission fix now runs only for installs under Program Files and no longer walks a user-folder cache on every start.
- Fixed BetterGI main window matching and embedding: the main window is identified by its localized titles and overlay, tray and desktop-twin helper windows are excluded, so script repository and web windows are no longer embedded or closed as the main window; a minimized or tray-hidden BetterGI window is restored directly instead of starting another process; maximized state is cleared before embedding (no repeated restore flicker) and restored on exit; blocking launch and old-instance closing work now runs off the UI thread and in sequence.
- Fixed BetterGI schedule edge cases: the old log file is drained before switching when the log rolls over at midnight; the "no one-dragon task" line is no longer treated as an end marker; if BetterGI exits during a one-dragon run, the remaining script groups are skipped promptly instead of waiting for the six-hour timeout.
- While BetterGI is embedded, its separate Windows notification-area icon is hidden and it can no longer pop out as its own window when Travel Log is hidden, minimized or on another page; quitting Travel Log now closes the embedded BetterGI instead of leaving a separate window or tray entry behind.
- Scheduled tasks now require "Always run as administrator" to be enabled: the schedule dialog explains this and disables saving until the grant is ready, the backend validates it too, and Settings will not turn the grant off while a daily schedule is on until its switches are turned off and saved first.
- Fixed security issues in exported reports: text and attributes are fully escaped, placeholder arguments are sanitized and unsafe icon keys rejected; every generated report gets a strict CSP with a random script nonce, and the section screenshot probe uses the same nonce; opening the report goes through the non-elevated shell wrapper. Added a "Hide UID (for public sharing)" option that keeps the full UID out of the page, workbook, file names and image folder name.
- Fixed travel log span anchors and state: only saved positive-ID snapshots are used; picking a start or end by hand turns off "daily first"; missing chosen snapshots show a warning with a reset action and disable generation; equal start and end snapshot cannot be written; old "written" notices clear when the span, account, font or products change; the success notice shows only file names instead of full local paths.
- Fixed challenge history loss when deleting snapshots: single and batch deletion now archive Theater and Abyss records in the same transaction, and batch deletion commits atomically; retention and range confirmations explain that manually imported snapshots are included, login anchors also take their session timeline, and challenge history is preserved.
- Privacy and updates: device statistics and error reports now default to off and must be opted into in Settings; update routing no longer sends this fork's CNB choice to the upstream mirror and risks installing an upstream build, while local test-server URLs stay untouched.
- BetterGI risk acknowledgement: the first visit to the BetterGI page, turning on the launch-together switch, or saving an enabled schedule now shows the simulated-input risk notice and asks for confirmation; the backend also checks acknowledgement before running a scheduled BetterGI launch; the sidebar label and tooltip now name BetterGI explicitly instead of the "BGI" abbreviation.
- Fixed embedded site webviews and BetterGI covering global dialogs and toasts: a shared observer now hides native content layers while any dialog, popover or toast is visible and restores them afterwards; embedded sites navigating outside their allowed domains open in the system browser instead of replacing the address-bar-less page.
- Travel log report and workbook additions: output options are renamed to full-page preview, chat-friendly image and expand growth details, with a new "Open the report in the browser when written" switch; the workbook's flat sheets get auto-filtering, coloured headers, DengXian font and thousands separators; regenerating only some image kinds keeps unchecked older output in the same folder.
- Fixed several UI details: negative zero on the item trend chart axis, the wishes card showing "no wishes" instead of a failed/stale read, duplicated auto-sync lines in the sidebar, and low-contrast small text in dark mode and on name cards, wish tiles and gallery counts.
- Fixed the missing minimize/maximize/close buttons in the title bar: tauri-plugin-decorum needs withGlobalTauri enabled to inject them; restored it and documented why.
- Follow-up from the second review: flat workbook sheets share the filled header style; report contrast is fixed for hit bubbles, rarity labels and consumed values; the last chapter bookmark stays highlighted at the page bottom; a direction with no movement in the overview shows a quiet dash instead of a red zero; removed 14 MB of unused static header art to shrink the program; common sites fold into one sidebar group, and update-source wording and comments match routing.
- Compatibility and multi-account: a BetterGI schedule saved before risk confirmation was required now shows a recovery banner on Home and resumes with its saved time and settings after confirmation; risk acknowledgement is shared across the page, schedule dialog and launch toggle so dialogs no longer stack; report output choices (workbook, section images, preview, small image, expand, hide UID, open after writing) persist across restarts; without a manual pick the account with the most snapshots opens first, a lock keeps the viewed account when another logs in, the page header shows the current account chip with a notice on locked login changes; retention confirmations count anchors and imports across all accounts and delete snapshots before writing the new keep limit.
- Fixed saving or resuming a BetterGI schedule while already authorized and elevated still claiming that "Always run as administrator" had to be enabled: the save command checked Program Files protection with the administrator's own rights, so it now checks the elevated copy's presence and state like the elevation status does, with localized recovery errors.
- After saving or resuming a BetterGI schedule, the success toast now lists the countdown to the next scheduled launch and shutdown (for example "The scheduled task will start in 1 hour 10 minutes (daily at 09:10)"), leaving out switches that are off.
- Fixed a BetterGI page left on "BetterGI was closed" with a separate BetterGI window when a scheduled task fired: the docked bounds are remembered before the task relaunch, and the fresh BetterGI process is docked back into the page automatically, including when the app was hidden in the tray with the page still open.
- Fixed the selection pill staying behind and covering Settings when the common-sites group is collapsed while a site or BetterGI page is active: the pill is hidden while the active row is folded away and reappears in place on another page.
- Moved BetterGI from "Common sites" into the "Tools" group beside Planner and Optimizer, matching its built-in role; "Common sites" now holds only external sites.

## [1.1.7] - 2026-12-28

### Added

- New "Reference → Icon gallery" page: an index and small previews of 31,321 icons built in, browsable and searchable across 22 categories; once a local icon library folder is connected, originals can be viewed, saved one at a time, or batch-exported with the original folder layout. Constellations and passive talents come in both coloured and white versions.
- The travel log report's header gains live scenes for the 18 chapters: they loop while the report is open and fall back to a still poster for screenshots or reduced motion; the report title and date range move above the artwork, and section images no longer repeat the report title from the second slice onward.
- The side menu adds shortcuts to official and community sites: Genshin official site, Observatory, Kongying Tavern, Spine assets, Story reader, BetterGI, Genshin Wiki and Miyoushe, opened in the system browser.

### Changed

- The side menu now scrolls on its own with a visible scrollbar, while the account card and launch button stay fixed at the bottom; group and item spacing in the menu is slightly tighter.

## [1.1.6] - 2026-12-26

### Added

- Artifact substat upgrade hit counts now show across the app: on artifact page cards, in the character overview and artifacts tab, and on every artifact row plus the tidy and comparison cards in the Optimizer, each substat that an upgrade hit shows a small count dot (hover for the meaning), matching how the travel log report counts them.

### Fixed

- Fixed progress bars being hard to read because their fill and track were too close in colour: progress bars on the overview, challenges and elsewhere now use dedicated bar colours in both themes (a deep slate-blue fill on a pale sand track in light, a bright slate-blue fill on a dark groove in dark); field borders are unchanged.

## [1.1.5] - 2026-12-25

### Added

- Merged upstream 0.8.4: the Optimizer (beta) gains Party and Tidy up tabs plus a Potential list of artifacts worth leveling, builds can list several artifact sets and pin a particular artifact, and default builds for every character were reworked (pick again if you had chosen another default build); artifacts can be marked keep or discard and right-clicked to lock, star or find in the game; wish share screenshots can be copied to the clipboard. Removed importing from a third-party tool's database, restoring wishes from the cloud and the overview's challenge history; fixed auto sync repeatedly asking to re-enter the game on some PCs (it now suggests Npcap), stars lost while finding, locking or equipping artifacts in the game, and stopping at artifacts made with a Sanctifying Elixir, among other Optimizer fixes.
- The brand-art interface theme returns (ivory/slate palette, soft corners, corner ornaments and sidebar icons, and more), with updated design notes.

## [1.1.4] - 2026-12-24

### Fixed

- Fixed missing or intermittent travel log section and preview images when the app runs elevated on Windows: under administrator elevation Edge's launcher process exits at once and hands the screenshot to another non-elevated process that writes the file seconds later, while the exporter read the image right after the launcher exited (sometimes picking up an earlier shot's file). Each shot now uses its own temporary output and profile folder and waits until the PNG is completely written and decodes cleanly (up to 120 seconds), removing temporary files afterwards and serializing report runs in the same process.

## [1.1.3] - 2026-12-24

### Added

- Merged upstream 0.8.3 (including 0.8.2): the Optimizer (beta) is reworked (a new "Solo" tab opened by default, build cards with an editor pane, "Potential" folded into base pieces, and team results grouped into recommended swaps / trade-offs / no change); character details link to Miyoushe and HoYoLAB guides; Radiant Spincrystal map markers and default builds now update online from Moongazer's public service. Also brings in upstream 0.8.2's fixes for in-game equipping and artifact lock state (upstream warns: if you used "Equip in game", lock/unlock or "Find in the Inventory", check whether your weapons were unlocked and check artifact locks — 0.8.2 does not restore locks already changed).
- The travel log page gains item pins (a pinned group at the top) and item count trends drawn from the snapshots that still keep full data; tiles in the HTML report start from the app's pinned list, and inside the report you can pin / unpin and switch the trend range between 7, 30, 90 days and all kept snapshots.
- Settings gains a separate "Interface font" choice (app default, system font, or any installed font) that changes only UI text, leaving the travel log report font untouched.

### Changed

- The travel log page now matches the bag page's branches and order: grouped by in-game item type, sorted by rarity then pinyin within each branch, with "Only changed" filtering without reordering; items use the same 80 px tiles as the bag with a permanent `+N/-N` badge, and currencies form one untitled block. The HTML report's tiles and branches follow this look too, while keeping change-size ordering. Inside the food group, character speciality dishes now form their own sub-branch right after ordinary dishes and before potions, on both the travel log page and the HTML report.
- The UI palette and decorative styling revert to stock Moongazer; theme-skin experiments do not continue on main.

### Fixed

- Single-weight interface fonts such as HYWenHei 85W no longer get synthetically bolded, keeping heavy text crisp.
- Fixed four travel log image-export issues: on very long pages the small full-page image could miss its 10 MB limit (it now has more size rungs plus a shrinking fallback); a failure of the small image no longer blocks the full preview, and section, small and full images are now written independently with partial files removed on failure; images wider or taller than JPEG's 65,535 px limit are refused and candidates scaled down proportionally instead of being silently truncated; when only some products fail to write, the page now shows a yellow partial-success warning and the folder holding the images that did succeed, instead of a green "generated" banner or raw English errors.

## [1.1.2] - 2026-12-22

### Added

- The auto sync panel gains "Auto-save snapshots": off by default; once on, enter the interval in minutes (5 at the shortest) and a snapshot is saved every that many minutes while sync runs.

## [1.1.1] - 2026-12-21

### Changed

- The travel log report's "Top changes" lists now grow with the span: TOP5 from seven days, TOP10 from fourteen days and TOP15 from thirty days (shorter spans still show one item each); a "!" note beside the heading shows these rules on hover or click.
- The travel log report's growth heading now shows the account's Adventure Rank (from the snapshot's `gi_player.ar`); when it moved in the span it reads like the rows below ("Adventure Rank 59→60", shown in Chinese in the report).
- The travel log page gains a "fully expanded" option: the page and the section, full and small images it writes show the growth block with every tag visible (no "show the remaining N" fold) and every detail panel opened from the start (its button switches to the collapse label and still folds it on click).
- The travel log report's footer drops the old title and grouping line and instead explains the full / near-full badges: each item goes by its own stack limit, reading full at the limit and warning from 95% of it (a 9999-cap item warns from 9500 and is full at 9999; ores cap at 99999 and dishes at 2000, each by its own cap).

## [1.1.0] - 2026-12-21

### Added

- Merged upstream 0.8.1: new gear page (experimental), in-game bulk lock/unlock of artifacts and locating base pieces, run as administrator on every start, character friendship progress and estimated days to max, item trend and pinned items, manual editing of Capturing Radiance in wish history, map markers for Radiant Spincrystals, guide search source picker, merged furnishing page and more; a new UI palette and corner radii; game data updated to 7.3.

### Changed

- Auto update is back on: updates come from this repository's Releases (`latest.json`); the About page can check for updates by hand and shows the release notes, a new version downloads in the background and "Restart to update" swaps it in and restarts; a portable copy in a read-only folder opens the release page instead. Versions 1.0.2 and earlier had empty update endpoints and need this version downloaded by hand once.
- The About page's credits now list the original author: Moongazer (Capybara_sea).

## [1.0.2] - 2026-12-20

### Added

- Icon download progress: while icons are downloaded ahead after startup, a strip under the title bar shows the count done, a progress bar and the percentage, and the matching settings row carries a bar too; the Travel Log page notes while icons are still downloading that a report written now would miss the icons not in yet (character avatars, talent and constellation icons), so it is not taken for a fault.

## [1.0.1] - 2026-12-20

### Changed

- New app icon: a fan-made circular Paimon badge (cream background, warm gold ring, with Genshin Impact's triquetra motif); the window, tray and desktop icons, the installer sidebar art and the in-app logo all follow it, and the animated logo is replaced by the static badge. Paimon and the game art are copyright HoYoverse and used only for this non-commercial fan tool (see the third-party notices).
- Rewrote the Chinese and English READMEs around real app and report screenshots with feature captions (10 showcase images), dropping upstream Moongazer's promo art and wording; the repository social preview is now the cream card with the triquetra watermark.

### Fixed

- The portable zip is now named in ASCII (`TravelLog_<version>_x64-portable.zip`) so GitHub Releases keeps the file name instead of dropping non-ASCII characters.

## [1.0.0] - 2026-12-20

### Added

- A Travel Log page on the bag view: pick two snapshots and export a web page, an xlsx workbook and section images to the Desktop in one click.
- The travel log font picker lists the fonts installed on this PC and adds a "most used" choice; the keep-days picker shows a hover note while a finite limit is set.
- The travel log's growth block gains a "Quests" row: comparing the start and end snapshots, it lists the Archon Quests, story quests, world quests and hangouts finished in between (with progress noted for those under way), with its own category icon.
- The character, weapon, artifact, achievement and quest rows of the growth block gain a "view details" button (collapsed by default): it opens each changed character's avatar with its star rating and the skill and constellation icons (locked constellations dimmed), the official rarity-plate icons and star ratings of changed weapons (copies that changed alike merge into one entry marked ×N beside the name), the official rarity-plate icons, set and slot, main stat and substats of newly maxed artifacts (the piece's total substat rolls shown as "Rolls N" at the top right; each substat an upgrade hit in a capsule with its hit count in a dot beside it, the rest plain), the titles and summaries of new achievements, and the kinds, names and summaries of new quests.
- The Travel Log page gains "Export snapshots" and "Import snapshots": exporting ticks any snapshot time points (the current span's two ends by default) and writes one bundle file to the Desktop; importing first looks through the Desktop, Downloads and Documents for bundled files, says so when this device has none, and otherwise lists every time point: those already saved, or older than the keep-days limit (which would be deleted right after import), are marked and cannot be ticked; the ticked ones come in with their original read times.
- The "Exploration" row of the growth block lists both the areas whose share moved and the offering systems leveled up in the span (Three Realms Gateway Offering, Rainjade Oblation, Memory Core, Shadow Realm Analyzer, the meeting points and so on), each offering behind its own emblem; areas and offerings are gathered by nation into the same big capsule whose nation sigil sits enlarged just outside it on the left (nations in order; within one, areas first, then offerings, each in its own order; the offering emblem inside a capsule is smaller, all the pills share one height, and a row holding a capsule aligns to its top so the row label stays beside the first line); the overview's Exploration card folds the Firmament's Temple of Space into Mondstadt and shows Memory Core under Mondstadt and the Shadow Realm Analyzer under Snezhnaya (reputation still follows each nation's own city reputation).

### Changed

- In the travel log's top-changes panel the gains and the spends now stack top to bottom (both the single cards and the two TOP5 lists) instead of sitting side by side; the TOP5 lists now use larger icons (24 to 32 px) and larger text (names 13 px, values 14.5 px, headers 12 px) with roomier rows, and the "most gained / most spent" headers and the +N / -N values now sit in capsules (green for gains, red for spends).
- The travel log page, workbook and section images now draw the currency block first, so it is the first section seen when the report opens.
- Travel log file names no longer carry the old broad-tabs suffix; they end with the generating account's UID instead (left out when the snapshot has none). The page, workbook, section folder and preview images all share the same name tag.
- 3849 item, weapon and artifact icons and 18 anniversary header illustrations are bundled into the app; the header rotates on every export and is cropped around its focal point.
- Renamed the app to Travel Log and disabled auto update; removed the "active days" line, the original author wording and the source line above the report.
- Unified the brand as Travel Log: dropped the "Wangyue ·" prefix from the window title, tray menu, product name, desktop executable name, UI wording and the workbook's source note.
- Renamed the travel log's "Today's Stars" panel to "Top changes" (the span is picked by hand now), and the empty-change notice now reads "No growth or activity changes in this span".
- The travel log's output picker now ticks only the report page by default; the workbook, section images and full-page images stay unticked until asked for.
- On spans of seven days or more the travel log's "Top changes" panel lists the top five gains and the top five spends (currencies excluded); shorter spans keep one of each.
- In the growth block each changed reputation line now starts with that region's own emblem (the classic five cities the reputation data covers) instead of the old generic reputation icon; reputation and offering levels only rise, so a lower reading (capture occasionally misreads another message as a city's reputation) is no longer shown as a change.
- The growth block's Quests row now uses the in-game quest icon; its heading shows the adventure handbook icon and the top-changes heading shows the backpack icon, in place of the diamonds.
- In the growth block, a row with several changes (characters, friendship, weapons, exploration and so on) now lays each change out as its own light tag that wraps as a whole instead of joining them into one run-on line with semicolons; a row with a single change stays plain text. A row with more than six changes shows the first six and folds the rest behind a "show the remaining N" button that expands and folds them in place.

### Fixed

- Chef dishes now cover every character's speciality, built from the game's recipes (127 dishes, including Escoffier's four event dishes) instead of 38 hand-kept names; every character's dish carries their sticker (120 characters; Aloy, Anastasya and Danica have no official stickers and use their avatars).
- Item names that put a space before the middle dot (such as the Lucky Latte dish) now find their bundled icon instead of falling back to the plain cached one.
- A single-weight font such as HYWenHei 85W is no longer synthetically bolded in reports.

## [0.9.0] - 2026-12-31

### Added

- A new Challenges page shows the past periods of the Spiral Abyss, the Imaginarium Theater and the Stygian Onslaught.
- Play time on the home page has a heat map, and the Settings page lists its groups at the left.
- The Optimizer (beta) has recommended parties, a chart of what the damage is made up of, and enhancing artifacts in the game.
- Pinned items in the Inventory can be reordered by dragging, and characters and weapons can all be selected at once when adding them to the planner.
- While auto sync runs, the chests, oculi and other collectibles you see and collect, and the places you go, are recorded on this computer for a later map feature.
- Travel Log now sends a device ID and error reports to Moongazer's public service (`api.moongazer.group`) by default, to count the devices online and to find problems; it can be turned off under Settings › Data.

### Changed

- The home, Overview, Characters, Weapons and Artifacts pages have a new look; the to-do moved to the home page, and the resin plan is now "Resin today" there.
- Character details have a new look.
- Wish banners are now updated online, so new ones show without updating the app.
- Capturing Radiance follows a newer counter model and shows its chance at the next 50/50.
- The Characters and Weapons pages open faster.
- In the priority of the Optimizer (beta), the elements now take turns; suggestions may change.

### Fixed

- Fixed locking, starring or finding an artifact in the game possibly changing the lock or star of another artifact.
- Fixed the to-dos of some events completing before their rewards were claimed.
- Fixed wrong Reputation levels on some accounts; your next login to the game corrects them.
- Fixed the window going blank when the interface fails.
- Fixed a number of display and animation problems.

## [0.8.4] - 2026-12-24

### Added

- The wish share screenshot can be copied to the clipboard.
- The Optimizer (beta) has Party and Tidy up tabs; right-click an artifact to lock, star or find it in the game.

### Changed

- A build in the Optimizer (beta) can list several artifact sets, and the Potential tab now lists the artifacts worth leveling.
- Reworked the default builds of every character in the Optimizer; if you had picked another of the default builds, please pick it again.

### Removed

- Removed importing from a third-party tool's database, restoring wishes from the cloud, and the challenge history on the overview; wish records and planner goals already imported stay.

### Fixed

- On some PCs where the default reading method does not work, auto sync kept asking to enter the game again; it now suggests Npcap.
- Finding, locking and equipping artifacts in the game could remove their stars, and stopped at artifacts made with a Sanctifying Elixir.
- Fixed several display and calculation problems in the Optimizer.

## [0.8.3] - 2026-12-23

### Added

- Character details now link to guides on Miyoushe and HoYoLAB.

### Changed

- Some data now updates online, without waiting for a new Moongazer version.
- Reworked the Optimizer (beta).

### Fixed

- In the Optimizer, artifacts worn by a character that is not changed along with the others could go to someone else.

## [0.8.2] - 2026-12-22

### Fixed

- If you have equipped gear in the game through Moongazer, check whether your weapons have been unlocked!
- If you have equipped gear in the game through Moongazer, check whether your weapons have been unlocked!
- If you have equipped gear in the game through Moongazer, check whether your weapons have been unlocked!
- If you have locked or unlocked artifacts in the game through Moongazer, or used "Find in the Inventory", check their locks too. This version does not restore locks that were already changed.
- Fixed a lock possibly being left changed when equipping or locating artifacts in the game was interrupted.
- Fixed equipping and locking artifacts in the game stopping on some PCs because no answer from the game was read in time.
- The Luckin Coffee collab dish now says how to get it.

## [0.8.1] - 2026-12-21

### Changed

- Improved the Optimizer (beta): it now picks artifacts by the character's actual damage.
- Moongazer comes back to the front after in-game actions.
- Hovering over a name that is cut short shows it in full.

### Fixed

- Fixed the Inventory opening and closing over and over during artifact actions in the game.
- Fixed auto sync not updating when artifacts are only taken off.
- Fixed wrapped and covered text in many places, and some English wording.

## [0.8.0] - 2026-12-21

### Added

- New Optimizer page (beta): it picks artifacts for all your characters and can equip them in the game automatically.
- Artifacts can be locked or unlocked in bulk in the game, and artifacts worth leveling can be located in the in-game Inventory. Moongazer has to run as administrator for this.
- New setting "Always run as administrator".
- The Characters page shows Friendship progress and the estimated days to the max level.
- The Inventory page shows item trends and can pin items.
- Capturing Radiance can be changed by hand in the wish history.
- Spincrystals can open their spots on the Kongying Tavern map; guide searches can use a chosen source.
- The Quests page shows the Friendship level needed; the Artifacts page can be sorted by time obtained.

### Changed

- Redesigned the interface.
- Furnishing Sets and the Furnishing Archive are now one page.
- A new installation keeps its data in the app-data folder inside the install folder.
- When auto sync needs administrator rights, the whole of Moongazer restarts as administrator.

### Removed

- Removed "Ask for administrator permission only once"; where it was on, "Always run as administrator" is turned on instead.

### Fixed

- Fixed planner characters above level 90 disappearing.
- Fixed some drop sources, anecdote triggers, the Furnishing Archive filters and misaligned layouts.

## [0.7.1] - 2026-12-18

### Added

- The Characters page can sort by artifact score.
- The Characters page can filter by artifact set.
- Launching the game from Moongazer can ask for administrator permission only once. Off by default; turn it on under Settings › Game launch.
- The Quests page can show only the chosen quest of a choice and only quests whose characters you have, and can show all summaries at once. Sandrone's tea parties are grouped together.
- More filter and sort options on the Weapons and Artifacts pages.

### Changed

- Column filters can take several options at once.
- Auto sync no longer needs administrator permission when it reads through Npcap.
- When other programs can change the Program Files folder (for example after it was moved to another drive), turning sync on asks each time again, and Settings says why.
- Reworded some interface text to be more formal.

### Fixed

- Fixed automatic updates installing Moongazer on drive C when the portable version's `portable` file was missing. If yours is missing, update by hand this time: download the zip and replace only `Moongazer.exe`.
- Fixed some wish archives that could not be deleted.
- Fixed the Cryo icon not showing on some networks, and redrew the element icons.
- Fixed the administrator prompt sometimes opening behind other windows when sync turns on with Moongazer.
- Fixed auto sync not saying Moongazer needs an update when its data is older than the game.
- Fixed data that seemed lost after a move to another drive was interrupted.
- Fixed auto sync sometimes saving a half-read snapshot, saving one under the previous account when switching accounts, and reporting a lost connection too early.
- Fixed some plans, to-dos and wishes of a deleted account coming back, and past challenge records not being deleted with it.
- Fixed the wish forecast counting the same character twice when added twice.
- Fixed the second of two lost 50/50s in a row being tagged as guaranteed when records have a gap.
- Fixed a failed restart to update needing a new download and not responding to clicks.
- Fixed icons of a new game version not being downloaded again until the next Moongazer version.
- Fixed the scroll position after switching characters and sub-pages, and some other small interface issues.
- Fixed daily, weekly and monthly resets, and Spiral Abyss, Imaginarium Theater and Stygian Onslaught times, of America and Europe accounts following the China servers' time.
- Fixed installing or updating stopping again and again because Moongazer could not be closed, while another program such as an antivirus was reading its file.
## [0.7.0] - 2026-12-17

### Added

- Account data can be exported as a GOOD file.
- Wish records can be saved as a screenshot to share.
- The About page links to the QQ channel (in Chinese).

### Changed

- Simpler page headers.
- In the wish records, UP is now gold and Radiance pink and blue.
- Completed goals in the planner have a section of their own.
- Artifact scores on character cards are now on the weapon line.

### Fixed

- Fixed some quests that can't be accepted counting as not completed on the Quests page.
- The Quests page no longer lists the weekly repeats of the Selenic Chronicles.
- Fixed weekly boss discounts showing as 4.

## [0.6.9] - 2026-12-17

### Added

- Entries on the Quests page open to show which quests are missing, with a video search, related achievements and more.
- A new Fishing Exchange page under Collection.
- The planner estimates the resin and days your goals still take.
- With "Read the wish history" on, wishes show as soon as they are made, and can turn into official records by themselves.
- Stygian Onslaught shows the enemies of this season and the next.

### Changed

- The Quests page groups more world quests by their series.
- 5-stars on the wish cards are now only marked UP or Radiance.
- The wish history link is kept until it expires.
- Auto sync now links Teyvat.me Capture v1.18.13.

### Fixed

- Fixed "The Moon Adorning the Night" counting as not completed.
- Fixed furnishing blueprints learned in game not showing at once.
- Fixed the days left and the best record of Stygian Onslaught.
- Fixed two weekly boss materials missing from custom characters.
- Fixed Statues, waypoints and bosses in other players' worlds being recorded as yours after many co-op visits.
## [0.6.8] - 2026-12-16

### Added

- Event wishes for the first half of version 7.3.
- A version filter on the achievements page.
- Reading the wish history now says when the official service is slow, and can be cancelled.

### Fixed

- Data no longer stops updating after auto sync misses something mid-game.
- Fixed planned weapons still showing as not owned after you get them.
- Fixed odes without records not being hidden.
- Fixed the notification coming back after you close it while the wish history is read.

## [0.6.7] - 2026-12-16

### Added

- Game content for version 7.3.
- Launch Genshin Impact from Travel Log, with playtime tracked by Starward if you use it.
- A new Furnishing Archive page under Collection.
- Artifact scores and wish records on the characters page, and adding a character to the planner from there.
- Goal editing, export and import, batch actions and a compact view in the planner.

### Changed

- Parts of the characters page are reworked.
- Characters' stats match the game's own panel.
- A goal joins the plan only after you click Add.
- The planner shows all Domains open during Overflowing Abundance.
- The Quests page hides the summaries of quests you have not done.
- The Lunar Arcana exchange site has a new address.
- The interface responds more smoothly, with some style improvements.
- Auto sync now links Teyvat.me Capture v1.18.11.

### Fixed

- Fixed the start times of announced events and overlapping text on the home page's timeline.
- Fixed some quests and the progress counts on the Quests page.
- Fixed how some furnishings on the Furnishing Sets page are obtained.
- Fixed Settings not saying why administrator permission could not be set up.
- Fixed overlapping text on a character's page in English.

## [0.6.6] - 2026-12-15

### Added

- A new Quests page under Collection.

### Changed

- The collection overview's cards are in a new order.
- Parts of the collection pages are reworked.
- Parts of the wishes page are improved.
- The interface's visual style is unified.

### Fixed

- Fixed some animations.

## [0.6.5] - 2026-12-14

### Changed

- The planner's Ready to level list adds the talents the materials cover after the level, each to the highest level it reaches, instead of waiting for the level goal.
- The collection pages' tables share one look, the furnishing set list gets column headers, and the headers sort the list, some also filtering it; the cooking type and status filters and the spincrystal status filter move into the headers.

### Fixed

- Learning a recipe, cooking, or placing a Radiant Spincrystal in the Serenitea Pot now updates the Cooking and Radiant Spincrystals pages right away, without logging in again.
- The overview's Stygian Onslaught time left follows the season's real end the game gives, matching the to-do list.
- In the banner history, each version's two halves also run newest on the left, matching the version order.
- The Lunar Arcana cards are centered in each row, so a short last row no longer sits on the left.

## [0.6.4] - 2026-12-12

### Added

- Can be built from source and run on Linux (community contribution).
- The cooking page can hide recipes past their deadline or not given on the account's server, leaving them out of the counts.

### Changed

- When adding a character to the plan, owned characters show their talent levels.
- On the cooking page, special dishes show within their recipe's row along with the character who makes them; long sources show in full on hover.
- The planner's Ready to level list shows the highest level the materials reach, ascensions included, rather than stopping at the next level cap.

### Fixed

- Mora in the overview is written down to the ten thousand from a million (or 100 million) on, so it no longer stays at the same rounded number.
- Event counters with no reward no longer count towards to-do progress, so events such as The Grand Defense no longer stop one short (39/40) once every reward is claimed.

## [0.6.3] - 2026-12-12

### Added

- A Wish summary page lists every character and weapon the wishes brought and how many times; hover or open one to see when each came.
- The Lunar Arcana page can copy a Box code, or open the Lunar Arcana exchange site and import it there.
- While you view an older snapshot, a notice tells you when the account has newer data and can switch to it.
- Settings and the welcome guide have a new "Start with Windows" option, off by default, with a choice of starting minimized to the tray.

### Changed

- The update source, connection test and automatic update check settings moved from the About page to Settings.
- Settings are regrouped, with shorter descriptions.
- Some wording on the wish and planner pages is clearer.
- Artifact piece and weapon type filters show the game's icons.
- The furnishing sets filter (All, Blueprint not learned, Primogems to claim) now works in every view.
- Restoring wish backups from Hutao Passport now signs in through the browser; Moongazer no longer handles the password.

### Fixed

- Auto sync works on PCs that dial the broadband connection (PPPoE) themselves, with Npcap as the reading method.
- The furnishing sets page shows the Realm Currency in your inventory, not the amount waiting in the Serenitea Pot.
- Wishes imported from other tools (such as paimon.moe converters) are no longer duplicated when wishes are read from the game.
- Wish forecast: multiple targets can include a custom weapon.
- A hidden UID keeps its first and last three digits; the eye icon switches it everywhere, wish imports follow the setting too, and the UID in the bottom-left account card is no longer cut off.
- Downloading all icons ahead no longer stops at the same count every time.

## [0.6.2] - 2026-12-10

### Added

- Finished achievements show the count the game keeps on the achievements page (such as 213 / 60).
- Wish records: the current account's local wish archive can be deleted.
- A Lunar Arcana collection page.

### Changed

- Wish records have a new layout.

### Fixed

- The Stygian Onslaught hint now says to open Battle Records Review; opening the menu alone sends no records.
- Auto sync is upgraded.
- Wish predictions model Capturing Radiance better.
- Miliastra Wonderland no longer has the "Pity estimated" tag.

## [0.6.1] - 2026-12-08

### Added

- The Characters page gets a rarity filter (5★, 4★) that works together with the element filter.
- Adding a character or weapon to the planner offers "Below max level only"; adding a weapon offers "Equipped only", and adding a character adds the weapon they wield too unless unticked.
- Furnishing sets: shows what Tubby sells blueprints, set blueprints and furnishings for in Realm
  Currency, and the total Realm Currency buying what is lacking costs.
- Home: the event calendar is now "Current events", the wishes and events of the official in-game
  notices on a timeline; click one for its notice. Events are tied to the to-do, which also lists
  those only the notices show.
- Planner: a material's tip shows the monsters that drop it, and the goals that need it and the
  monsters show as rows of icons.
- Planner: in a custom character's or weapon's material lists, local specialties and talent books
  are grouped by region, and hovering an option shows a larger icon and its name.
- Wish history: importing a UIGF file keeps its Miliastra Wonderland records too, and exporting
  writes them back; "Update records" reads Miliastra Wonderland's ode history too, and the reading
  notice shows which page it is on; the wish history page shows both odes' wishes and pity.

### Fixed

- Planner: the dialog that opens after adding a goal can be cancelled, which takes the goal out
  again, and clicking outside it no longer closes it as done.
- Planner: with Mora short, goals further down count what can be combined too; the Mora
  combining costs is counted in the Mora still needed.
- Planner: EXP books now sit in the Ascension row, and Mora is split between the Ascension and
  Talents rows by what it is spent on.
- When Windows keeps Program Files elsewhere (such as on D:) and Moongazer sits in its Moongazer
  folder, authorizing the sync helper once no longer makes that folder read-only, which kept the
  app from opening, reinstalling or uninstalling; a portable build whose data folder cannot be
  written says so on start.

## [0.6.0] - 2026-12-07

### Added

- Weapons, cooking, spincrystals and banner history can now be searched.

### Changed

- A more consistent look and smoother motion across the app.
- Unfinished hidden achievements are hidden by default; tick "Hidden achievements" to show them.
- Challenge history follows the current account; accounts only imported from Snap Hutao, with no snapshot, no longer show past seasons.
- Some cooking type and furnishing set names were adjusted.
- WebView2 113 or later is now required; older versions get an update prompt at startup.
- The To-do card's "Shown tasks" popover now has a title and a short explanation.

### Fixed

- The installer no longer asks for a language.
- The notice for a failed update download is now red.

## [0.5.7] - 2026-12-05

### Changed

- Game icons now come first from Snap Hutao's icon host, quicker from mainland China; the ones it lacks still come from Enka.Network and Project Amber.

### Fixed

- Banner history counts the Chronicled Wish's five-stars in "Since" and the counts.
- Old wishes another tool filled in at one made-up time no longer mark limited five-stars as lost 50/50s.
- With auto sync on, the Artifacts page no longer jumps back to page 1, and Inventory and Achievements no longer cut back to the first 60.
- Achievements: the counts on the state filters follow the search and "Exclude hidden" too, as the list does.
- Travelers' Tales: an empty list with an area or character picked now says "No matching anecdotes", not "All completed".
- Searching the full wish records and the wish prediction targets ignores letter case.

## [0.5.6] - 2026-12-03

### Changed

- Wish records: before any records are there, the page also offers Update records.

## [0.5.5] - 2026-12-03

### Added

- Wish records: the menu of "Update records" can update all records to fill in gaps, read with a
  wish history link from another tool, or copy the link for other tools.

### Changed

- The wish history is no longer read by itself: open it in the game once, then click Update records
  on Moongazer's wishes page; click it again any time later in the same login (within 24 hours).
- With glass on, the shade behind dialogs is lighter, so their glass shows.
- Importing and exporting wish records moved into the wishes page's settings button, and the Wishes
  section of Settings.

### Fixed

- Wish forecast: after the pity was edited by hand, newly read wish records now update it instead
  of the edited values staying.
- With an outdated WebView2 Runtime, the window is no longer blank: the app says so at start and
  can download and install the latest one.

## [0.5.4] - 2026-12-02

### Added

- Travelers' Tales: a "How it works" note on how anecdotes refresh and how many Stamps there
  are.
- Overview to-do: hovering a task's name says what it is (such as Paimon's Bargains).

### Changed

- The wishes page drops its account picker and follows the account picked at the lower left.
- Wish predictions: Genesis Crystals and the wish refund are counted in with a switch.
- Icon prefetch downloads 8 at a time and no longer slows down while the game runs.
- The planner drops its account picker and follows the account picked at the lower left.
- Wishes: older UIGF files that name items without IDs are also read in Traditional Chinese,
  Japanese and Korean; skipped records now say whether they were other banners or unreadable;
  exports are UIGF v4.2.

### Fixed

- Wishes: a UIGF v4 file without a time zone is read in its server's time zone by UID (it
  was always UTC+8).

## [0.5.3] - 2026-12-02

### Added

- Npcap as a way to read for auto sync. If sync still fails, try switching to Npcap in
  Settings → Auto sync → Reading method.

### Fixed

- Auto sync now links Teyvat.me Capture v1.18.8 (its new chest data is for uploads only;
  Moongazer does not keep it).

## [0.5.2] - 2026-12-02

### Changed

- Furnishing sets: the by-set view filters all sets, sets not obtained, or those with Primogems
  to claim (the default); the first two show every companion, styled as to claim, claimed or not
  owned.
- The overview's current challenge bars now fill as the period goes by, nearly full on its last
  day.

### Fixed

- Wish records: importing a UIGF file no longer does nothing at all on some PCs; Moongazer now
  reads the chosen file itself, and says why and logs it when the file cannot be read.

## [0.5.1] - 2026-12-02

### Fixed

- Auto sync: on some PCs that merge network packets, it no longer stays at "Waiting to enter
  Teyvat" after switching to the compatible way of reading; it switches once more, and entering
  again from the title screen is enough.

## [0.5.0] - 2026-12-02

### Added

- Settings → Data: import wish records, cultivation projects and past Spiral Abyss,
  Imaginarium Theater and Stygian Onslaught records from Snap Hutao, or restore wish records
  from a Hutao Passport (thanks to Masterain98).
- Challenge history on the overview; the wishes and planner pages can switch to accounts that
  only have imported data.

### Changed

- Uses less memory while minimized or in the tray, and keeps only the last 3 pages visited
  open in the background.
- Wish records keep only what UIGF requires; ranks and names are looked up by item id when
  shown.

### Fixed

- Updates: when a newer version comes out after one has been downloaded, restarting installs
  the newest at once, rather than updating twice.

## [0.4.8] - 2026-12-01

### Fixed

- Expeditions: after collecting rewards, or sending characters while others are still out, the
  overview updates at once, without opening the expedition screen again.
- Auto sync: on some networks, it no longer stays at "Waiting to enter Teyvat" after you return
  to the title screen and enter again.
- Wish records: UIGF files from Snap Hutao, whose records give only the item id, now import.
- Achievements: an account that still carries a removed achievement no longer says "1 entry from a
  newer game version".

## [0.4.7] - 2026-12-01

### Changed

- Performance improvements.
- While minimized or in the tray the window is no longer drawn, pages you have left no longer redraw
  as new data comes in, and auto sync takes less of the computer during play.

### Fixed

- Achievements: a hidden achievement that is in the game's data but cannot be got is no longer
  listed, so there are 1,909 in all.
- Auto sync: on some PCs it kept reading the account and never finished; it now changes how it
  reads, and entering the game once more from the title screen, as it asks, finishes the sync.

## [0.4.6] - 2026-11-30

### Added

- A FAQ, opened from the About page or the sync panel, including what to do when auto sync cannot
  read the game with an accelerator on.

### Fixed

- Wish records: when a file from another tool wrote both character event wishes as one, the other
  banner's featured character is no longer tagged Lost, and the guarantees and Radiance count after
  it are right again; importing such a file offers a fix, which moves the wish that gave that
  character back to that banner, in Past banners too.

## [0.4.5] - 2026-11-30

### Added

- Wish records: older UIGF v2 and v3 files can be imported, and records named only in Chinese,
  without item ids, are matched to their characters and weapons.
- Update source: new versions can come from GitHub or the China mirror (CNB). By default both are
  checked at once, one that cannot be reached is passed over, and when both have the new version it
  downloads from the faster one; the About page can test both and show their download speed.

## [0.4.4] - 2026-11-30

### Fixed

- On a PC without Windows' packet monitor (pktmon), auto sync no longer keeps saying it cannot
  read network data; it reads another way instead.

## [0.4.3] - 2026-11-30

### Added

- Furnishing sets: click a furnishing's name to copy it for pasting in the game;
  Furnishings needed also lists the materials for crafting the missing ones, against the
  inventory.
- Reminders: the bell on the overview's daily, current challenges and to-do cards sets, per
  account, when each reminder comes, such as Original Resin reaching an amount, Daily Commissions
  a while before reset or the Spiral Abyss before it ends. They go to the message center, and out
  as Windows notifications while Moongazer runs in the background.

### Changed

- Stygian Onslaught counts as done with every fight won at difficulty 5 or higher (was 6).
- In the first week of each wish phase, the planner and resin plan count every talent and weapon
  Domain as open all day.
- Banner history's table stays fixed in the window and scrolls on its own; drag it with the left
  mouse button to look around.
- The QQ group number on About is now a link; click it to copy the number.

### Fixed

- Past banners: Chronicled Wish cards no longer lay their character and weapon icons outside the
  card.
- Auto sync no longer misses every login when it starts after the game has been running for about
  8 hours or more, such as when Moongazer restarts to update.
- Cards and text no longer shift by a pixel as a page finishes rising in, and the element icon on
  character avatars sits centered.

## [0.4.2] - 2026-11-30

### Added

- Welcome guide: on the first run it walks through the language, auto sync and other common
  settings; it can be opened again from About.
- Turning on auto sync asks for administrator permission only once (and once more after Moongazer
  updates); this can be turned off in Settings.
- Every game icon is downloaded ahead in the background, so pages do not wait for icons to load;
  this can be turned off in Settings.

### Changed

- Dialogs now share the glass look of menus and panels; with Glass effect off in Settings they are
  solid.
- The installer's Chinese pages use Microsoft YaHei UI and show the app's Chinese name.

### Fixed

- Auto sync now links Teyvat.me Capture v1.18.7: after you open the namecard picker in the game,
  the namecards you own are saved too (not shown in the app yet).
- Wishes now know the banners of 7.2 phase II, so wishes on them are no longer all counted as lost
  50/50s. In English, the 6.5 phase II Chronicled Wish is no longer missing, and banner names no
  longer start with "Event Wish" or show one in Chinese.
- Travelers' Tales: without Lauma, the tags and note on "Time to Say Farewell" are no longer faded
  and are easy to read.

## [0.4.1] - 2026-11-29

### Added

- Auto sync now keeps, for 30 days, the game messages that caused each recorded change, to help
  track down problems.
- Collection has a new Cooking page: learned recipes, Proficiency, which special dishes are in the
  Archive, and where to obtain the recipes not learned yet.

### Fixed

- After auto sync reads several other players' profile cards, the overview no longer loses your
  profile picture, name card, birthday and signature.
- When expeditions end, the overview's expeditions no longer drop to one character.

## [0.4.0] - 2026-11-28

### Added

- English interface: switch between Simplified Chinese and English in Settings (the first run
  follows the system language). Game content such as characters, items, achievements and
  anecdotes uses the official English names, and the tray menu and update notes follow too.
- The account list in the side panel can delete an account, with its snapshots, sync
  timelines, wish records, planner and to-do settings; the one auto sync is reading cannot be
  deleted.
- A wishes page: records by banner with pity and past banners, and what your wishes are likely
  to bring. Records import from and export to UIGF v4. Automatic reading, off by default and
  turned on in Settings, reads the game's wish history online when you open it in the game.
- Settings can make closing the window quit Moongazer (by default it still goes to the tray).

### Fixed

- Text in the auto sync panel no longer jumps when the pointer moves over it.
- Auto sync now links Teyvat.me Capture v1.18.5: Bilibili server accounts are expected to be read
  too (not yet tested); the UID comes from the game's login reply first; in another player's
  world, the host's boss data is no longer taken as your own.

## [0.3.5] - 2026-11-26

### Added

- The collection has furnishing sets (the companions' primogems left to claim, and a list of the
  furnishings those sets need with what the bag lacks and how to get it) and spincrystals by
  area. Auto sync now reads the furnishings in the bag.

## [0.3.4] - 2026-11-25

### Added

- Home turns to the game: time to the resets and the next version, the newest snapshot with the
  tasks left, time played as auto sync saw it, and a calendar of the version.
- The overview has a to-do card (battle pass, reputation, shop, Adventure Rank rewards, events and
  custom tasks, ticked by themselves where the snapshot tells) and where to spend resin, a place a
  row in order of priority with what is short there.
- The planner lists up to five goals whose next step has its materials, with what to combine or
  convert first.

### Changed

- Hovering a material in the planner's summary or today list also shows each combining or
  converting step with icons, added up over all goals, and no longer what the bag holds.
- Section titles on the overview sit inside their cards, each card's title on one line at one
  size.
- The achievements page drops the title over the list; in a wide enough window the goals and the
  achievements scroll each on their own.

### Fixed

- Weekly boss discounts in Leyline files from Teyvat.me Capture 1.13.2 and earlier are no longer
  read the wrong way round.
- With auto sync, the list of running events no longer drops to one when a single event moves on
  (spending resin on the weekly training event, trying a trial character).
- Paimon's Bargains carry over from the last time the shop was read, so a new login no longer shows
  them as not read.

## [0.3.3] - 2026-11-24

### Changed

- Hovering a planner material shows what there is for that goal of what it needs, then each
  combining or converting step with icons and what is still needed after them.
- The planner's summary keeps what converting makes up, and what it costs, when showing only what
  is short; weekly boss materials come before world boss ones.

### Fixed

- The planner's note on the event that opens every domain uses the event's name in the Chinese
  client.

## [0.3.2] - 2026-11-23

### Added

- The achievements page can sort by finish time, the latest first.
- Auto sync notes which twin the Traveler is, and the pages show the Traveler with that portrait.

### Changed

- The daily card estimates when Realm Currency will be full from the Adeptal Energy, and counts it
  up over time.
- The planner's material cells say what is short, or once there is enough, what is needed, in grey,
  and fade.
- Right-clicking in the app no longer opens the browser's menu, except in text fields.
- The UI font is now Sarasa Gothic, with Segoe UI for digits; semibold titles and names no longer
  show as bold.
- Status colors are one set across the app: green for done and gains, amber for warnings, red for
  errors, shortages and losses. Errors and shortages read better in the dark theme, green and amber
  text in the light theme.

## [0.3.1] - 2026-11-23

### Added

- After auto sync is first started by hand, Moongazer asks whether to start it with the app.
- About can show the changelog, and the first start after an update shows what changed.
- The planner can count on converting spare element gems and weekly boss materials, each with its
  own switch in the planner's settings; it shows what is converted and the Dust of Azoth or Dream
  Solvent spent.
- The overview's challenges are marked done at full stars, or for Stygian Onslaught a full clear.
- Each anecdote's tips have a "Video guide" link that searches Bilibili for the guide author's
  video.
- Hovering a planner material also shows how many the bag holds in all, before the goals share it.

### Changed

- On wide screens the character, weapon, artifact, bag and planner pages fill the window's width.
- The weapon page opens with cards, and its view buttons are in the same order as the character page's.
- The planner's material icons are larger and closer together.
- Adding a goal leaves out what is already planned, and owned weapons show their refinement.
- Adding a goal lists owned characters and weapons by level, highest first.
- On the daily card, the notes for resin, the realm currency and the transformer sit under their
  values, leaving just the bar in the middle.

### Fixed

- Dropdown menus are translucent like the other popups, and the planner's priority switch looks like
  the ones in Settings.
- Picking an area on the anecdotes page lists only the characters with anecdotes there, with that
  area's counts.
- The add goal dialog and the achievements page's category column keep their size while searching
  or filtering.
- The overview's progress bars are one thickness and the daily card's line up; bar tracks show
  clearly in the light theme.
- In the light theme, borders, boxes inside cards, toggle groups, tags and element icons show
  clearly, and green and amber text is easier to read.
- The artifact and weapon icons on a character's page are colored by rarity, as on their own pages.

## [0.3.0] - 2026-11-22

### Added

- A Planner page under a new Growth group: goals for characters and weapons, what they still need
  from the bag in card order, and what can be raised now; ones not out yet can be planned too.

### Changed

- Hidden achievements show their description too, finished or not.
- Settings can write large numbers in K, M and B instead of the Chinese units.
- Hover tips use the app's own popup instead of the system's.
- Icons sit on the game's rarity colors, easier to tell apart.

### Fixed

- The overview's daily card no longer says "not read" for full resin, reads finished commissions
  on more days, with or without a fixed commission region, and follows them as they are done;
  when it still cannot, hovering the row says what to do.
- Auto sync now links Teyvat.me Capture v1.18.4: spending all resin no longer leaves the old count,
  and the UID, weekly boss discounts and the Aranara list are no longer lost in some cases.

## [0.2.0] - 2026-11-21

### Added

- A Collection page in the side menu, also opened from the overview's anecdotes card.
- Achievements: by category and series, with the game's category icons, counts, primogems and
  versions, and a Bilibili video search for each; unfinished hidden ones keep their description
  covered and can be left out.
- Anecdotes: by character and area, with places, how hidden ones come and what comes first,
  seals, the fewest days the rest take, and a note when the seal reward waits to be claimed.

### Changed

- The account and auto sync share one block at the bottom of the side menu; the theme is set
  in Settings.

### Fixed

- The overview counts 156 anecdotes (155 without Lauma) instead of 161, and says new ones wait
  until the seal reward is claimed.
- Before the first snapshot, the home page shows auto sync's stage once it is on, and the pages
  no longer suggest turning it on again.

## [0.1.1] - 2026-11-21

### Added

- The installed build can move its data to another folder in Settings, and back.
- Restarting while auto sync is connected asks first: syncing resumes after you
  return to the title screen and enter again.
- About and the READMEs link to the QQ group (90376195).

### Changed

- The ascension star no longer shows on a character at level 90/90.
- The home page opens with three lines from the letter under the welcome, and
  without data puts "Start sync" first, with importing a file below.

### Fixed

- Icons with transparent parts no longer show a letter behind them.
- Waiting long at the title screen no longer reads as an outdated Moongazer.

## [0.1.0] - 2026-11-20

### Added

- Account overview, characters, weapons, artifacts and inventory pages; the
  lists have filters.
- Importing Leyline files as snapshots, with what changed since the previous
  one; a file that looks wrong is saved only after you confirm.
- Auto sync while you play: a snapshot at each login and a timeline of what
  changed.
- Several accounts, switched in the side menu, or by auto sync at login.
- A message center for updates and auto sync's messages, Windows
  notifications when auto sync has a problem, and a tray icon.
- An installer and a portable zip; updates download in the background and
  go in when you restart from the app.
- Settings page, light and dark themes, animations, and game icons that
  download when first shown.
- About page with help and feedback, acknowledgments and third-party
  licenses.

[unreleased]: https://github.com/one-step-a-day/travel-log/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/one-step-a-day/travel-log/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/one-step-a-day/travel-log/compare/v1.1.7...v1.2.0
[1.1.7]: https://github.com/one-step-a-day/travel-log/compare/v1.1.6...v1.1.7
[1.1.6]: https://github.com/one-step-a-day/travel-log/compare/v1.1.5...v1.1.6
[1.1.5]: https://github.com/one-step-a-day/travel-log/compare/v1.1.4...v1.1.5
[1.1.4]: https://github.com/one-step-a-day/travel-log/compare/v1.1.3...v1.1.4
[1.1.3]: https://github.com/one-step-a-day/travel-log/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/one-step-a-day/travel-log/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/one-step-a-day/travel-log/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/one-step-a-day/travel-log/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/one-step-a-day/travel-log/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/one-step-a-day/travel-log/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/one-step-a-day/travel-log/compare/v0.7.1...v1.0.0
[0.9.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.8.4...v0.9.0
[0.8.4]: https://github.com/Moongazer-Project/Moongazer/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/Moongazer-Project/Moongazer/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/Moongazer-Project/Moongazer/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.9...v0.7.0
[0.6.9]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.8...v0.6.9
[0.6.8]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.7...v0.6.8
[0.6.7]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.6...v0.6.7
[0.6.6]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.5...v0.6.6
[0.6.5]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.7...v0.6.0
[0.5.7]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.6...v0.5.7
[0.5.6]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.5...v0.5.6
[0.5.5]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.4...v0.5.5
[0.5.4]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.3...v0.5.4
[0.5.3]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.8...v0.5.0
[0.4.8]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.7...v0.4.8
[0.4.7]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.6...v0.4.7
[0.4.6]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.5...v0.4.6
[0.4.5]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.4...v0.4.5
[0.4.4]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.5...v0.4.0
[0.3.5]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.4...v0.3.5
[0.3.4]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Moongazer-Project/Moongazer/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/Moongazer-Project/Moongazer/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/Moongazer-Project/Moongazer/releases/tag/v0.1.0
