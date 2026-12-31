// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! What the game tells of the world around the character: the chests, the oculi and the regional
//! collectibles, such as the Crimson Agates, that come and how, those opened or picked up, where the
//! character went, and how high things lie. No map is needed for it. A map's points are matched to
//! the records later, those passed without their thing too: the game sends every closed chest and
//! every oculus around the character, so that one that did not come had been opened or picked up.
//! In every case recorded it came before the character was within 75 m of it, both along the ground
//! and in height; underground some came later, the nearest at 58 m. No regional collectible is in
//! the recordings: the game data has them as the kind of thing the oculi are.
//!
//! Some regions have crude chests besides, such as the stone piles of Sumeru's desert. The game
//! tells of them and of their opening as of any chest.
//!
//! What that takes is kept: the cubes the character was in, once all around had the time to come,
//! and with them when the login began. A thing that came in that login is recorded with a later
//! time, however late it came. A map's points have no height; other things the game sent right
//! beside a point stand in for it, or a chest in the valley would count as passed from the peak
//! above it.
//!
//! Some chests are not there until their puzzle is solved, so that nothing can be told from their
//! absence. They give themselves away by coming while the character is already beside them.
//!
//! A chest's opening names the chest. What is picked up shows in the items the game says were
//! gathered, where the character stands. Shadow Wingdrops are shot and Plumes of Purifying Light
//! fetched by Sorush, both from afar: most are not told as picked up. Nor does it tell that one did
//! not come: some of both only do once a Shadow Realm was opened or a tree was freed.
//!
//! Nothing is kept of another player's world, nor where the character may be in one unseen: once
//! the capture lost messages, nothing is until a scene of the player's own world is entered, and
//! once not all messages can be read, nothing is for the rest of the connection.

use std::collections::{HashMap, HashSet, VecDeque};
use std::mem;

use storage::{Collectible, Cube, WorldNews};
use teyvatme_protocol::{ChestOpening, CommandMatch, GadgetSighting};

use super::place::Place;

/// How far from the character what is picked up may have been, in meters.
const SAME_PLACE: f32 = 10.0;
/// Why the game gave items (its `ActionReason`): they were gathered. Read off the recordings of 7.2
/// and 7.3: it is given for each of the 15 oculi and 68 plants and the like picked up there, and for
/// nothing else. Chests give some of the same items, for a reason of their own.
const GATHERED: u32 = 11;
/// How long after something was picked up another item it may give is still of the same one.
const TURNED_MS: u64 = 5_000;
/// What is picked up from afar, by the item it gives: Plumes of Purifying Light and Shadow Wingdrops.
const FROM_AFAR: [u32; 2] = [107_022, 107_036];
/// How long the things around take to come. Something else must have come from the server after
/// that too: its messages come in order, so none before was missed.
const WAIT_MS: u64 = 10_000;
/// How long after a scene's first thing came the things that were there may still come: up to 9.4 s
/// in the recordings. Not counted from entering it, or a long loading would use it up.
const SETTLE_MS: u64 = 15_000;
/// A chest that comes this close to the character, in meters, though it has been there this long,
/// was not there before, but for right after a scene was entered ([`SETTLE_MS`]). Of the others one
/// was that close in the recordings: at 58 m, a second after the character had come within 60 m.
const BESIDE_IT: f32 = 60.0;
const BESIDE_IT_MS: u64 = 5_000;
/// The state of a chest already opened.
const OPENED: u32 = 102;

/// What the game data tells a gadget or an item by.
#[derive(Debug, Default)]
pub struct Ids {
    /// The gadgets that are chests, crude ones too.
    pub chests: HashSet<u32>,
    /// The items picking up an oculus or a regional collectible gives, by its gadget. The game
    /// names one of them, or each in turn: a Mnemonic Cluster turns into Memory Factors.
    pub items: HashMap<u32, Vec<u32>>,
}

/// How a thing came this login.
#[derive(Clone, Copy, Default, PartialEq, Eq)]
struct Came {
    /// The highest state it came in.
    state: u32,
    /// Whether it ever came though the character was beside it already.
    appeared: bool,
}

/// What the login being read tells. The next one starts over.
#[derive(Default)]
pub struct Explorer {
    /// The scene entered last. None in another player's world, nor where it is not known whose it
    /// is: messages were lost since, the scene's did not name the world's owner, or the login's UID
    /// was not known yet.
    scene: Option<u32>,
    /// When the first thing came since.
    came_ms: Option<u64>,
    login: Login,
}

