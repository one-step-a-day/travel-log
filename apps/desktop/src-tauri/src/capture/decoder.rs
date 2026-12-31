// SPDX-License-Identifier: MIT
// Copyright (c) 2026 tawan475
// Portions copyright (c) 2025 Erik Gilling and irminsul contributors
// See THIRD_PARTY_NOTICES.md.
// Changes copyright (c) 2026 Capybara_sea
// Modified from apps/desktop/src/replay.rs and apps/desktop/src/monitor.rs of
// https://github.com/tawan475/teyvat.me-capture at v1.17.28.

//! The decoder: Ethernet frames in, the account as a Leyline export out.

use std::collections::{BTreeMap, HashMap};

use account::abyss::Chambers;
use anyhow::Result;
use serde::Deserialize;
use storage::{LiveWish, WorldNews};
use teyvatme_core::decode::{
    self, DataReplacement, DataVerdict, KeyReport, SnifferEvent, SnifferStats,
};
use teyvatme_core::delta::Keyed;
use teyvatme_core::good::Good;
#[cfg(any(windows, test))]
use teyvatme_core::player_data::ExportReport;
use teyvatme_core::player_data::{ExportSettings, LoginParts, LoneList, PlayerData};
use teyvatme_core::wish::hub::{WishEvent, take_wish_events};
use teyvatme_protocol::r#gen::protos::{AvatarInfo, Item};
use teyvatme_protocol::{
    CommandMatch, ConnectionPacket, GachaWish, GamePacket, GameSniffer, KeyState, PacketDirection,
};
use tokio::sync::mpsc;

use super::anecdotes::Book;
use super::battle_pass;
use super::causes::{self, Cause, Causes};
use super::collections::Collections;
use super::explore::{Explorer, Ids};
use super::formulas::Formulas;
use super::furnishings::Furnishings;
use super::pack::Pack;
use super::place::{self, InScene, Place};
use super::reputation::Reputation;
use super::stall::{self, Held, Stall};
use super::takeoff::{self, TakeOffs};
use super::{abyss, commissions, events, expeditions, theater};

/// What the export names as its source, in place of upstream's own name.
const SOURCE: &str = "Moongazer";

/// The game's UDP ports, which tell a frame's direction.
const GAME_PORTS: [u16; 2] = [22101, 22102];

/// The first and last words of the 20-byte datagram a client opens a
/// connection with, and of the server's answer to it.
const HANDSHAKE: [u32; 2] = [0xFF, 0xFFFF_FFFF];
const HANDSHAKE_ANSWER: [u32; 2] = [0x145, 0x1451_4545];
/// How long after a client's handshake the server's answer can come and
/// still be the answer to it.
const HANDSHAKE_ANSWER_WITHIN_MS: u64 = 10_000;

/// The twins' character ids, Aether's and Lumine's.
const TWINS: [u32; 2] = [10000005, 10000007];
/// A character the account owns, not one lent for a trial (upstream's `AVATAR_TYPE_FORMAL`).
const OWNED: u32 = 1;
/// Where the export carries the Traveler's twin, by character id: `Export`'s name for it.
#[cfg(test)]
pub(super) const TRAVELER_KEY: &str = "mg_traveler";
/// Where the export carries the bag's furnishings: `Export`'s name for them.
#[cfg(test)]
pub(super) const FURNISHINGS_KEY: &str = "mg_furnishings";
/// Where the export carries the Abyss period's stars by chamber: `Export`'s name for them.
#[cfg(test)]
pub(super) const ABYSS_KEY: &str = "mg_abyss";
/// Where the export carries the Imaginarium Theater's past seasons: `Export`'s name for them.
#[cfg(test)]
pub(super) const THEATER_KEY: &str = "mg_theater";

/// Upstream's export with Moongazer's own fields beside its own. Serialized as it is, so
/// upstream's numbers keep their form (a round trip through a JSON value would widen its f32s).
#[derive(serde::Serialize)]
struct Export<'a> {
    #[serde(flatten)]
    good: &'a Good,
    /// Which twin the Traveler is, by character id. Upstream knows it but names the Traveler
    /// only by element ("TravelerAnemo") or as "Traveler", so the pages could not show the
    /// Traveler's portrait.
    #[serde(rename = "mg_traveler", skip_serializing_if = "Option::is_none")]
    traveler: Option<u32>,
    /// The bag's furnishings, count by furnishing id.
    #[serde(rename = "mg_furnishings", skip_serializing_if = "Option::is_none")]
    furnishings: Option<BTreeMap<u32, u32>>,
    /// The current Battle Pass schedule and level, when a Battle Pass message
    /// was captured this login.
    #[serde(rename = "mg_battle_pass", skip_serializing_if = "Option::is_none")]
    battle_pass: Option<&'a battle_pass::BattlePass>,
    /// The running Spiral Abyss period's stars by chamber, where upstream has their sum.
    #[serde(rename = "mg_abyss", skip_serializing_if = "Option::is_none")]
    abyss: Option<&'a Chambers>,
    /// The Imaginarium Theater's past seasons with their casts, where upstream has the running
    /// season's result.
    #[serde(rename = "mg_theater", skip_serializing_if = "Option::is_none")]
    theater: Option<&'a theater::Past>,
}

pub struct Decoder {
    sniffer: GameSniffer,
    /// What a sniffer is made with, for the one that goes on past a gap.
    keys: HashMap<u16, Vec<u8>>,
    game_started_ms: Option<u64>,
    stall: Stall,
    generation: u64,
    stats: SnifferStats,
    // teyvatme-core hands its events over on a tokio channel; both ends are
    // used from the one thread, so no runtime is involved.
    events_tx: mpsc::UnboundedSender<SnifferEvent>,
    events_rx: mpsc::UnboundedReceiver<SnifferEvent>,
    replacement: DataReplacement,
    player_data: PlayerData,
    /// The login's Travel Accounts book, kept up to date while playing.
    book: Option<Book>,
    commission_cities: HashMap<u32, u32>,
    progress: commissions::Progress,
    /// The login's Traveler, by character id, once its characters are in.
    traveler: Option<u32>,
    /// The login's events, which a one-event update is merged into.
    events: events::Events,
    /// The stars of the Abyss period the login is in, by chamber.
    abyss: Option<Chambers>,
    /// What the Imaginarium Theater's past seasons are read against.
    theater: theater::Tables,
    /// The past seasons, once the game sent them to this login.
    performances: Option<theater::Past>,
    /// The login's recipes and Pot music, kept up to date while playing.
    collections: Collections,
    /// The login's crafting formulas, likewise.
    formulas: Formulas,
    furnishings: Furnishings,
    battle_pass: battle_pass::BattlePassWatch,
    /// Tells the cities' reputation from what upstream mistakes for it.
    reputation: Reputation,
    /// How the game says a slot was left empty.
    takeoffs: TakeOffs,
    locks: Locks,
    /// The artifacts read as taken off, for the replay test.
    #[cfg(test)]
    pub taken_off: usize,
    causes: Causes,
    scene: InScene,
    explorer: Explorer,
    /// What the explorer tells chests, oculi and regional collectibles by.
    ids: Ids,
    /// When a client's handshake last went by (unix milliseconds).
    handshake_ms: Option<u64>,
}

/// What one frame did.
#[derive(Debug, Default)]
pub struct Fed {
    /// Account data was applied.
    pub data: bool,
    /// Commands were applied to the account: `data`, or only sections it
    /// does not count (exploration, events, the wardrobe).
    pub applied: bool,
    /// A new login's data replaced the account held so far.
    pub new_login: bool,
    /// A new connection began: the sniffer started over, or a handshake went
    /// by (unauthenticated, so only a hint that a login is under way).
    pub connection: bool,
    /// The sniffer started over: the connection the account was read from
    /// ended. Its data stays held until a new login's replaces it.
    pub reset: bool,
    /// What the login whose connection ended still had to tell of the world, with its UID.
    pub world: Option<(WorldNews, u32)>,
    /// The client said its version, which names the server: `CNREL…` is the
    /// Chinese client.
    pub chinese_client: Option<bool>,
    /// Commands decrypted with the session key went by: the game is being
    /// read, account data or not.
    pub session_traffic: bool,
    /// Commands from the server went by.
    pub received: bool,
    /// The login's key was given up on while the capture delivered only this
    /// PC's sends: only the compatible capture can read such a PC.
    pub one_way: bool,
    /// Wish history messages, for reading the wish history; the wish key
    /// among them is as good as a password, and is dropped unless that is on.
    pub wish: Vec<WishEvent>,
    /// Wishes made, as the game's replies to them told.
    pub live: Vec<LiveWish>,
    /// Locks, gear moves, levels and removals of the account's items, as the
    /// game just said: what the in-game actions check their clicks by.
    pub game: Vec<GameEvent>,
}

