<div align="center">

[简体中文](README.md) · **English**

<a href="https://github.com/one-step-a-day/travel-log/releases/latest">
<img src="assets/screenshots/travel-log/en/hero.webp" alt="Travel Log: pick two Genshin Impact account snapshots and generate your Travel Log report in one click.">
</a>

<a href="https://github.com/one-step-a-day/travel-log/releases/latest">
<img src="assets/screenshots/travel-log/en/download.webp" width="220" alt="Download latest">
</a>

Windows 10/11 (64-bit) · Free · Chinese / English UI · Unofficial tool

An independent fork of [Moongazer](https://github.com/Capybara-sea/moongazer) · Unofficial tool, not affiliated with HoYoverse; game art, icons and game data belong to HoYoverse and are included for personal study only

</div>

## How it works

<img src="assets/screenshots/travel-log/en/steps.webp" alt="Three steps: pick start and end snapshots; click Generate my Travel Log! and the web page, workbook and section images land on your Desktop; the whole span on one page.">

## Features

<img src="assets/screenshots/travel-log/en/feature-log.webp" alt="From a snapshot to a travel log: data is read when you log in to the game and every snapshot is saved; start / end show the weekday and “first of the day”; only changes shown by default, with item search; seven category tabs filter in one click; only Travel Log is ticked by default; click Generate my Travel Log! and the outputs land on your Desktop">

<img src="assets/screenshots/travel-log/en/feature-outputs.webp" alt="One run, three outputs: click Generate my Travel Log! and the web page .html, workbook .xlsx with 4 sheets and section images (7 categories of 3x long images + full-page preview) land on your Desktop">

<img src="assets/screenshots/travel-log/en/feature-transfer.webp" alt="Snapshots on the go: new Export and Import snapshots; tick the time points to take; Desktop, Downloads and Documents are all searched automatically; import on another PC and generate the travel log just the same">

<img src="assets/screenshots/travel-log/en/feature-report.webp" alt="Every span, on one page: top five gains and spends, View details, fold &amp; expand">

<img src="assets/screenshots/travel-log/en/feature-artifacts.webp" alt="Artifacts &amp; weapons: total rolls and hit counts of newly maxed artifacts, boosted substats marked in capsules, new copies and star ratings">

<img src="assets/screenshots/travel-log/en/feature-explore.webp" alt="Exploration · offerings · reputation: area exploration, offering systems and city reputation grouped by nation">

<img src="assets/screenshots/travel-log/en/features-upstream.webp" alt="Already built into Moongazer: auto sync (reads data when you log in to the game, saves every snapshot), overview, characters &amp; bag, collection, wishes &amp; planner, UI &amp; privacy">

<details>
<summary>Feature details</summary>

### Travel Log (what this fork adds)

- **One-click export**: on the Travel Log page choose the start and end snapshots (by default the first snapshot of each day); it writes to the Desktop and opens the page; file names end with the generating account's UID (omitted when the snapshot has none):
  - `旅行日志_<start>_<end>_<uid>.html` (the web report);
  - `旅行日志表_<start>_<end>_<uid>.xlsx` (4 sheets: daily changes, all changes, all items, notes);
  - `分类段_<start>_<end>_<uid>/` (one 3x screenshot per section plus a full-page preview).
- **Exploration and offerings**: the growth block's "Exploration" row lists each area whose share moved and the offering systems that leveled up in the span (Three Realms Gateway Offering, Rainjade Oblation, Memory Core, Shadow Realm Analyzer, the meeting points and so on), each offering behind its own emblem; areas and offerings are gathered by nation into the same big capsule whose nation sigil sits enlarged just outside it on the left. In the overview's Exploration card, the Firmament's Temple of Space counts toward Mondstadt — whose tile also lists its offering Memory Core — and Snezhnaya's tile lists the Shadow Realm Analyzer; reputation still shows each nation's own city reputation. When a snapshot lacks exploration points, they are filled in from the nearest complete snapshot.
- **Top changes and growth & activity**: the overview ranks the top five gains and spends by change amount; every growth row is laid out as tags (characters, friendship, weapons, artifacts, exploration, reputation, achievements, quests) and folds after six items behind "show remaining N"; reputation and offering readings only record real changes, and readings that drop back are ignored.
- **Artifact details**: newly maxed artifacts show slot, main and substats and total "rolls ×N"; boosted substats are capsules showing how many times they were hit.
- **Header art**: 18 illustrations from the anniversary album recropped around their focal point and bundled into the exe; every export rotates to the next one.
- **Font picker**: the report's font list is read from the fonts installed on this PC (DirectWrite on Windows). A "most used" choice picks the font that has written the most reports. Fonts are referenced by name only and never bundled.
- **Retention hint**: when a finite keep-days limit is chosen, a note beside the picker explains on hover that snapshots older than N days are deleted; nothing is shown for "keep everything".
- **Snapshot export and import**: on the Travel Log page, Export snapshots ticks any time points (the current span's ends by default) into a bundle file on the Desktop; Import snapshots first looks through the Desktop, Downloads and Documents for bundles, says so when there is none, and otherwise lists every time point (those already saved or past the keep-days limit are marked and cannot be ticked) to bring in with their original read times.
- The page always groups by the author's 7 broad tabs; dates show the weekday; "active days" and the original author's name are removed.
- **Auto update**: updates come from this repository's Releases (`latest.json`); updates are checked at startup (can be turned off in the settings), a new version downloads in the background and the "Restart to update" button on the About page swaps it in and restarts; a portable copy in a read-only folder opens the release page instead.
- **Embedded BetterGI**: **Tools › BetterGI** runs BetterGI inside the app, with launch-together and daily schedules. An existing BetterGI install on the PC is used first; otherwise the first visit automatically downloads and verifies the bundled BetterGI 0.69.0 published with each release (GPL-3.0, no separate install needed), and a local `BetterGI.exe` can still be chosen by hand.

### Features from upstream

- **Home** (首页): what to spend today's Original Resin on, the to-do (Daily Commissions, expeditions, Realm Currency, the Spiral Abyss and other challenges, and the events running), the wishes running and the time played each day.
- **Overview** (总览): Spiral Abyss and other challenge progress, Mora and Primogem trends, and the changes from each login; exports account data as a GOOD file that Genshin Optimizer and other tools can import.
- **Challenges** (挑战): past periods of the Spiral Abyss, the Imaginarium Theater and the Stygian Onslaught (stars per chamber, badges and casts).
- **Characters, weapons, artifacts and inventory**: synced automatically, with filters; character details show art, build conclusions, damage breakdown and progression, and pinned inventory items can be reordered by dragging.
- **Collection** (收集): achievements, Travelers' Tales, furnishing sets, spincrystals and cooking.
- **Wishes** (祈愿): wish history by banner with pity and past banners, UIGF import and export, and what the wishes you have are likely to bring; banners update online.
- **Planner** (规划): set goals for characters and weapons, and see the missing materials and what to craft first.
- **Optimizer (beta)** (配装): solo builds, recommended parties, a damage breakdown chart, a Potential list with one-click in-game enhancement, tidy-up and comparison.
- **Reminders**: set per account on the home page's Resin today (今日体力) and To-do (待办) cards when each comes, such as Original Resin reaching an amount, Daily Commissions a while before reset or the Spiral Abyss before it ends; also sent as Windows notifications while Travel Log runs in the background.
- **Multiple accounts**, switched automatically when you log in to the game.
- Chinese and English UI, light and dark themes; account data stays on this PC.

</details>

## Report screenshots

![Report cover: span, magnitude and change counts](assets/screenshots/travel-log/report-cover.jpg)

![Overview: top changes (top five gains and spends) and growth & activity rows (characters, friendship, weapons, artifacts, exploration, reputation, achievements, quests)](assets/screenshots/travel-log/report-overview.jpg)

![Section cards: currency with item icons and deltas](assets/screenshots/travel-log/report-currency.jpg)

What the "view details" button opens:

![Character changes: avatars, star ratings, skill and constellation icons](assets/screenshots/travel-log/report-characters.jpg)

![Weapon changes: star ratings, copy counts and icons](assets/screenshots/travel-log/report-weapons.jpg)

![Newly maxed artifacts: slot, main and substats, total rolls and substat hit counts](assets/screenshots/travel-log/report-artifacts.jpg)

## Before you start

- Requires 64-bit Windows 10 or 11, with the PC version of Genshin Impact running on the same computer. Mobile, cloud and console versions cannot be synced. Auto sync has so far been tested only with the Chinese (mainland) PC client.
- Travel Log is an unofficial tool, used at your own risk; it is not affiliated with HoYoverse.
- No HoYoLAB, miHoYo or other login is required. Account data (snapshots, wishes, records) stays in the local data folder and is not uploaded. While auto sync runs, the chests, oculi and other collectibles you see and collect and the places you visit are also stored in the local database and are not uploaded.
- Auto sync needs administrator rights, only reads Genshin's network traffic, never sends data to the game or modifies game files.
- Radiant Spincrystal map markers, character guide links, default Optimizer builds and wish banners are fetched online from Moongazer's public service (`api.moongazer.group`) without sending account data; app updates are still checked only against this repository's Releases.
- Travel Log does not send device statistics or error reports by default. Turning on "Send device statistics and error reports" under Settings › Data sends both to Moongazer's public service (`api.moongazer.group`); turning it off stops both. The device ID is a hash computed from the motherboard's hardware IDs (the system UUID and the board's serial number), sent along with Travel Log's requests to its own server to count the devices online; where the board has none, Windows' MachineGuid is used instead, and on Linux `/etc/machine-id`; the IDs themselves are not sent. Error reports go out once after a start and then once an hour, only when there are errors, and hold Travel Log's version, the system's version number, whether Travel Log is the portable build, whether it runs as administrator, and the warnings, errors and crashes in Travel Log's log (the interface's and the sync helper's errors included, why an action failed, and the size of the game's window and the screen recognised when an in-game action stops early; the interface's errors come with the code locations of their call stack): for each, its level, where in the code it is, its message, how auto sync was reading the game then, how often it happened and when it last did. Before a message is sent, file paths, links (only a web address's host stays), numbers of 7 or more digits, long runs of letters with digits and every non-English character are taken out of it; of an error from Teyvat.me Capture and of a crash inside a third-party library only the location is sent, not the message.
- When auto sync records a change, it also keeps the game messages that caused it, to help track down problems; they are deleted after 30 days.
- Launching the game from Travel Log makes Windows ask, because the game itself requires administrator rights. While Travel Log runs as administrator (see the next item), it does not ask: Travel Log checks the path and the publisher's digital signature, then starts the game itself. Only the game's executable is checked, not the other files in its folder: if a program changes those, such as a DLL, what it put there runs as administrator. The signature check goes by the certificates this account trusts, so it only keeps a wrong file from starting by mistake; it does not stop malware already on the PC.
- Auto sync requires administrator rights (reading through Npcap usually does not). Travel Log does not elevate sync alone; it runs as administrator as a whole: when sync starts and Travel Log is not running as administrator, it restarts as administrator, which Windows asks about. Turn on "Always run as administrator" under **Settings › Administrator rights**, and after one yes Travel Log copies itself into Program Files and adds scheduled tasks that start it with the highest privileges; after that, neither starting Travel Log nor launching the game from it asks, not even after Travel Log updates itself. Running as administrator, Travel Log's whole interface has administrator rights, and other programs running under the current account may use Travel Log to gain them too. Turning it off deletes the tasks and the copy. Auto sync only reads the game's network traffic; it never sends anything to the game and never modifies game files.
- Locking and unlocking artifacts in the game (**Select** on the Artifacts page), acting on a single one (lock, star and find in its right-click menu), equipping suggested artifacts (**Equip in the game** on the Optimizer page) and enhancing artifacts (**Enhance in the game** on the Optimizer's Potential tab) operate the game by simulating mouse clicks and key presses. **Genshin Impact's terms of service list third-party tools and simulated input as violations, handled with anything from a warning to an account ban. Travel Log does not change the game's files or memory, but that does not mean there is no risk. Whether to use it is your decision, and the risk is yours.** It needs Travel Log to run as administrator (see the item above). Clicks go only to the game's window while it is in front, and stop when you move the mouse, right-click or press Esc.
- Reports are local files; fonts render only when the PC opening the report has them installed.

## Download and installation

Download the portable zip (`TravelLog_<version>_x64-portable.zip`) from this repository's Releases: unzip it and run 旅行日志.exe inside (a single file, no installation needed). If Windows SmartScreen appears on first run, confirm the file came from this repository's Releases before running it. The first time the BetterGI page is opened on a PC without BetterGI, Travel Log downloads and unpacks the bundled BetterGI 0.69.0 copy (about 480 MB, verified by SHA-256), so no manual installation is needed; users who already have BetterGI keep using their own install.

## Building from source (for developers)

Requires Windows 10/11 x64, Rust stable (1.100+), Node.js 24, pnpm, 7-Zip; `cargo xtask dist` also needs NSIS (prepared by Tauri).

```bash
pnpm install --frozen-lockfile   # also installs the Git hooks
cargo xtask gen-data             # game data and the UI font the frontend imports (not in git)
cargo xtask pack                 # embed auto sync data on the next build. Rerun after game data or capture dependency updates.
cargo xtask check                # everything CI runs
pnpm --dir apps/desktop build
cargo build --release --features custom-protocol --manifest-path apps/desktop/src-tauri/Cargo.toml
```

- Release builds must pass `--features custom-protocol`; without it the exe runs in dev mode.
- `apps/desktop/src/generated/`, `tools/datagen/.cache/` and `capture-pack/` are not in git. `cargo xtask gen-data` downloads the game data from the pinned Moongazer-Metadata repository on GitHub (needs network), then runs `tools/datagen/sync-bagstat-rules.mjs` to add this fork's bag statistics rules, item IDs, chef dishes and offering data; `cargo xtask pack` downloads the AnimeGameData tables and builds the capture pack for auto sync (with `collectibles.json` and the rest). On a slow connection, `CAPTURE_NAME_LANGUAGES=CHS` restricts the capture pack's item names to Simplified Chinese.
- The capture crates `teyvat.me-capture` are fetched by Cargo from GitHub at tag `v1.18.13` (see root `Cargo.toml`).
- Data-driven page tests are skipped by default (the repository contains no real account snapshots); set `BAGSTAT_SNAPSHOTS` to a snapshot fixture to run them. `BAGSTAT_RULES` is optional and defaults to `bagStatRules` in the generated table.

## Acknowledgments

- [Moongazer](https://github.com/Capybara-sea/moongazer): the original project (MIT).
- [Teyvat.me Capture](https://github.com/tawan475/teyvat.me-capture): capture and decoding.
- Snap Hutao, Enka.Network, Project Amber, AnimeGameData, Genshin Optimizer and others (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).
- [miao-plugin](https://github.com/yoimiya-kokomi/miao-plugin): the artifact score's method and weights.
- [Sarasa Gothic](https://github.com/be5invis/Sarasa-Gothic): UI font (SIL Open Font License 1.1).
- [BetterGI](https://github.com/babalae/better-genshin-impact): the bundled copy published with each release is the unmodified official 0.69.0 build (GPL-3.0).

## License

Code is released under [MIT](LICENSE) (upstream copyright Capybara_sea). The following are not covered by MIT:

- Upstream Moongazer's logo, app icons and README promo images are not covered by MIT and were removed from this fork. The current app icon is a fan-made illustration of Paimon, a character from Genshin Impact (`assets/logo/`, `apps/desktop/src-tauri/icons/`); Paimon and the game art are copyright HoYoverse and used only for this non-commercial fan tool. `assets/screenshots/travel-log/` holds Travel Log report screenshots and showcase graphics.
- Game art (header illustrations, character stickers, category and item icons, nation sigils) and game art in the screenshots, copyright HoYoverse.
- Third-party components and fonts, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); the bundled BetterGI 0.69.0 published with each release is under GPL-3.0 and is not covered by MIT — its license and corresponding source link are in that file.

## Disclaimer

Unofficial tool, not affiliated with HoYoverse in any way; do not use for commercial purposes or in violation of the game's terms of service.