/// What was recorded of the login being read.
#[derive(Default)]
struct Login {
    /// When its first message came; 0 before that.
    began_ms: u64,
    received_ms: u64,
    place: Option<Place>,
    /// Where the character was and when, oldest first, back to [`BESIDE_IT_MS`] before the last.
    trail: VecDeque<(u64, [f32; 3])>,
    /// How each chest, oculus and regional collectible came, by its group and config.
    came: HashMap<(u32, u32), Came>,
    /// Those that came since the scene was entered, by group and config, without those opened or
    /// picked up.
    here: HashMap<(u32, u32), Collectible>,
    /// The item that told of the last one picked up, and when.
    picked: Option<(u32, u64)>,
    /// What came or was picked up and is not told yet.
    news: Vec<Collectible>,
    /// Cubes the character was in and not told yet, and when first.
    cubes: HashMap<Cube, u64>,
    cubes_told: HashSet<Cube>,
    /// Cubes something was seen in, and those of them not told yet.
    ground: HashSet<Cube>,
    ground_news: Vec<Cube>,
}

impl Explorer {
    /// The latest moment by `now_ms` the server is known to have spoken at. What waits for time
    /// to pass waits by it: a clock that runs on while the server says nothing, as after a
    /// connection's last message, tells nothing of what the server would have said.
    pub fn heard_by(&self, now_ms: u64) -> u64 {
        self.login.received_ms.min(now_ms)
    }

    /// A login's first message came at `at_ms`.
    pub fn new_login(&mut self, at_ms: u64) {
        *self = Self::default();
        self.login.began_ms = at_ms;
    }

    /// Messages from the server came at `at_ms`, whatever they say.
    pub fn received(&mut self, at_ms: u64) {
        if self.login.began_ms == 0 {
            self.login.began_ms = at_ms;
        }
        self.login.received_ms = at_ms;
    }

    /// A scene was entered, or none is known: see [`Explorer::scene`].
    pub fn entered(&mut self, scene: Option<u32>) {
        self.scene = scene;
        self.came_ms = None;
        self.login.leave();
        self.login.place = None;
        // What is around comes again.
        self.login.here.clear();
    }

    /// Takes what a message says of the surroundings.
    pub fn note(&mut self, found: &CommandMatch, at_ms: u64, ids: &Ids) {
        let Some(scene) = self.scene else {
            return;
        };
        match found {
            CommandMatch::Gadgets(appear) => {
                let settled = at_ms >= *self.came_ms.get_or_insert(at_ms) + SETTLE_MS;
                for gadget in &appear.gadgets {
                    self.login.sighted(gadget, scene, settled, at_ms, ids);
                }
            }
            CommandMatch::ChestOpening(opening) => {
                self.login.opened(opening, scene, at_ms, ids);
            }
            CommandMatch::ItemHint(hint) if hint.reason == GATHERED => {
                for (item, _) in &hint.items {
                    self.login.picked_up(*item, at_ms, ids);
                }
            }
            _ => {}
        }
    }

    /// The character moved.
    pub fn moved(&mut self, place: Place, at_ms: u64) {
        if self.scene.is_none() {
            return;
        }
        let login = &mut self.login;
        login.place = Some(place);
        login.trail.push_back((at_ms, place.position));
        login.trim_trail(at_ms);
        let cube = Cube::of(place.scene, place.position);
        if !login.cubes_told.contains(&cube) {
            login.cubes.entry(cube).or_insert(at_ms);
        }
    }

    /// Not all messages can be read: one of another scene entered may be among the others, and so
    /// may things that were around, so that no cube is told.
    pub fn unreadable(&mut self) {
        self.entered(None);
        self.login.cubes.clear();
    }

    /// What was learned by `now_ms`.
    pub fn take(&mut self, now_ms: u64) -> WorldNews {
        let due = self.heard_by(now_ms);
        let login = &mut self.login;
        let walked = login.cubes.extract_if(|_, since| due >= *since + WAIT_MS);
        let cubes: Vec<Cube> = walked.map(|(cube, _)| cube).collect();
        login.cubes_told.extend(&cubes);
        let login_at = login.began_ms as i64;
        WorldNews {
            collectibles: mem::take(&mut login.news),
            walked: cubes.into_iter().map(|cube| (cube, login_at)).collect(),
            ground: mem::take(&mut login.ground_news),
        }
    }
}

impl Login {
    /// Nothing more comes of where the character was: the cubes whose things may not have come yet
    /// are let go.
    fn leave(&mut self) {
        self.trail.clear();
        let heard = self.received_ms;
        self.cubes.retain(|_, since| heard >= *since + WAIT_MS);
    }