/// A change to the account's gear the game's server just confirmed.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum GameEvent {
    /// A weapon's or an artifact's lock, now. `repeat`: it was last read so
    /// already, so either something else about the item changed or a change
    /// of the lock in between was not read. `starred`: an artifact's star, now;
    /// `star_lost`: it was last read with one and has none now, as unlocking
    /// takes the star too.
    Locked {
        guid: u64,
        locked: bool,
        repeat: bool,
        starred: bool,
        star_lost: bool,
    },
    /// Gear moved onto a character: the guids in the game's notify, the
    /// item's and the character's among them.
    Equipped { guids: Vec<u64> },
    /// An artifact's level or its EXP into that level changed. `level` counts
    /// from 0 as the export does.
    Levelled { guid: u64, level: u32 },
    /// Weapons and artifacts left the bag: what levelling used up, for one.
    Removed { guids: Vec<u64> },
}

/// What the in-game actions ask about the account as it is read now, each
/// with where the answer goes.
#[cfg(windows)]
pub enum Ask {
    /// How many of these weapons and artifacts are not known to be locked:
    /// none while no gear has been read.
    Unlocked(Vec<u64>, std::sync::mpsc::Sender<Option<usize>>),
    /// How many of these were not read, or left the bag since: none while no
    /// gear has been read.
    Unread(Vec<u64>, std::sync::mpsc::Sender<Option<usize>>),
    /// An artifact as the export has it, as JSON: empty where the account or
    /// the game data does not know it.
    Artifact(u64, std::sync::mpsc::Sender<String>),
}

/// Guids are minted as `(uid << 32) + counter`.
const MIN_GUID: u64 = 1 << 32;

/// A weapon or an artifact as last read.
#[derive(Clone, Copy)]
struct Seen {
    locked: bool,
    starred: bool,
    /// An artifact's level, counted from 1 as the game does, and its EXP into it.
    level: Option<(u32, u32)>,
}

/// Each weapon and artifact as last read, by guid.
#[derive(Default)]
struct Locks(HashMap<u64, Seen>);

impl Locks {
    /// How many of `guids` are not known to be locked: those read as not
    /// locked, and those not read, which the game may hold all the same. None
    /// while no gear has been read, which says nothing of them.
    #[cfg(any(windows, test))]
    fn unlocked(&self, guids: &[u64]) -> Option<usize> {
        if self.0.is_empty() {
            return None;
        }
        let unlocked = |guid: &&u64| self.0.get(guid).is_none_or(|seen| !seen.locked);
        Some(guids.iter().filter(unlocked).count())
    }

    /// How many of `guids` are not held as read. None while no gear has been
    /// read.
    #[cfg(any(windows, test))]
    fn unread(&self, guids: &[u64]) -> Option<usize> {
        let unread = |guid: &&u64| !self.0.contains_key(guid);
        (!self.0.is_empty()).then(|| guids.iter().filter(unread).count())
    }

    /// What `found` says about the gear of the account `uid` names.
    fn read(&mut self, found: &CommandMatch, uid: impl FnOnce() -> Option<u32>) -> Vec<GameEvent> {
        let gear = |items: &[Item]| -> Vec<(u64, Seen)> {
            items
                .iter()
                .filter(|item| item.has_equip())
                .map(|item| {
                    let equip = item.equip();
                    let piece = equip.reliquary();
                    let seen = Seen {
                        locked: equip.is_locked,
                        starred: piece.starred,
                        level: equip.has_reliquary().then_some((piece.level, piece.exp)),
                    };
                    (item.guid, seen)
                })
                .collect()
        };
        match found {
            CommandMatch::Items(items) => {
                self.0.extend(gear(items));
                Vec::new()
            }
            CommandMatch::ChangedItems(items) => {
                let uid = uid().map(u64::from);
                gear(items)
                    .into_iter()
                    .filter(|(guid, _)| uid == Some(guid >> 32))
                    .flat_map(|(guid, seen)| {
                        let Seen {
                            locked, starred, ..
                        } = seen;
                        let last = self.0.insert(guid, seen);
                        let lock = GameEvent::Locked {
                            guid,
                            locked,
                            repeat: last.is_some_and(|last| last.locked == locked),
                            starred,
                            star_lost: !starred && last.is_some_and(|last| last.starred),
                        };
                        // A piece not read before has no level to compare with.
                        let levelled = match (last.and_then(|last| last.level), seen.level) {
                            (Some(before), Some(now)) if before != now => {
                                Some(GameEvent::Levelled {
                                    guid,
                                    level: now.0.saturating_sub(1),
                                })
                            }
                            _ => None,
                        };
                        [Some(lock), levelled].into_iter().flatten()
                    })
                    .collect()
            }
            // Other messages have this one's shape: only guids held as gear count.
            CommandMatch::DeletedItems(guids) => {
                let guids: Vec<u64> = guids
                    .iter()
                    .copied()
                    .filter(|guid| self.0.remove(guid).is_some())
                    .collect();
                if guids.is_empty() {
                    Vec::new()
                } else {
                    vec![GameEvent::Removed { guids }]
                }
            }
            CommandMatch::Flat(flat) => vec![GameEvent::Equipped {
                guids: flat
                    .varints
                    .iter()
                    .map(|(_, value)| *value)
                    .filter(|value| *value >= MIN_GUID)
                    .collect(),
            }],
            _ => Vec::new(),
        }
    }
}

/// An export, with what the export left out and its keyed form (for telling
/// what changed between two).
pub struct Exported {
    pub json: String,
    /// Reasons and counts (`unknown_weapon: 2`) when entities the game data
    /// does not know were left out: the capture pack is older than the game.
    pub left_out: Option<String>,
    /// Only a save's, which compares it with the one before.
    pub keyed: Option<Keyed>,
    pub account: Account,
    /// The messages applied since the last export handed out with its own.
    pub causes: Vec<Cause>,
}

/// Who the export is of, for the connection panel.
#[derive(Clone, Debug, Default, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    pub nickname: Option<String>,
    pub uid: Option<u32>,
    pub adventure_rank: Option<u32>,
}

impl Decoder {
    pub fn new(pack: Pack) -> Self {
        let sniffer = GameSniffer::new().set_initial_keys(pack.keys.clone());
        let collections = Collections::new(
            pack.game_data.recipes().cloned().unwrap_or_default(),
            pack.game_data.spincrystals().cloned().unwrap_or_default(),
        );
        let reputation = Reputation::new(
            pack.game_data
                .exploration()
                .map(|known| known.reputation_cities.clone())
                .unwrap_or_default(),
        );
        let theater = theater::Tables::new(&pack.game_data);
        let chests = pack.game_data.chests();
        let ids = Ids {
            chests: chests
                .into_iter()
                .flat_map(|chests| chests.keys().copied())
                .chain(pack.collectibles.chests)
                .collect(),
            items: pack.collectibles.items,
        };
        let (events_tx, events_rx) = mpsc::unbounded_channel();
        Self {
            generation: sniffer.session_generation(),
            sniffer,
            keys: pack.keys,
            game_started_ms: None,
            stall: Stall::default(),
            stats: SnifferStats::default(),
            events_tx,
            events_rx,
            replacement: DataReplacement::default(),
            player_data: PlayerData::new(pack.game_data).with_game_data_sha(Some(&pack.data_id)),
            book: None,
            commission_cities: pack.commission_cities,
            progress: commissions::Progress::new(pack.commission_rewards),
            traveler: None,
            events: events::Events::default(),
            abyss: None,
            theater,
            performances: None,
            collections,
            formulas: Formulas::new(pack.formula_items),
            furnishings: Furnishings::default(),
            battle_pass: battle_pass::BattlePassWatch::default(),
            reputation,
            takeoffs: TakeOffs::default(),
            locks: Locks::default(),
            #[cfg(test)]
            taken_off: 0,
            causes: Causes::default(),
            scene: InScene::default(),
            explorer: Explorer::default(),
            ids,
            handshake_ms: None,
        }
    }

