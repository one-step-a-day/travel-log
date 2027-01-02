# Third-party notices

Moongazer's own code is MIT licensed (see [`LICENSE`](LICENSE)). This file
covers the third-party code adapted into this repository, the font the program
bundles and the data the program is built from. The complete list of what
ships inside the program, every library included, is on the app's About page
and in `THIRD_PARTY_NOTICES.txt` on each release.

The projects below are MIT licensed. Their copyright notices follow, then the
permission notice they share.

Every build contains data generated from:

- [Snap.Metadata](https://github.com/wangdage12/Snap.Metadata):
  Copyright (c) 2022 DGP Studio

Every build also contains code from these, some of it
adapted (each such file says where from), the rest linked through Teyvat.me
Capture's crates:

- [Teyvat.me Capture](https://github.com/tawan475/teyvat.me-capture):
  Copyright (c) 2026 tawan475
- [irminsul](https://github.com/konkers/irminsul) and
  [anime-game-data](https://github.com/konkers/anime-game-data):
  Copyright (c) 2025 Erik Gilling
- [reliquary](https://github.com/IceDynamix/reliquary), which
  auto-artifactarium builds on: Copyright (c) 2024 IceDynamix
- [mhy-kcp](https://github.com/hashblen/mhy-kcp): Copyright (c) 2017 Zhang
  Cheng
- [pktmon](https://github.com/emmachase/pktmon): Copyright (c) 2025 emmachase
- [miao-plugin](https://github.com/yoimiya-kokomi/miao-plugin): Copyright (c) 2023
  Yoimiya; the artifact score and the damage calculation are adapted from its
  code, its stat weights and base stats are generated into the program's data, and
  its rules for each character, weapon and artifact set (the `calc.js` files) are
  built into the program

## Bundled BetterGI

Every Windows release also publishes a separate BetterGI 0.69.0 bundle
(`BetterGI_bundle_0.69.0.zip`), made from the unmodified official Windows
release of [BetterGI](https://github.com/babalae/better-genshin-impact). Travel
Log downloads, checks and unpacks it on first use when no local BetterGI is
installed; existing local installations are used first. BetterGI is licensed
under the GNU General Public License, version 3.0 (GPL-3.0), not MIT. Its
license text travels inside the bundle (`BetterGI/LICENSE`), is kept in
`xtask/licenses/GPL-3.0.txt`, and is shown on the app's About page. The
corresponding source code is at
[the BetterGI repository](https://github.com/babalae/better-genshin-impact/tree/0.69.0)
(tag `0.69.0`).

## Font

The UI font, [Sarasa Gothic](https://github.com/be5invis/Sarasa-Gothic) 1.0.43
(Sarasa UI SC, regular and semibold), is built into every build unmodified.
The font files are not in this repository: `cargo xtask gen-data` downloads
them from Sarasa Gothic's release and checks them against pinned hashes. It is
licensed under the SIL Open Font License 1.1, not MIT: its copyright notices
and the license text are in `xtask/licenses/Sarasa-Gothic.txt`.

## Report header animation

The exported statistics report's animated header plays short video loops of
the anniversary album's chapter scenes. Those loops were recorded with the
[Spine Runtimes](https://esotericsoftware.com/spine-runtimes) by Esoteric
Software LLC while the scene's Spine animations were playing; the Spine
runtimes themselves are not bundled. The Spine Runtimes License Agreement
and its copyright notice are in
[`xtask/licenses/Spine-Runtimes.txt`](xtask/licenses/Spine-Runtimes.txt), and
the notice travels with every exported report.

## Data

The game data compiled into every build comes from
[Moongazer-Metadata](https://github.com/Moongazer-Project/Moongazer-Metadata),
which has notices of its own. No licence here covers the following, and none of
it is in this repository:

- that game data, and `game_data.gz`, are generated from the tables of
  [DimbreathBot/AnimeGameData](https://github.com/DimbreathBot/AnimeGameData),
  which has no licence and asks for credit;
- the default artifact builds in it draw on public guides, among them the build
  presets of [GGArtifact](https://github.com/Anyrainel/GenshinTools), which has
  no licence;
- every build ships the game client's keys (`gi.json`,
  and two RSA keys in `teyvatme-protocol`), which Teyvat.me Capture took from
  irminsul and auto-artifactarium and does not license;
- the icon gallery's index and small WebP thumbnails are generated from an
  icon library of the game's own image assets and community icon collections;
  they are previews for reference, and the original files are only read from an
  icon library folder the user keeps on the same computer.

## The MIT License

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