    /// A gadget came in the scene entered last, `settled` once what was there has come.
    fn sighted(
        &mut self,
        gadget: &GadgetSighting,
        scene: u32,
        settled: bool,
        at_ms: u64,
        ids: &Ids,
    ) {
        let key = (gadget.group, gadget.config);
        let closed = ids.chests.contains(&gadget.gadget) && gadget.state != OPENED;
        let collectible = closed || ids.items.contains_key(&gadget.gadget);
        let mut came = Came::default();
        if collectible {
            self.trim_trail(at_ms);
            // One that is here already and comes once more was there.
            let appeared =
                settled && !self.here.contains_key(&key) && self.was_beside(gadget.position, at_ms);
            let known = self.came.entry(key).or_default();
            known.state = known.state.max(gadget.state);
            known.appeared |= appeared;
            came = *known;
        }
        let cube = Cube::of(scene, gadget.position);
        if self.ground.insert(cube) {
            self.ground_news.push(cube);
        }
        if !collectible {
            return;
        }
        let [north, height, west] = gadget.position.map(f64::from);
        let found = Collectible {
            group: gadget.group,
            config: gadget.config,
            scene,
            gadget: gadget.gadget,
            north,
            west,
            height,
            state: came.state,
            appeared: came.appeared,
            seen_at: at_ms as i64,
            taken_at: None,
        };
        let known = self.here.insert(key, found.clone());
        if known.is_none_or(|known| (known.state, known.appeared) != (came.state, came.appeared)) {
            self.news.push(found);
        }
    }

    /// A chest was opened, if a message like that names the scene the character is in and one that
    /// is here: others have its outline, and which of its numbers is the scene differs by version.
    fn opened(&mut self, opening: &ChestOpening, scene: u32, at_ms: u64, ids: &Ids) {
        let [(_, one), (_, other)] = opening.others;
        for config in [(one, other), (other, one)]
            .into_iter()
            .filter_map(|(named, config)| (named == scene).then_some(config))
        {
            let key = (opening.group, config);
            let chest = self.here.get(&key);
            if chest.is_some_and(|chest| ids.chests.contains(&chest.gadget)) {
                self.taken(key, at_ms);
            }
        }
    }

    /// One that is here was opened or picked up.
    fn taken(&mut self, key: (u32, u32), at_ms: u64) {
        self.news
            .extend(self.here.remove(&key).map(|thing| Collectible {
                taken_at: Some(at_ms as i64),
                ..thing
            }));
    }

    /// The game gave `item` for something gathered: of what gives it, the one that came nearest
    /// where the character stands was picked up, if it is at that place. What is picked up from afar
    /// is not told where others of it came too: it may have been any of them.
    fn picked_up(&mut self, item: u32, at_ms: u64, ids: &Ids) {
        let Some(place) = self.place else {
            return;
        };
        let [north, height, west] = place.position.map(f64::from);
        // Another item of the one picked up just now, if it gives both.
        let before = self
            .picked
            .filter(|(other, picked_ms)| *other != item && at_ms < picked_ms + TURNED_MS)
            .map(|(other, _)| other);
        let giving = self.here.iter().filter(|(_, thing)| {
            let items = ids.items.get(&thing.gadget);
            items.is_some_and(|items| {
                items.contains(&item) && before.is_none_or(|before| !items.contains(&before))
            })
        });
        if FROM_AFAR.contains(&item) && giving.clone().count() > 1 {
            return;
        }
        let nearest = giving
            .map(|(key, thing)| {
                let away = (thing.north - north)
                    .hypot(thing.height - height)
                    .hypot(thing.west - west);
                (away, *key)
            })
            .filter(|(meters, _)| *meters <= SAME_PLACE.into())
            .min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, key)) = nearest {
            self.picked = Some((item, at_ms));
            self.taken(key, at_ms);
        }
    }

    /// Drops what the trail does not need to reach back [`BESIDE_IT_MS`] from `at_ms`.
    fn trim_trail(&mut self, at_ms: u64) {
        while let Some((next, _)) = self.trail.get(1)
            && next + BESIDE_IT_MS <= at_ms
        {
            self.trail.pop_front();
        }
    }

    /// Whether the character has been beside a place for a while. The trail is trimmed.
    fn was_beside(&self, position: [f32; 3], at_ms: u64) -> bool {
        self.trail
            .front()
            .is_some_and(|(since, _)| since + BESIDE_IT_MS <= at_ms)
            && self.trail.iter().all(|(_, [north, height, west])| {
                (north - position[0])
                    .hypot(height - position[1])
                    .hypot(west - position[2])
                    <= BESIDE_IT
            })
    }
}

#[cfg(test)]
pub(super) mod tests;