    /// When the game process started (unix milliseconds). The search for
    /// the key of a login whose first login this capture missed starts there.
    pub fn set_game_started(&mut self, started_ms: Option<u64>) {
        self.game_started_ms = started_ms;
        self.sniffer.set_game_started_ms(started_ms);
    }

    /// Takes one Ethernet frame, seen at `at_ms` (unix milliseconds).
    /// Recovering the session key happens in here and can take seconds.
    pub fn feed(&mut self, frame: Vec<u8>, at_ms: u64) -> Fed {
        let direction = decode::frame_direction(&frame, GAME_PORTS);
        self.stats.note_frame(0, direction);
        if let Some(handshake) = self.missed_handshake(&frame, direction, at_ms) {
            self.decode(handshake);
        }
        let push = match direction {
            Some(PacketDirection::Received) => newest_push(&frame),
            _ => None,
        };
        self.decode(frame);
        let mut fed = Fed::default();
        while let Ok(event) = self.events_rx.try_recv() {
            self.handle(event, at_ms, &mut fed);
        }
        if let Some((conv, sn)) = push {
            self.watch(conv, sn, fed.received, at_ms);
        }
        fed.one_way = self.stats.one_way_login(self.sniffer.key_recovery_failed());
        fed
    }

    /// Notes a datagram with data from the server, and goes on past a gap
    /// the login is stuck behind.
    fn watch(&mut self, conv: u32, sn: u32, delivered: bool, at_ms: u64) {
        if self.sniffer.key_state() != KeyState::Session
            || self.sniffer.bound_conversation(PacketDirection::Received) != Some(conv)
        {
            return;
        }
        if let Some(waited) = self.stall.note(conv, sn, delivered, at_ms) {
            let login = self.player_data.login_parts();
            // Not while a login's data is still to come: skipping part of it
            // would save a half-read account. Nor between a handshake and the
            // new connection it opens, which the hand-over does not carry.
            if login.items
                && login.characters
                && !self.replacement.is_pending()
                && !self.sniffer.reset_armed()
            {
                self.skip_gap(waited, at_ms);
            }
        }
        if delivered
            && self.stall.check_due(at_ms)
            && let Some(handover) = self.sniffer.handover()
            && Held::of(&handover).is_some_and(|held| held.broken)
        {
            tracing::warn!("compressed messages no longer decode after a gap");
            self.stall.set_broken();
        }
    }

    /// Hands the connection to a new sniffer. Only one that took a connection
    /// over skips a gap, once a few more datagrams bring nothing; until then
    /// it holds all this one does, so nothing is lost should the gap fill.
    fn skip_gap(&mut self, waited_ms: u64, at_ms: u64) {
        let Some(handover) = self.sniffer.handover() else {
            return;
        };
        let missing = Held::of(&handover).map(|held| held.missing());
        let mut next = GameSniffer::new().set_initial_keys(self.keys.clone());
        next.set_game_started_ms(self.game_started_ms);
        if next.resume(handover) {
            tracing::warn!(
                missing,
                waited_ms,
                "the capture missed part of the server's data; going on past it"
            );
            self.generation = next.session_generation();
            self.sniffer = next;
            // Another scene may have been entered with what was missed.
            self.explorer.entered(None);
        }
        self.stall.skipped(at_ms);
    }

    /// The login's later messages cannot be read, or not all of them.
    pub fn unreadable(&self) -> bool {
        self.stall.unreadable()
    }

    fn decode(&mut self, frame: Vec<u8>) {
        decode::decode_one_packet(
            &mut self.sniffer,
            &mut self.generation,
            frame,
            &self.events_tx,
            &mut self.stats,
        );
    }

    /// The client's handshake, when `frame` is the server's answer to one the
    /// capture did not deliver. Upstream starts over for a new connection only
    /// once it sees the client's handshake: a capture of the server's side
    /// alone (one PC's raw sockets, its game behind a tunnel adapter,
    /// 2026-12-01) read the first login and none after it.
    fn missed_handshake(
        &mut self,
        frame: &[u8],
        direction: Option<PacketDirection>,
        at_ms: u64,
    ) -> Option<Vec<u8>> {
        let words = connection_words(frame)?;
        match direction? {
            PacketDirection::Sent => {
                if words == HANDSHAKE {
                    self.handshake_ms = Some(at_ms);
                }
                None
            }
            PacketDirection::Received => {
                let delivered = self
                    .handshake_ms
                    .is_some_and(|at| at_ms.saturating_sub(at) <= HANDSHAKE_ANSWER_WITHIN_MS);
                if words != HANDSHAKE_ANSWER || delivered {
                    return None;
                }
                handshake_answered_by(frame)
            }
        }
    }

