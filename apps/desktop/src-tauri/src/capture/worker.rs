// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The decoding thread. It owns the decoder (upstream's `PlayerData` may not
//! be shared between threads) and tells the supervisor what happened. A panic
//! in here stops decoding only: the panic hook in main.rs lets this thread
//! go, and the supervisor sees the thread gone.

use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender};
use std::time::{Duration, Instant};

use storage::{LiveWish, WorldNews};
use teyvatme_core::decode::KeyReport;
use teyvatme_core::delta::{self, Keyed};
use teyvatme_core::wish::hub::WishEvent;

#[cfg(windows)]
use super::decoder::Ask;
use super::decoder::{Decoder, Exported, GameEvent};
use super::now_ms;
use super::settle::Settle;

pub const THREAD_NAME: &str = "moongazer-decoder";

/// How often an export goes out for a batch while data keeps coming: an
/// export is not cheap.
const CHANGES_EVERY: Duration = Duration::from_secs(15);

/// How long the thread sleeps when nothing is due.
const IDLE: Duration = Duration::from_secs(1);

/// How often what was learned of the world is taken, and how long it is gathered before it goes
/// out to be saved.
const WORLD_EVERY: Duration = Duration::from_secs(1);
const WORLD_GATHERED: Duration = Duration::from_secs(30);

/// Server frames are counted per window this long (ms): a login sends
/// thousands within seconds, a game idling at its title screen a few, however
/// long it idles.
const BURST_WINDOW_MS: u64 = 15_000;

pub enum Input {
    Frame(Vec<u8>, u64),
    /// When the game process started.
    GameStarted(Option<u64>),
    /// An export for a snapshot now, answered on `reply`; with
    /// `only_if_changed`, none when nothing upstream's diff covers changed
    /// since the last export handed out.
    Export {
        only_if_changed: bool,
        reply: Sender<Option<Exported>>,
    },
    /// A question about the account as it is read now.
    #[cfg(windows)]
    Ask(Ask),
    /// Asked as the run ends: what the login still has to tell of the world is sent as
    /// [`Output::World`], then `done` is told.
    LastWorld(Sender<()>),
}

pub enum Output {
    /// The sniffer's key situation changed.
    Key(KeyReport),
    /// A login is under way (a new connection, or a handshake).
    Connection,
    /// A new login's data replaced the account held so far.
    NewLogin,
    ChineseClient(bool),
    /// The capture delivers only this PC's sends.
    OneWay,
    /// The login went on without its later messages being readable (`true`),
    /// or they are again.
    Unreadable(bool),
    /// The login's data has settled: its first snapshot.
    Settled(Exported),
    /// The connection a settled login was read from ended: its export, kept
    /// (when something changed) before a new login (another account, maybe)
    /// replaces it.
    Ended(Exported),
    /// An export of a settled login while data keeps coming, at most every
    /// 15 s: the supervisor stores what changed since the one before.
    Batch(Exported),
    /// An export failed (serialising it, which should not happen).
    ExportFailed,
    /// Wish history messages, with the login's UID when known.
    Wish(Vec<WishEvent>, Option<u32>),
    /// Wishes made, with the login's UID when known.
    LiveWishes(Vec<LiveWish>, Option<u32>),
    /// Gear changes the game confirmed.
    Game(Vec<GameEvent>),
    /// What was learned of the world, with the login's UID.
    World(WorldNews, u32),
}

/// Shared with the supervisor: when commands under the session key last
/// arrived (unix ms), and the most frames the server sent within one burst
/// window since the sniffer last started over.
#[derive(Default)]
pub struct Clocks {
    pub session_traffic: AtomicU64,
    pub busiest_window: AtomicU64,
}

/// The busiest burst window since the sniffer last started over. Not since
/// the last `Output::Connection`: a handshake goes by every 11 s or so while
/// playing, which would cut a login into pieces (seen in the recordings).
#[derive(Default)]
pub(super) struct Burst {
    start_ms: u64,
    last: u64,
    base: u64,
    most: u64,
}

impl Burst {
    #[cfg(test)]
    pub(super) fn most(&self) -> u64 {
        self.most
    }

    /// `received`: the server's frames since the sniffer last started over,
    /// at `at_ms`.
    pub(super) fn on_frame(&mut self, at_ms: u64, received: u64) -> u64 {
        // The counter went back: a new session, so a new count.
        if received < self.last {
            *self = Self {
                start_ms: at_ms,
                last: 0,
                base: 0,
                most: 0,
            };
        }
        if at_ms.saturating_sub(self.start_ms) >= BURST_WINDOW_MS {
            self.start_ms = at_ms;
            self.base = received;
        }
        self.last = received;
        self.most = self.most.max(received - self.base);
        self.most
    }
}

/// What was learned of the world of one account and has not gone out yet.
#[derive(Default)]
struct Gathered {
    news: Option<(WorldNews, u32)>,
    /// When the first of it came.
    since: Option<Instant>,
}

