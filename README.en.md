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
- **Exploration and offerings**: the growth block's "Exploration" row lists each area whose share moved and the offering systems that leveled up in the span (Three Realms Gateway Offering, Rainjade Oblation, Memory Core, Shadow Realm Analyzer, the meeting points and so on), each offering behind its own emblem; areas and offerings are gathered by nation into the same big capsule whose nation sigil sits enlarged just outside it on the left. In the overview's Exploration card, the Firmament's Temple of Space counts toward Mondstadt — whose tile also lists its offering Memory Core — and Snezhnaya's tile lists the Shadow Realm Analyzer; reputation still shows each nation's own city reputation.
- **Top changes and growth & activity**: the overview ranks the top five gains and spends by change amount; every growth row is laid out as tags (characters, friendship, weapons, artifacts, exploration, reputation, achievements, quests) and folds after six items behind "show remaining N"; reputation and offering readings only record real changes, and readings that drop back are ignored.
- **Artifact details**: newly maxed artifacts show slot, main and substats and total "rolls ×N"; boosted substats are capsules showing how many times they were hit.
- **Header art**: 18 illustrations from the anniversary album recropped around their focal point and bundled into the exe; every export rotates to the next one.
- **Font picker**: the report's font list is read from the fonts installed on this PC (DirectWrite on Windows). A "most used" choice picks the font that has written the most reports. Fonts are referenced by name only and never bundled.
- **Retention hint**: when a finite keep-days limit is chosen, a note beside the picker explains on hover that snapshots older than N days are deleted; nothing is shown for "keep everything".
- **Snapshot export and import**: on the Travel Log page, Export snapshots ticks any time points (the current span's ends by default) into a bundle file on the Desktop; Import snapshots first looks through the Desktop, Downloads and Documents for bundles, says so when there is none, and otherwise lists every time point (those already saved or past the keep-days limit are marked and cannot be ticked) to bring in with their original read times.
- The page always groups by the author's 7 broad tabs; dates show the weekday; "active days" and the original author's name are removed.
- **Auto update**: updates come from this repository's Releases (`latest.json`); updates are checked at startup (can be turned off in the settings), a new version downloads in the background and the "Restart to update" button on the About page swaps it in and restarts; a portable copy in a read-only folder opens the release page instead.

### Features from upstream

- **Auto sync**: reads game network traffic and saves snapshots (needs administrator rights).
- **Overview / Characters / Weapons / Artifacts / Bag**: levels, talents, artifact scores and bag statistics per account.
- **Collection**: cooking, furnishings, spincrystals, achievements and battle pass.
- **Wishes and planner**: wish history, and materials / Mora needed to raise characters and weapons.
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

- Unofficial tool; use at your own risk.
- Auto sync needs administrator rights, only reads Genshin's network traffic, never sends data to the game or modifies game files.
- Account data (snapshots, wishes) stays in the local data folder and is not uploaded.
- Radiant Spincrystal map markers, character guide links and default artifact builds are fetched online from Moongazer's public service (`api.moongazer.group`) without sending account data; app updates are still checked only against this repository's Releases.
- Reports are local files; fonts render only when the PC opening the report has them installed.

## Download and installation

Download the portable zip (`TravelLog_<version>_x64-portable.zip`) from this repository's Releases: unzip it and run 旅行日志.exe inside (a single file, no installation needed). If Windows SmartScreen appears on first run, confirm the file came from this repository's Releases before running it.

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
- `apps/desktop/src/generated/`, `tools/datagen/.cache/` and `capture-pack/` are not in git. `cargo xtask gen-data` builds the first from pinned public game-data repositories on GitHub (needs network); `cargo xtask pack` builds the capture pack for auto sync.
- The capture crates `teyvat.me-capture` are fetched by Cargo from GitHub at tag `v1.18.13` (see root `Cargo.toml`).
- Data-driven page tests are skipped by default (the repository contains no real account snapshots); set `BAGSTAT_SNAPSHOTS` to a snapshot fixture to run them. `BAGSTAT_RULES` is optional and defaults to `bagStatRules` in the generated table.

## Acknowledgments

- [Moongazer](https://github.com/Capybara-sea/moongazer): the original project (MIT).
- [Teyvat.me Capture](https://github.com/tawan475/teyvat.me-capture): capture and decoding.
- Snap Hutao, Enka.Network, Project Amber, AnimeGameData, Genshin Optimizer and others (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).
- [miao-plugin](https://github.com/yoimiya-kokomi/miao-plugin): the artifact score's method and weights.
- [Sarasa Gothic](https://github.com/be5invis/Sarasa-Gothic): UI font (SIL Open Font License 1.1).

## License

Code is released under [MIT](LICENSE) (upstream copyright Capybara_sea). The following are not covered by MIT:

- Upstream Moongazer's logo, app icons and README promo images are not covered by MIT and were removed from this fork. The current app icon is a fan-made illustration of Paimon, a character from Genshin Impact (`assets/logo/`, `apps/desktop/src-tauri/icons/`); Paimon and the game art are copyright HoYoverse and used only for this non-commercial fan tool. `assets/screenshots/travel-log/` holds Travel Log report screenshots and showcase graphics.
- Game art (header illustrations, character stickers, category and item icons, nation sigils) and game art in the screenshots, copyright HoYoverse.
- Third-party components and fonts, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Disclaimer

Unofficial tool, not affiliated with HoYoverse in any way; do not use for commercial purposes or in violation of the game's terms of service.