    fn handle(&mut self, event: SnifferEvent, at_ms: u64, fed: &mut Fed) {
        let (commands, report) = match event {
            SnifferEvent::SessionReset => {
                // What the login still had to tell is taken, and the explorer starts over: the
                // next connection's messages are not the word of this one's server, which what is
                // not told yet still waited for. The time is the next connection's: what waits
                // for time to pass goes by when this one's server last spoke.
                fed.world = self.take_world_of_login(at_ms);
                self.explorer.new_login(at_ms);
                self.replacement.connection_reset();
                self.stall = Stall::default();
                fed.connection = true;
                fed.reset = true;
                return;
            }
            SnifferEvent::Packet(GamePacket::Commands(commands), report) => (commands, report),
            SnifferEvent::Packet(GamePacket::Connection(connection), _) => {
                // Upstream calls every other short datagram "established",
                // the keep-alive the game sends about every 11 s among them:
                // only the client's handshake hints at a login.
                if matches!(connection, ConnectionPacket::HandshakeRequested) {
                    fed.connection = true;
                }
                return;
            }
        };
        let key = report.state;
        if key == KeyState::Session && !commands.is_empty() {
            fed.session_traffic = true;
        }
        fed.received |= commands.iter().any(|command| !command.sent);
        // A new connection's server is not the one the login held waits to hear from, until its
        // data replaces that login.
        if fed.received && !self.replacement.is_pending() {
            self.explorer.received(at_ms);
        }
        if let Some(scene) = self.scene.of_move(at_ms)
            && let Some(position) = place::moved(&commands)
        {
            self.explorer.moved(Place { scene, position }, at_ms);
        }
        let mut classified = expeditions::classify(&commands);
        commissions::fill_in(&mut classified, &commands, &self.commission_cities);
        // Wish history messages are not account data. The client's version
        // also says which server this is, and which field of a wish's reply
        // is Capturing Radiance.
        decode::note_client_version(&mut self.player_data, &classified);
        for event in take_wish_events(&mut classified) {
            if let WishEvent::ClientVersion(version) = &event {
                fed.chinese_client = Some(version.starts_with("CN"));
            }
            if let WishEvent::Wish(wish) = &event {
                match live_wish(&self.player_data, wish) {
                    Some(wish) => fed.live.push(wish),
                    None => {
                        tracing::info!("a wish was not read whole; left to the wish history");
                    }
                }
            }
            fed.wish.push(event);
        }
        // Commands upstream recognised; `Flat` is what it did not.
        let read: Vec<u16> = classified
            .iter()
            .filter(|(_, found)| !matches!(found, CommandMatch::Flat(_)))
            .map(|(id, _)| *id)
            .collect();
        if !classified.is_empty() {
            let verdict = self.replacement.verdict_for_batch(key, &mut classified);
            match verdict {
                DataVerdict::Apply => {}
                // A new login: its data replaces the account held so far.
                DataVerdict::ReplaceThenApply => {
                    self.player_data.reset();
                    self.book = None;
                    self.progress.new_login();
                    self.traveler = None;
                    self.events.new_login();
                    self.abyss = None;
                    self.performances = None;
                    self.collections.new_login();
                    self.formulas.new_login();
                    self.furnishings.new_login();
                    self.battle_pass.new_login();
                    self.reputation.new_login();
                    self.causes.keep(false);
                    self.scene = InScene::default();
                    self.explorer.new_login(at_ms);
                    fed.new_login = true;
                }
                DataVerdict::Hold => return,
            }
            // After the replacement: the login's UID is the new data's.
            decode::adopt_login_uid(&mut self.player_data, &verdict, report);
            expeditions_by_character(&mut classified);
            for (id, found) in &classified {
                if let CommandMatch::SceneEntered(scene) = found {
                    self.scene.entered(*scene, at_ms);
                    let owner = commands
                        .iter()
                        .filter(|command| !command.sent)
                        .find_map(|command| place::world_owner(&command.proto_data, *scene));
                    let own = owner.is_some() && owner == self.uid();
                    self.explorer.entered(own.then_some(*scene));
                }
                self.explorer.note(found, at_ms, &self.ids);
                if let CommandMatch::Anecdotes(data) = found
                    && let Some(command) = commands.iter().find(|c| !c.sent && c.command_id == *id)
                {
                    self.book = Some(Book::new(data.clone(), &command.proto_data));
                }
                if let CommandMatch::Avatars(avatars) = found
                    && let Some(twin) = twin_of(avatars)
                {
                    self.traveler = Some(twin);
                }
                if let CommandMatch::Abyss(period) = found
                    && let Some(command) = commands.iter().find(|c| !c.sent && c.command_id == *id)
                {
                    self.abyss = abyss::read(&command.proto_data, period);
                }
            }
            self.furnishings.note(&classified);
            let learned = self.formulas.note(&classified);
            let player = &self.player_data;
            self.progress.teach(&mut classified, at_ms, || {
                player.gi_player().and_then(|player| player.ar)
            });
            self.events.merge(&mut classified);
            self.player_data.set_clock(at_ms / 1000);
            fed.applied = true;
            // One at a time, to tell which were applied: upstream's apply is
            // a plain loop over them.
            let withheld = causes::withheld(&classified);
            let mut applied = Vec::new();
            for (id, found) in classified {
                if self.reputation.is_mistaken(id, &found) {
                    continue;
                }
                let kind = found.kind();
                if let CommandMatch::Flat(flat) = &found {
                    self.takeoffs.learn(id, flat);
                    if let Some((character, slot)) = self.takeoffs.read(id, flat)
                        && takeoff::apply(&mut self.player_data, character, slot)
                    {
                        #[cfg(test)]
                        {
                            self.taken_off += 1;
                        }
                        fed.data = true;
                        applied.push((id, kind));
                        continue;
                    }
                }
                let candidate = self.collections.candidate(&found);
                let player = &self.player_data;
                let events = self
                    .locks
                    .read(&found, || player.gi_player().and_then(|player| player.uid));
                let lone = match &found {
                    CommandMatch::Records(records) if records.lists.len() == 1 => {
                        Some(records.clone())
                    }
                    _ => None,
                };
                let result = decode::apply_commands(&mut self.player_data, vec![(id, found)]);
                if result.any() {
                    // Only the account's own items change it, and a notify
                    // upstream took for gear sets `items`.
                    if result.items {
                        fed.game.extend(events);
                    }
                    fed.data = true;
                    applied.push((id, kind));
                    if let Some(candidate) = candidate {
                        self.collections.keep(candidate);
                    }
                    // Taking a list again changes nothing, and tells which
                    // one it is.
                    if let Some(list) = lone {
                        match self.player_data.apply_lone_list(&list) {
                            Some(LoneList::Blueprints | LoneList::FurnishingSets) => {
                                self.collections.keep_blueprints(id, list);
                            }
                            Some(LoneList::Crafting) => self.formulas.keep(list),
                            _ => {}
                        }
                    }
                }
            }
            if let Some((id, list)) = learned
                && decode::apply_commands(&mut self.player_data, vec![(id, list)]).any()
            {
                fed.data = true;
                applied.push((id, causes::COLLECTIONS));
            }
            self.causes.note(at_ms, &commands, &applied, &withheld);
        }
        // The book's notifies are nothing upstream reads (see anecdotes.rs).
        if key == KeyState::Session
            && let Some(book) = &mut self.book
        {
            let mut changed = false;
            for command in commands
                .iter()
                .filter(|c| !c.sent && !read.contains(&c.command_id))
            {
                if book.update(&command.proto_data) {
                    changed = true;
                    self.causes.note_own(at_ms, command, causes::BOOK);
                }
            }
            if changed {
                self.player_data.set_clock(at_ms / 1000);
                self.player_data.process_anecdotes(book.data());
                fed.applied = true;
                fed.data = true;
            }
        }
        // The Theater's past seasons, which upstream takes for lists of numbers (see theater.rs).
        if key == KeyState::Session {
            for command in commands.iter().filter(|c| !c.sent) {
                let Some(past) = theater::read(&command.proto_data, &self.theater) else {
                    continue;
                };
                tracing::info!(seasons = past.len(), "read the theater's past seasons");
                // The game sends them again each time their screen is opened.
                if self.performances.as_ref() != Some(&past) {
                    self.performances = Some(past);
                    self.causes.note_own(at_ms, command, causes::THEATER);
                    fed.applied = true;
                    fed.data = true;
                }
            }
        }
        // Nothing upstream reads either (see collections.rs).
        if key == KeyState::Session {
            for (command, list) in self.collections.update(&commands) {
                self.player_data.set_clock(at_ms / 1000);
                if decode::apply_commands(&mut self.player_data, vec![(command.command_id, list)])
                    .any()
                {
                    self.causes.note_own(at_ms, command, causes::COLLECTIONS);
                    fed.applied = true;
                    fed.data = true;
                }
            }
            if self.battle_pass.observe(&commands) {
                self.player_data.set_clock(at_ms / 1000);
                fed.applied = true;
                fed.data = true;
            }
        }
    }

    /// An artifact as the export has it now, as JSON: empty where the account
    /// or the game data does not know it. Every artifact is exported for the
    /// one, so this is for a piece being levelled, not for every change.
    #[cfg(any(windows, test))]
    pub fn artifact(&self, guid: u64) -> String {
        let id = guid.to_string();
        self.player_data
            .export_genshin_optimizer_artifacts(
                &ExportSettings::for_tracker(),
                &mut ExportReport::default(),
            )
            .iter()
            .find(|artifact| artifact.gi_guid.as_deref() == Some(id.as_str()))
            .and_then(|artifact| serde_json::to_string(artifact).ok())
            .unwrap_or_default()
    }

    #[cfg(windows)]
    pub fn answer(&self, ask: Ask) {
        // An answer no one waits for any more is dropped.
        match ask {
            Ask::Unlocked(guids, reply) => {
                let _ = reply.send(self.locks.unlocked(&guids));
            }
            Ask::Unread(guids, reply) => {
                let _ = reply.send(self.locks.unread(&guids));
            }
            Ask::Artifact(guid, reply) => {
                let _ = reply.send(self.artifact(guid));
            }
        }
    }

    /// The login's UID, once its player data is in.
    pub fn uid(&self) -> Option<u32> {
        self.player_data.gi_player().and_then(|player| player.uid)
    }

    pub fn key(&self) -> KeyReport {
        KeyReport::of(&self.sniffer)
    }

    /// Frames from the server since the sniffer last started over.
    pub fn received_since_reset(&self) -> u64 {
        self.stats.frames_since_reset().1
    }

    /// What was learned of the player's own world since it was last taken, with the UID of the login
    /// it is of, once that is known.
    pub fn take_world_of_login(&mut self, now_ms: u64) -> Option<(WorldNews, u32)> {
        let uid = self.uid()?;
        if self.stall.unreadable() {
            self.explorer.unreadable();
        }
        let world = self.explorer.take(now_ms);
        (!world.is_empty()).then_some((world, uid))
    }

    /// Which parts of a login's data are held.
    pub fn login_parts(&self) -> LoginParts {
        self.player_data.login_parts()
    }

    /// Keeps the messages applied from now on (the login settled), or stops.
    pub fn keep_causes(&mut self, on: bool) {
        self.causes.keep(on);
    }

    /// The messages applied since they were last taken.
    pub fn take_causes(&mut self) -> Vec<Cause> {
        self.causes.take()
    }

    /// The account as a Leyline export saved at `now_ms`, or `None` until a
    /// login's characters and inventory are in.
    pub fn export(&self, now_ms: u64) -> Result<Option<Exported>> {
        self.export_with(now_ms, false)
    }

    /// As `export`, with its keyed form.
    pub fn export_keyed(&self, now_ms: u64) -> Result<Option<Exported>> {
        self.export_with(now_ms, true)
    }