impl Gathered {
    fn add(&mut self, news: WorldNews, uid: u32, now: Instant, out: &impl Fn(Output)) {
        match &mut self.news {
            Some((gathered, of)) if *of == uid => gathered.extend(news),
            _ => {
                self.send(out);
                self.news = Some((news, uid));
                self.since = Some(now);
            }
        }
    }

    fn send(&mut self, out: &impl Fn(Output)) {
        self.since = None;
        if let Some((news, uid)) = self.news.take() {
            out(Output::World(news, uid));
        }
    }
}

pub fn run(
    mut decoder: Decoder,
    input: &Receiver<Input>,
    clocks: &Arc<Clocks>,
    out: impl Fn(Output),
) {
    let mut settle = Settle::default();
    let mut key = decoder.key();
    let mut unreadable = false;
    // Whether this login has settled: batches come only after.
    let mut settled = false;
    // The last export a save took. Settled and Ended do not count: the
    // supervisor drops them when a stop was queued before them.
    let mut handed_out: Option<Keyed> = None;
    let mut changes_due: Option<Instant> = None;
    let mut changes_at: Option<Instant> = None;
    let mut burst = Burst::default();
    let mut world_at = Instant::now();
    let mut world = Gathered::default();

    loop {
        let now = Instant::now();
        let wait = [
            settle.remaining(now, decoder.login_parts()),
            changes_due.map(|due| due.saturating_duration_since(now)),
        ]
        .into_iter()
        .flatten()
        .fold(IDLE, Duration::min);
        match input.recv_timeout(wait) {
            Ok(Input::Frame(frame, at_ms)) => {
                let mut fed = decoder.feed(frame, at_ms);
                if let Some((news, uid)) = fed.world.take() {
                    world.add(news, uid, now, &out);
                    world.send(&out);
                }
                if fed.new_login {
                    settle = Settle::default();
                    settled = false;
                    handed_out = None;
                    changes_due = None;
                    out(Output::NewLogin);
                }
                if fed.connection {
                    out(Output::Connection);
                }
                if fed.reset
                    && settled
                    && let Ok(Some(mut exported)) = decoder.export(now_ms())
                {
                    exported.causes = decoder.take_causes();
                    out(Output::Ended(exported));
                }
                if let Some(chinese) = fed.chinese_client {
                    out(Output::ChineseClient(chinese));
                }
                if !fed.wish.is_empty() {
                    out(Output::Wish(std::mem::take(&mut fed.wish), decoder.uid()));
                }
                if !fed.live.is_empty() {
                    out(Output::LiveWishes(
                        std::mem::take(&mut fed.live),
                        decoder.uid(),
                    ));
                }
                if !fed.game.is_empty() {
                    out(Output::Game(std::mem::take(&mut fed.game)));
                }
                if fed.one_way {
                    out(Output::OneWay);
                }
                let report = decoder.key();
                if report != key {
                    key = report;
                    out(Output::Key(report));
                }
                if decoder.unreadable() != unreadable {
                    unreadable = !unreadable;
                    out(Output::Unreadable(unreadable));
                }
                if fed.session_traffic {
                    clocks.session_traffic.store(at_ms, Ordering::Relaxed);
                }
                let busiest = burst.on_frame(at_ms, decoder.received_since_reset());
                clocks.busiest_window.store(busiest, Ordering::Relaxed);
                if fed.data {
                    settle.on_data(Instant::now(), decoder.login_parts());
                }
                if fed.applied && settled && changes_due.is_none() {
                    let earliest = changes_at.map_or(now, |at| at + CHANGES_EVERY);
                    changes_due = Some(earliest.max(now));
                }
            }
            Ok(Input::GameStarted(started_ms)) => decoder.set_game_started(started_ms),
            #[cfg(windows)]
            Ok(Input::Ask(ask)) => decoder.answer(ask),
            Ok(Input::LastWorld(done)) => {
                if let Some((news, uid)) = decoder.take_world_of_login(now_ms()) {
                    world.add(news, uid, now, &out);
                }
                world.send(&out);
                let _ = done.send(());
            }
            Ok(Input::Export {
                only_if_changed,
                reply,
            }) => {
                // A login still coming in may lack whole sections (all the
                // achievements, say): nothing is saved before it settles.
                if !settled {
                    let _ = reply.send(None);
                    continue;
                }
                let mut exported = decoder.export_keyed(now_ms()).unwrap_or_else(|_| {
                    out(Output::ExportFailed);
                    None
                });
                let unchanged = only_if_changed
                    && exported
                        .as_ref()
                        .and_then(|exported| exported.keyed.as_ref())
                        .zip(handed_out.as_ref())
                        .is_some_and(|(keyed, handed_out)| {
                            delta::diff(handed_out, keyed).is_empty()
                        });
                if unchanged {
                    let _ = reply.send(None);
                    continue;
                }
                if let Some(exported) = &mut exported {
                    exported.causes = decoder.take_causes();
                }
                // Only an export that reached the supervisor counts as handed
                // out: one it gave up waiting for was never stored.
                let keyed = exported
                    .as_ref()
                    .and_then(|exported| exported.keyed.clone());
                if reply.send(exported).is_ok() && keyed.is_some() {
                    handed_out = keyed;
                }
            }
            // The game is quiet, or closed: an account may be deleted from now on, and what was
            // learned of it is not to come after that.
            Err(RecvTimeoutError::Timeout) => world.send(&out),
            Err(RecvTimeoutError::Disconnected) => return,
        }

        let now = Instant::now();
        if settle.poll(now, decoder.login_parts()) {
            match decoder.export(now_ms()) {
                Ok(Some(exported)) => {
                    settled = true;
                    decoder.keep_causes(true);
                    out(Output::Settled(exported));
                }
                // The account went (a new login replaced it) in between.
                Ok(None) => {}
                Err(_) => out(Output::ExportFailed),
            }
        }
        if now >= world_at + WORLD_EVERY {
            world_at = now;
            if let Some((news, uid)) = decoder.take_world_of_login(now_ms()) {
                world.add(news, uid, now, &out);
            }
            if world
                .since
                .is_some_and(|since| now >= since + WORLD_GATHERED)
            {
                world.send(&out);
            }
        }
        if changes_due.is_some_and(|due| due <= now) {
            changes_due = None;
            changes_at = Some(now);
            if settled && let Ok(Some(mut exported)) = decoder.export(now_ms()) {
                exported.causes = decoder.take_causes();
                out(Output::Batch(exported));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;
    use std::sync::mpsc;

    use storage::Cube;

    use super::*;
    use crate::capture::decoder::tests::with_world_news;

    #[test]
    fn a_run_that_ends_sends_what_its_login_still_had_before_it_says_so() {
        let (input, inputs) = mpsc::channel();
        let (done, sent) = mpsc::channel();
        let (out, outputs) = mpsc::channel();
        input.send(Input::LastWorld(done)).unwrap();
        // With its input gone the thread ends, once it has answered.
        drop(input);
        run(with_world_news(), &inputs, &Arc::default(), |output| {
            // Whether the run was told already, as each output is sent.
            let _ = out.send((output, sent.try_recv().is_ok()));
        });
        let walked = outputs.try_iter().find_map(|(output, told)| match output {
            Output::World(news, _) => Some((news.walked.len(), told)),
            _ => None,
        });
        let (cubes, told) = walked.expect("the cube walked is sent");
        assert!(cubes > 0 && !told);
    }

    #[test]
    fn what_was_learned_of_two_accounts_is_never_sent_as_one() {
        let sent = RefCell::new(Vec::new());
        let out = |output| {
            if let Output::World(news, uid) = output {
                sent.borrow_mut().push((news.walked.len(), uid));
            }
        };
        let walked = |cubes| WorldNews {
            walked: vec![(Cube::of(3, [0.0; 3]), 0); cubes],
            ..WorldNews::default()
        };
        let mut world = Gathered::default();
        for (cubes, uid) in [(1, 7), (2, 7), (4, 8)] {
            world.add(walked(cubes), uid, Instant::now(), &out);
        }
        assert_eq!(*sent.borrow(), [(3, 7)]);
        world.send(&out);
        world.send(&out);
        assert_eq!(*sent.borrow(), [(3, 7), (4, 8)]);
    }

    #[test]
    fn a_long_idle_never_adds_up_to_a_burst() {
        let mut burst = Burst::default();
        // Two frames a second for an hour at the title screen.
        let mut most = 0;
        for second in 0..3600 {
            most = burst.on_frame(second * 1000, second * 2);
        }
        assert!(most <= 2 * BURST_WINDOW_MS / 1000 + 2, "{most}");
    }

    #[test]
    fn a_login_is_a_burst_whenever_it_comes() {
        // After ten idle minutes, a login of 2,000 frames within three
        // seconds, starting at each second around a window's edge.
        for start in 595..605 {
            let mut burst = Burst::default();
            let mut received = 0;
            for second in 0..start {
                received += 1;
                burst.on_frame(second * 1000, received);
            }
            for frame in 0..2000 {
                received += 1;
                burst.on_frame(start * 1000 + frame * 3 / 2, received);
            }
            // Split by a window's edge, one half still holds 1,000.
            assert!(burst.most >= 999, "start {start}: {}", burst.most);
        }
    }

    #[test]
    fn a_new_session_counts_afresh() {
        let mut burst = Burst::default();
        burst.on_frame(0, 0);
        assert_eq!(burst.on_frame(1000, 500), 500);
        assert_eq!(burst.on_frame(2000, 3), 3);
        assert_eq!(burst.on_frame(20_000, 10), 3);
    }
}