    fn export_with(&self, now_ms: u64, keyed: bool) -> Result<Option<Exported>> {
        if !self.player_data.holds_account() {
            return Ok(None);
        }
        // Upstream's live_export, but the keyed form only when asked: it
        // writes out and parses the whole export once more. Without
        // `gi_chests` and `gi_objects`, both left out by `chests`: tracker
        // uploads only, never saved.
        let settings = ExportSettings {
            chests: false,
            ..ExportSettings::for_tracker()
        };
        let (mut good, report) = self.player_data.export_at(&settings, now_ms);
        self.player_data.sharing().strip(&mut good);
        let keyed = keyed.then(|| self.player_data.keyed(&good));
        let left_out = (!report.is_empty()).then(|| report.summary());
        good.source = SOURCE.to_owned();
        // What a tracker upload leaves out (upstream 1.18): a saved export is
        // not an upload, and upstream's own exports leave it off too.
        good.gi_off = None;
        let account = good
            .gi_player
            .as_ref()
            .map(|player| Account {
                nickname: player.nickname.clone(),
                uid: player.uid,
                adventure_rank: player.ar,
            })
            .unwrap_or_default();
        let uid = good.gi_player.as_ref().and_then(|player| player.uid);
        let export = Export {
            good: &good,
            traveler: self.traveler,
            furnishings: uid.and_then(|uid| self.furnishings.counts(uid)),
            battle_pass: self.battle_pass.current(),
            abyss: self.abyss.as_ref(),
            theater: self.performances.as_ref(),
        };
        Ok(Some(Exported {
            json: serde_json::to_string(&export)?,
            left_out,
            keyed,
            account,
            causes: Vec::new(),
        }))
    }
}

/// Where an Ethernet frame's IPv4 header and its UDP header start, read as
/// `decode::frame_direction` reads them (one 802.1Q tag skipped).
fn udp_offsets(frame: &[u8]) -> Option<(usize, usize)> {
    let ip_at = if frame.get(12..14)? == [0x81, 0x00] {
        18
    } else {
        14
    };
    let ip = frame.get(ip_at..)?;
    if frame.get(ip_at - 2..ip_at)? != [0x08, 0x00] || ip.first()? >> 4 != 4 || *ip.get(9)? != 17 {
        return None;
    }
    Some((ip_at, ip_at + usize::from(ip[0] & 0x0f) * 4))
}

/// The conversation and the newest push in a frame (see `stall::newest_push`).
fn newest_push(frame: &[u8]) -> Option<(u32, u32)> {
    let (_, udp_at) = udp_offsets(frame)?;
    stall::newest_push(frame.get(udp_at + 8..)?)
}

/// The first and last words of a frame's UDP payload when it is a 20-byte
/// connection datagram.
fn connection_words(frame: &[u8]) -> Option<[u32; 2]> {
    let (_, udp_at) = udp_offsets(frame)?;
    let udp = frame.get(udp_at..)?;
    if u16::from_be_bytes(*udp.get(4..6)?.first_chunk()?) != 8 + 20 {
        return None;
    }
    let payload = udp.get(8..28)?;
    Some([
        u32::from_be_bytes(*payload.first_chunk()?),
        u32::from_be_bytes(*payload.last_chunk()?),
    ])
}

/// The client's handshake `answer` replies to: its IPv4 addresses and UDP
/// ports swapped, a handshake for its payload.
fn handshake_answered_by(answer: &[u8]) -> Option<Vec<u8>> {
    let (ip_at, udp_at) = udp_offsets(answer)?;
    let mut frame = answer.to_vec();
    frame.get_mut(ip_at + 12..ip_at + 20)?.rotate_left(4);
    frame.get_mut(udp_at..udp_at + 4)?.rotate_left(2);
    // No UDP checksum, which IPv4 allows.
    frame.get_mut(udp_at + 6..udp_at + 8)?.fill(0);
    let mut payload = [0; 20];
    payload[..4].copy_from_slice(&HANDSHAKE[0].to_be_bytes());
    payload[16..].copy_from_slice(&HANDSHAKE[1].to_be_bytes());
    frame
        .get_mut(udp_at + 8..udp_at + 8 + 20)?
        .copy_from_slice(&payload);
    Some(frame)
}

/// Upstream takes every expedition notify for all characters' and replaces what it holds, but
/// the one the game sends as expeditions end lists only some (seen: five out went to one each
/// time). Each now goes in by its character, as upstream does with the ones sent; after a new
/// login's reset its whole list still lands whole.
fn expeditions_by_character(classified: &mut [(u16, CommandMatch)]) {
    for (_, found) in classified.iter_mut() {
        if let CommandMatch::Expeditions(list) = found {
            *found = CommandMatch::ExpeditionsSent(std::mem::take(list));
        }
    }
}

/// A wish as upstream reads it whole, with the ids the wish history gives its
/// items; `None` when its banner, its time or an item is not known.
fn live_wish(player_data: &PlayerData, wish: &GachaWish) -> Option<LiveWish> {
    /// Upstream's fields are private: this is what it serializes.
    #[derive(Deserialize)]
    struct Read {
        /// Unix seconds.
        time: i64,
        gacha_type: u32,
        items: Vec<u32>,
        radiance: Option<bool>,
    }
    let read = serde_json::to_value(player_data.live_wish(wish)?).ok()?;
    let read: Read = serde_json::from_value(read).ok()?;
    Some(LiveWish {
        time: read.time * 1000,
        gacha_type: read.gacha_type,
        items: read.items,
        radiance: read.radiance,
    })
}

/// Which twin the account's Traveler is, by character id, if `avatars` has it.
fn twin_of(avatars: &[AvatarInfo]) -> Option<u32> {
    avatars
        .iter()
        .find(|avatar| avatar.avatar_type == OWNED && TWINS.contains(&avatar.avatar_id))
        .map(|avatar| avatar.avatar_id)
}

#[cfg(test)]
pub(super) mod tests {
    use teyvatme_game_data::AnimeGameData;
    use teyvatme_protocol::Expedition;
    use teyvatme_protocol::r#gen::protos::{Equip, Reliquary};
    use teyvatme_protocol::test_login::{LOGIN_MS, TestLogin, client_draw, initial_keys};

    use super::*;
    use crate::capture::explore::tests::{ME, T, opens, opens_a_chest, underway};
    use crate::capture::pack::Collectibles;

    fn decoder() -> Decoder {
        decoder_with(HashMap::new())
    }

    /// A decoder whose login has a cube walked to tell, all around which had the time to come, and
    /// another it had not.
    pub fn with_world_news() -> Decoder {
        let mut decoder = decoder();
        let mut sword = Item::new();
        sword.item_id = 11101;
        sword.guid = (u64::from(ME.unwrap()) << 32) + 1;
        sword.mut_equip().mut_weapon().level = 1;
        decoder.player_data.process_items(&[sword]);
        decoder.explorer = underway();
        decoder.explorer.received(T + 10_000);
        let further = Place {
            scene: 3,
            position: [0.0; 3],
        };
        decoder.explorer.moved(further, T + 9_000);
        decoder
    }

    /// The crude chests, and those of Snezhnaya upstream's table lacks, one of them without a name.
    const PACK_CHESTS: [u32; 11] = [
        70_217_020, 70_217_026, 70_217_027, 73_003_003, 70_217_046, 73_138_056, 73_176_013,
        73_154_020, 73_154_034, 73_154_069, 73_154_153,
    ];

    fn decoder_with(keys: HashMap<u16, Vec<u8>>) -> Decoder {
        Decoder::new(Pack {
            keys,
            game_data: AnimeGameData::new(),
            data_id: String::new(),
            commission_cities: HashMap::new(),
            commission_rewards: Vec::new(),
            formula_items: HashMap::new(),
            collectibles: Collectibles {
                chests: PACK_CHESTS.into(),
                ..Collectibles::default()
            },
            item_names: Vec::new(),
        })
    }

    #[test]
    fn a_chest_of_the_pack_is_seen_and_opened_as_any_chest() {
        let Decoder { explorer, ids, .. } = &mut decoder();
        for chest in PACK_CHESTS {
            *explorer = underway();
            assert!(opens(explorer, ids, chest, T + 1_000), "{chest}");
        }
        assert!(!opens(explorer, ids, 70_210_101, T + 2_000));
    }

    #[test]
    fn a_lock_read_as_it_was_already_is_told_from_one_changed() {
        const UID: u32 = 7;
        let gear = |guid: u64, locked: bool| {
            let mut equip = Equip::new();
            equip.is_locked = locked;
            let mut item = Item::new();
            item.guid = guid;
            item.set_equip(equip);
            item
        };
        let (listed, new) = ((u64::from(UID) << 32) + 1, (u64::from(UID) << 32) + 2);
        let mut locks = Locks::default();
        let login = CommandMatch::Items(vec![gear(listed, true)]);
        assert!(locks.read(&login, || Some(UID)).is_empty());
        let mut repeats = |guid, locked| {
            let found = CommandMatch::ChangedItems(vec![gear(guid, locked)]);
            match locks.read(&found, || Some(UID)).as_slice() {
                [GameEvent::Locked { repeat, .. }] => Some(*repeat),
                _ => None,
            }
        };
        // As the login's list had it, then changed, then so already.
        assert_eq!(repeats(listed, true), Some(true));
        assert_eq!(repeats(listed, false), Some(false));
        assert_eq!(repeats(listed, false), Some(true));
        // Not in the list: nothing to go by the first time.
        assert_eq!(repeats(new, false), Some(false));
        assert_eq!(repeats(new, false), Some(true));
        // Another account's.
        assert_eq!(repeats((8 << 32) + 1, false), None);
    }

    #[test]
    fn a_star_gone_since_last_read_is_told() {
        const UID: u32 = 7;
        let artifact = |locked: bool, starred: bool| {
            let mut reliquary = Reliquary::new();
            reliquary.starred = starred;
            let mut equip = Equip::new();
            equip.is_locked = locked;
            equip.set_reliquary(reliquary);
            let mut item = Item::new();
            item.guid = (u64::from(UID) << 32) + 1;
            item.set_equip(equip);
            vec![item]
        };
        let mut locks = Locks::default();
        locks.read(&CommandMatch::Items(artifact(true, true)), || Some(UID));
        let mut stars = |locked, starred| {
            let found = CommandMatch::ChangedItems(artifact(locked, starred));
            match locks.read(&found, || Some(UID)).as_slice() {
                [
                    GameEvent::Locked {
                        starred, star_lost, ..
                    },
                ] => Some((*starred, *star_lost)),
                _ => None,
            }
        };
        // Unlocked, which takes the star; locked again; starred again.
        assert_eq!(stars(false, false), Some((false, true)));
        assert_eq!(stars(true, false), Some((false, false)));
        assert_eq!(stars(true, true), Some((true, false)));
    }

    #[test]
    fn a_level_gained_and_pieces_used_up_are_told() {
        const UID: u32 = 7;
        let guid = |counter: u64| (u64::from(UID) << 32) + counter;
        let artifact = |counter: u64, level: u32, exp: u32| {
            let mut reliquary = Reliquary::new();
            reliquary.level = level;
            reliquary.exp = exp;
            let mut equip = Equip::new();
            equip.set_reliquary(reliquary);
            let mut item = Item::new();
            item.guid = guid(counter);
            item.set_equip(equip);
            item
        };
        let mut locks = Locks::default();
        let login = CommandMatch::Items(vec![artifact(1, 1, 0), artifact(2, 1, 0)]);
        locks.read(&login, || Some(UID));
        let mut levels = |counter, level, exp| {
            let found = CommandMatch::ChangedItems(vec![artifact(counter, level, exp)]);
            let events = locks.read(&found, || Some(UID));
            events.iter().find_map(|event| match event {
                GameEvent::Levelled { guid, level } => Some((*guid, *level)),
                _ => None,
            })
        };
        // As the login had it: a lock or a star changed, not the level.
        assert_eq!(levels(1, 1, 0), None);
        // The game counts levels from 1.
        assert_eq!(levels(1, 5, 80), Some((guid(1), 4)));
        // More EXP into the same level is told too.
        assert_eq!(levels(1, 5, 2600), Some((guid(1), 4)));
        // Not read before: nothing to compare with.
        assert_eq!(levels(3, 5, 0), None);
        // Neither is locked, and the third was never read.
        assert_eq!(locks.unlocked(&[guid(1), guid(2), guid(9)]), Some(3));
        assert_eq!(locks.unread(&[guid(1), guid(2), guid(9)]), Some(1));
        // Only what was held is gone, and only once.
        let gone = CommandMatch::DeletedItems(vec![guid(2), guid(9), 12]);
        match locks.read(&gone, || Some(UID)).as_slice() {
            [GameEvent::Removed { guids }] => assert_eq!(guids, &[guid(2)]),
            _ => panic!("no removal told"),
        }
        assert!(locks.read(&gone, || Some(UID)).is_empty());
        // One gone is not known to be locked either.
        assert_eq!(locks.unlocked(&[guid(1), guid(2)]), Some(2));
        assert_eq!(locks.unread(&[guid(1), guid(2)]), Some(1));
        assert_eq!(Locks::default().unlocked(&[guid(1)]), None);
        assert_eq!(Locks::default().unread(&[guid(1)]), None);
    }

    #[test]
    fn a_wish_is_read_with_the_wish_historys_item_ids() {
        let database = serde_json::json!({
            "version": 0, "git_hash": "", "affix_map": {}, "artifact_map": {},
            "character_map": {}, "material_map": {}, "property_map": {}, "set_map": {},
            "skill_element_map": {}, "skill_type_map": {},
            "tps_avatar_id_female": null, "tps_avatar_id_male": null,
            "weapon_map": { "11301": { "name": "Test Sword", "rarity": 3 } },
            "character_cards": { "1089": 10_000_089 },
        });
        let data = AnimeGameData::new_from_reader(database.to_string().as_bytes()).unwrap();
        let mut player_data = PlayerData::new(data);
        let wish = GachaWish {
            gacha_type: Some(301),
            pulls: 2,
            items: vec![11_301, 1_089],
            flags: vec![400],
            sent_ms: Some(1_797_392_365_987),
        };
        let mut expected = LiveWish {
            time: 1_797_392_365_000,
            gacha_type: 301,
            items: vec![11_301, 10_000_089],
            radiance: None,
        };
        // Which field is Capturing Radiance depends on the client's version.
        assert_eq!(live_wish(&player_data, &wish), Some(expected.clone()));
        player_data.note_client_version("CNRELWin7.3.0_R1_S2_D3");
        expected.radiance = Some(true);
        assert_eq!(live_wish(&player_data, &wish), Some(expected.clone()));
        let without_the_flag = GachaWish {
            flags: Vec::new(),
            ..wish.clone()
        };
        expected.radiance = Some(false);
        assert_eq!(live_wish(&player_data, &without_the_flag), Some(expected));
        let unknown_banner = GachaWish {
            gacha_type: None,
            ..wish
        };
        assert_eq!(live_wish(&player_data, &unknown_banner), None);
    }

    #[test]
    fn an_artifact_taken_off_is_read_in_its_place_among_the_messages() {
        use takeoff::tests::{FLOWER, LUMINE, SWORD, emptied, message, player, put_on, wearer};
        let mut decoder = decoder();
        decoder.player_data = player();
        let mut feed = |messages: &[teyvatme_protocol::FlatMessage]| {
            let report = KeyReport {
                state: KeyState::Session,
                recovery_failed: false,
                login_uid: None,
            };
            let commands = messages.iter().map(message).collect();
            let mut fed = Fed::default();
            let packet = SnifferEvent::Packet(GamePacket::Commands(commands), report);
            decoder.handle(packet, LOGIN_MS, &mut fed);
            (fed.data, wearer(&decoder.player_data, FLOWER))
        };
        let sword = put_on(LUMINE, 6, SWORD, 11_101);
        let flower = put_on(LUMINE, 1, FLOWER, 81_544);
        // Not before a whole notify told how it is laid out.
        assert_eq!(feed(&[emptied(LUMINE, 1)]), (false, "Lumine".into()));
        assert_eq!(feed(&[sword, emptied(LUMINE, 1)]), (true, String::new()));
        assert_eq!(feed(&[emptied(LUMINE, 1)]), (false, String::new()));
        // Off and on again in one packet.
        assert_eq!(feed(std::slice::from_ref(&flower)), (true, "Lumine".into()));
        assert_eq!(feed(&[emptied(LUMINE, 1), flower]), (true, "Lumine".into()));
    }

    #[test]
    fn a_connections_end_tells_what_its_login_still_had_and_lets_go_of_what_waits() {
        let mut decoder = with_world_news();
        let mut fed = Fed::default();
        decoder.handle(SnifferEvent::SessionReset, T + 30_000, &mut fed);
        let (news, uid) = fed.world.expect("the cube walked is told");
        assert_eq!((Some(uid), news.walked.len()), (ME, 1));
        // The next connection's server is heard: nothing of the cube that waited.
        decoder.explorer.received(T + 60_000);
        assert_eq!(decoder.take_world_of_login(T + 60_000), None);
    }

    #[test]
    fn of_another_players_world_nothing_is_told() {
        let mut decoder = with_world_news();
        let mut enter = |owner: u32, at_ms: u64| {
            let text = format!("3-{owner}-1790000000-12");
            let proto_data = [&[0x2a, text.len() as u8], text.as_bytes()].concat();
            let command = teyvatme_protocol::GameCommand {
                command_id: 1,
                header_len: 0,
                data_len: proto_data.len() as u32,
                proto_header: Vec::new(),
                proto_data,
                sent: false,
            };
            let report = KeyReport {
                state: KeyState::Session,
                recovery_failed: false,
                login_uid: None,
            };
            let packet = SnifferEvent::Packet(GamePacket::Commands(vec![command]), report);
            decoder.handle(packet, at_ms, &mut Fed::default());
            let there = Place {
                scene: 3,
                position: [500.0; 3],
            };
            decoder.explorer.moved(there, at_ms + 5_000);
            decoder.explorer.received(at_ms + 20_000);
            decoder.take_world_of_login(at_ms + 20_000).is_some()
        };
        // On the way there the cube walked before is told.
        assert!(enter(ME.unwrap() + 1, T + 30_000));
        assert!(!enter(ME.unwrap() + 1, T + 60_000));
        assert!(enter(ME.unwrap(), T + 90_000));
    }

    #[test]
    fn a_login_that_cannot_be_read_tells_of_no_cubes() {
        let mut decoder = with_world_news();
        decoder.stall.set_broken();
        assert_eq!(decoder.take_world_of_login(T + 30_000), None);
    }

    #[test]
    fn a_new_connections_server_is_not_heard_before_its_data_replaces_the_login() {
        use takeoff::tests::{LUMINE, emptied, message};
        let mut decoder = with_world_news();
        decoder.handle(SnifferEvent::SessionReset, T + 30_000, &mut Fed::default());
        let report = KeyReport {
            state: KeyState::Session,
            recovery_failed: false,
            login_uid: None,
        };
        // No account data: the login held stays.
        let commands = vec![message(&emptied(LUMINE, 1))];
        let packet = SnifferEvent::Packet(GamePacket::Commands(commands), report);
        let mut fed = Fed::default();
        decoder.handle(packet, T + 60_000, &mut fed);
        assert!(fed.received && !fed.new_login);
        assert_eq!(decoder.explorer.heard_by(u64::MAX), 0);
    }

    #[test]
    fn a_frame_that_is_not_game_traffic_brings_nothing_to_export() {
        let mut decoder = decoder();
        let fed = decoder.feed(vec![0; 64], 0);
        assert!(!fed.data && !fed.connection && !fed.one_way);
        assert!(decoder.export(0).unwrap().is_none());
    }

    const CLIENT: ([u8; 4], u16) = ([10, 0, 0, 2], 50000);
    const SERVER: ([u8; 4], u16) = ([10, 0, 0, 1], 22102);

    /// An Ethernet II / IPv4 / UDP frame, checksums left zero.
    fn udp_frame(from: ([u8; 4], u16), to: ([u8; 4], u16), payload: &[u8]) -> Vec<u8> {
        let udp_len = u16::try_from(8 + payload.len()).unwrap();
        let mut frame = vec![0; 12];
        frame.extend_from_slice(&[0x08, 0x00, 0x45, 0]);
        frame.extend_from_slice(&(20 + udp_len).to_be_bytes());
        frame.extend_from_slice(&[0, 0, 0x40, 0, 64, 17, 0, 0]);
        frame.extend_from_slice(&from.0);
        frame.extend_from_slice(&to.0);
        frame.extend_from_slice(&from.1.to_be_bytes());
        frame.extend_from_slice(&to.1.to_be_bytes());
        frame.extend_from_slice(&udp_len.to_be_bytes());
        frame.extend_from_slice(&[0, 0]);
        frame.extend_from_slice(payload);
        frame
    }

    /// A 20-byte connection datagram with `words` first and last.
    fn connection(words: [u32; 2], middle: u8) -> Vec<u8> {
        let mut payload = words[0].to_be_bytes().to_vec();
        payload.extend_from_slice(&[middle; 12]);
        payload.extend_from_slice(&words[1].to_be_bytes());
        payload
    }

    #[test]
    fn the_servers_answer_to_a_handshake_the_capture_missed_brings_that_handshake() {
        let mut decoder = decoder();
        let answer = udp_frame(SERVER, CLIENT, &connection(HANDSHAKE_ANSWER, 7));
        let handshake = decoder.missed_handshake(&answer, Some(PacketDirection::Received), 1_000);
        assert_eq!(
            handshake,
            Some(udp_frame(CLIENT, SERVER, &connection(HANDSHAKE, 0)))
        );
        // The same behind an 802.1Q tag.
        let tagged = |mut frame: Vec<u8>| {
            frame.splice(12..12, [0x81, 0x00, 0x00, 0x01]);
            frame
        };
        assert_eq!(
            decoder.missed_handshake(
                &tagged(answer.clone()),
                Some(PacketDirection::Received),
                1_000
            ),
            Some(tagged(udp_frame(CLIENT, SERVER, &connection(HANDSHAKE, 0))))
        );
        // No key yet, so upstream starts over on it at once; the answer alone
        // would not.
        assert!(decoder.feed(answer, 1_000).reset);
    }

    #[test]
    fn a_client_datagram_other_than_a_handshake_is_not_one_an_answer_replies_to() {
        let mut decoder = decoder();
        let disconnect = udp_frame(CLIENT, SERVER, &connection([0x194, 0x1941_9494], 0));
        let answer = udp_frame(SERVER, CLIENT, &connection(HANDSHAKE_ANSWER, 7));
        decoder.feed(disconnect, 1_000);
        assert!(decoder.feed(answer, 1_100).reset);
    }

    #[test]
    fn an_answer_to_a_handshake_the_capture_delivered_brings_no_other() {
        let mut decoder = decoder();
        let handshake = udp_frame(CLIENT, SERVER, &connection(HANDSHAKE, 0));
        let answer = udp_frame(SERVER, CLIENT, &connection(HANDSHAKE_ANSWER, 7));
        assert!(decoder.feed(handshake, 1_000).reset);
        assert!(!decoder.feed(answer.clone(), 1_100).reset);
        // One coming much later answers a handshake of its own.
        assert!(
            decoder
                .feed(answer, 1_000 + HANDSHAKE_ANSWER_WITHIN_MS + 1)
                .reset
        );
    }

    #[test]
    fn only_the_clients_handshake_hints_at_a_login() {
        let mut decoder = decoder();
        let keep_alive = udp_frame(CLIENT, SERVER, &connection([0x227, 0x2272_2727], 0));
        assert!(!decoder.feed(keep_alive, 1_000).connection);
        let handshake = udp_frame(CLIENT, SERVER, &connection(HANDSHAKE, 0));
        assert!(decoder.feed(handshake, 2_000).connection);
    }

    #[test]
    fn other_connection_datagrams_bring_no_handshake() {
        let mut decoder = decoder();
        // Disconnects, and another code the game sends both ways, seen in a
        // recording; then half an answer each way.
        for words in [
            [0x194, 0x1941_9494],
            [0x227, 0x2272_2727],
            [0x145, 0],
            [0, 0x1451_4545],
        ] {
            let frame = udp_frame(SERVER, CLIENT, &connection(words, 7));
            assert!(
                decoder
                    .missed_handshake(&frame, Some(PacketDirection::Received), 1_000)
                    .is_none()
            );
        }
        // A KCP segment that happens to start and end like an answer.
        let mut segment = connection(HANDSHAKE_ANSWER, 7);
        segment.insert(4, 0);
        let frame = udp_frame(SERVER, CLIENT, &segment);
        assert!(
            decoder
                .missed_handshake(&frame, Some(PacketDirection::Received), 1_000)
                .is_none()
        );
    }

    /// A made-up game on the wire: a server message every 100 ms.
    struct Play {
        decoder: Decoder,
        login: TestLogin,
        at_ms: u64,
    }

    impl Play {
        const EVERY_MS: u64 = 100;

        /// Logged in, with the bag and the characters in when `read`.
        fn logged_in(read: bool) -> Self {
            let mut play = Self {
                decoder: decoder_with(initial_keys()),
                login: TestLogin::new(1_000),
                at_ms: LOGIN_MS,
            };
            play.decoder.set_game_started(Some(LOGIN_MS - 60_000));
            play.log_in(0, false);
            if read {
                let mut sword = Item::new();
                sword.item_id = 11101;
                sword.guid = 1;
                sword.mut_equip().mut_weapon().level = 1;
                let mut avatar = AvatarInfo::new();
                avatar.avatar_id = TWINS[0];
                avatar.avatar_type = OWNED;
                play.decoder.player_data.process_items(&[sword]);
                play.decoder.player_data.process_characters(&[avatar]);
                play.decoder.replacement.clear();
                let parts = play.decoder.login_parts();
                assert!(parts.items && parts.characters);
            }
            play
        }

        /// The game process's login number `draw`, its handshake seen only
        /// by the server's answer with `missed_handshake`; how often the
        /// decoder started over.
        fn log_in(&mut self, draw: usize, missed_handshake: bool) -> usize {
            let seed = client_draw(LOGIN_MS, draw);
            let mut frames = self
                .login
                .log_in(self.at_ms, seed, 0x1111 + draw as u64, None);
            if missed_handshake {
                let answer = connection(HANDSHAKE_ANSWER, 7);
                frames[0] = udp_frame(SERVER, CLIENT, &answer);
            }
            let resets = frames
                .into_iter()
                .filter(|frame| self.decoder.feed(frame.clone(), self.at_ms).reset)
                .count();
            assert_eq!(self.decoder.key().state, KeyState::Session);
            resets
        }

        /// The server's next `messages`; how many datagrams brought commands.
        fn receive(&mut self, messages: u64) -> usize {
            (0..messages)
                .filter(|_| {
                    self.at_ms += Self::EVERY_MS;
                    let fed = self
                        .decoder
                        .feed(self.login.server_message(102), self.at_ms);
                    assert!(!fed.reset && !fed.new_login && !fed.connection);
                    fed.received
                })
                .count()
        }

        /// The server's next message, which the capture misses.
        fn miss(&mut self) {
            self.at_ms += Self::EVERY_MS;
            self.login.server_message(102);
        }
    }

    const STALL_MESSAGES: u64 = stall::STALLED_MS / Play::EVERY_MS;

    #[test]
    fn a_login_goes_on_past_each_gap_the_capture_left() {
        let mut play = Play::logged_in(true);
        assert_eq!(play.receive(20), 20);
        for _ in 0..3 {
            play.miss();
            assert_eq!(play.receive(STALL_MESSAGES), 0);
            // The new sniffer skips after a few more datagrams.
            assert!(play.receive(10) > 0);
            assert!(!play.decoder.unreadable());
            assert_eq!(play.receive(100), 100);
        }
        let parts = play.decoder.login_parts();
        assert!(parts.items && parts.characters, "the account is kept");
    }

    #[test]
    fn a_late_datagram_loses_nothing() {
        let mut play = Play::logged_in(true);
        let late = play.login.server_message(102);
        assert_eq!(play.receive(STALL_MESSAGES - 1), 0);
        assert!(play.decoder.feed(late, play.at_ms).received);
        assert_eq!(play.receive(100), 100);
    }

    #[test]
    fn a_gap_before_the_login_is_read_is_not_skipped() {
        let mut play = Play::logged_in(false);
        play.miss();
        assert_eq!(play.receive(300), 0);
        assert!(!play.decoder.unreadable());
        assert_eq!(play.receive(100), 0);
        assert!(play.decoder.unreadable());
    }

    #[test]
    fn the_next_login_is_read_after_a_gap_was_skipped() {
        for missed_handshake in [false, true] {
            let mut play = Play::logged_in(true);
            play.miss();
            play.receive(STALL_MESSAGES + 20);
            play.at_ms += 60_000;
            play.login = TestLogin::new(2_000);
            assert_eq!(play.log_in(1, missed_handshake), 1, "one new connection");
            assert!(play.decoder.replacement.is_pending());
            assert_eq!(play.receive(50), 50);
            // The account stays until the new login's data replaces it, and
            // a gap before that is not skipped.
            assert!(play.decoder.login_parts().items);
            play.miss();
            assert_eq!(play.receive(STALL_MESSAGES + 20), 0);
        }
    }

    #[test]
    fn a_login_nothing_more_comes_out_of_is_unreadable_until_the_next() {
        let mut play = Play::logged_in(true);
        assert_eq!(play.receive(20), 20);
        play.miss();
        // From here on under a key this login does not have: the same
        // conversation, as far along.
        play.login = TestLogin::new(1_000);
        play.login
            .log_in(LOGIN_MS, client_draw(LOGIN_MS, 0), 0x9999, None);
        for _ in 0..21 {
            play.login.server_message(102);
        }
        assert_eq!(play.receive(STALL_MESSAGES + 1), 0);
        assert!(!play.decoder.unreadable());
        assert_eq!(play.receive(STALL_MESSAGES + 1), 0);
        assert!(play.decoder.unreadable());
        play.at_ms += 60_000;
        play.login = TestLogin::new(2_000);
        assert_eq!(play.log_in(1, false), 1);
        assert!(!play.decoder.unreadable());
    }

    #[test]
    fn past_a_gap_a_chest_opened_is_not_taken_for_the_players() {
        let mut play = Play::logged_in(true);
        play.decoder.explorer = underway();
        assert!(opens_a_chest(&mut play.decoder.explorer, T + 1_000));
        // Another player's world may have been entered in what was missed, a scene of the same
        // number.
        play.miss();
        assert!(play.receive(STALL_MESSAGES + 20) > 0);
        assert!(!opens_a_chest(&mut play.decoder.explorer, T + 2_000));
    }

    #[test]
    fn compressed_messages_lost_to_a_gap_leave_the_login_unreadable() {
        let mut play = Play::logged_in(true);
        play.miss();
        play.receive(STALL_MESSAGES + 20);
        let mut handover = serde_json::to_value(play.decoder.sniffer.handover().unwrap()).unwrap();
        handover["lanes"][1]["decompressor_broken"] = true.into();
        play.decoder.sniffer = GameSniffer::new();
        let handover = serde_json::from_value(handover).unwrap();
        assert!(play.decoder.sniffer.resume(handover));
        assert!(!play.decoder.unreadable());
        // Found by the check after the skip, though other messages go on.
        assert!(play.receive(400) > 390);
        assert!(play.decoder.unreadable());
    }

    #[test]
    fn the_traveler_is_the_twin_the_account_owns() {
        let avatar = |id: u32, kind: u32| {
            let mut avatar = AvatarInfo::new();
            avatar.avatar_id = id;
            avatar.avatar_type = kind;
            avatar
        };
        let lumine = [
            avatar(10000046, OWNED),
            avatar(10000005, 2),
            avatar(10000007, OWNED),
        ];
        assert_eq!(twin_of(&lumine), Some(10000007));
        assert_eq!(twin_of(&[avatar(10000005, OWNED)]), Some(10000005));
        assert_eq!(twin_of(&[avatar(10000046, OWNED)]), None);
    }

    #[test]
    fn an_expedition_notify_of_one_character_keeps_the_others() {
        let expedition = |guid: u64, state: u32| Expedition {
            avatar_guid: guid,
            state,
            expedition_id: 101,
            hours: 20,
            start_time: 1_790_000_000,
            shorten_ratio: 0.0,
        };
        let mut data = PlayerData::new(AnimeGameData::new());
        let all = (1..=5).map(|guid| expedition(guid, 1)).collect();
        for list in [all, vec![expedition(3, 2)]] {
            let mut batch = vec![(1, CommandMatch::Expeditions(list))];
            expeditions_by_character(&mut batch);
            decode::apply_commands(&mut data, batch);
        }
        let out = data
            .gi_tasks(1_800_000_000)
            .and_then(|tasks| tasks.expeditions);
        assert_eq!(out.map(|out| out.len()), Some(5));
    }
}
