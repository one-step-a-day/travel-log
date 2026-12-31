// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::collections::HashMap;

use super::*;
use crate::ingame::fake_locks::take;
use crate::ingame::lock::Reply;
use crate::ingame::lock::tests::FakeBag;
use crate::ingame::screen::{Hint, Screen, Shown};
use crate::ingame::shape::Shape;

/// From a press of "Enhance" to its reply being read.
const DELAY: Duration = Duration::from_millis(60);
/// From a press the game took to the screen showing again.
const SHOWN_AFTER: Duration = Duration::from_millis(1500);
/// From the screen being told to its taking a click: it fades in.
const FADE: Duration = Duration::from_millis(650);
/// How long after a click on a lock its hint may come up.
const HINT_LATE: Duration = Duration::from_millis(300);

/// What goes wrong on the enhance screen, presses counted from 0.
#[derive(Default)]
struct Faults {
    /// The key does not open the screen.
    shut: bool,
    /// The looks for a hint that fail, counted from the click on a lock.
    blind: std::ops::Range<usize>,
    /// The button is "Auto Add" whatever "Enhance to Next Tier" is at.
    unstaged: bool,
    /// The list of materials is at a choice with 5-star ones.
    other_stars: bool,
    /// The list goes to a choice without them as the game's setting that lets
    /// them be materials is turned off.
    stars_follow: bool,
    /// The window of the settings does not open, is open and not made out, or
    /// does not close.
    settings_shut: bool,
    settings_unread: bool,
    settings_stay: bool,
    /// That window shows this long after the click that opens it.
    settings_slow: Duration,
    /// This one's switch does not turn, or the game asks in a dialog first.
    switch_dead: Option<Clicked>,
    switch_asks: Option<Clicked>,
    /// A switch shows as before for this long.
    switch_slow: Duration,
    /// Letting 5-star materials out turns "Enhance to Next Tier" off.
    switch_undoes: bool,
    /// The button is "Auto Add" for this long once the settings are closed
    /// with "Enhance to Next Tier" turned on.
    button_slow: Duration,
    /// Right after this look at the screen or that window, one not known covers
    /// it.
    lost_after: Option<usize>,
    /// Esc does not leave the screen.
    held: bool,
    /// The game takes nothing at this press: out of Mora.
    refused: Option<usize>,
    /// This press levels that other piece.
    other: Option<(usize, u64)>,
    /// After this press the screen never shows again.
    stuck: Option<usize>,
    /// The user stops it right after materials are put in for this press.
    stop_filled: Option<usize>,
    /// The user stops it right after this press is made.
    stop_pressed: Option<usize>,
    /// In place of taking this press the game asks in a dialog.
    asks: Option<usize>,
    /// Right after materials are put in for this press, a screen not known
    /// covers this one.
    lost_filled: Option<usize>,
    /// A level of the piece from before this press is read as materials are
    /// put in for it.
    stale: Option<usize>,
    /// Right after materials are put in for this press, the list is at a
    /// choice with 5-star ones.
    stars_filled: Option<usize>,
    /// Right after materials are put in for this press, something covers
    /// "Enhance".
    covered_filled: Option<usize>,
    /// The user moves the mouse at this time and leaves it there.
    moved_at: Option<Duration>,
    /// A dialog comes up over the bag once the piece's lock is back and its
    /// hint looked for.
    dialog_found: bool,
    /// The screen shows this long after the key that opens it.
    slow: Duration,
    /// A look at the bag takes this long.
    look_takes: Duration,
}

/// The bag, with the enhance screen over it once the key opens it; on the
/// screen that key is "Enhance". These panic: a click the screen has no
/// button for, "Enhance" among them, and one for its button on the bag; a
/// click or the key while the screen or the window of its settings fades in,
/// under a dialog or with "Auto Add"; materials put in or used with 5-star ones
/// in the list, or before the two settings were looked at and are as they
/// should be; the key with "Enhance" covered, or before the button was clicked
/// for that press; the key in the bag a second time for one piece, on anything
/// but its artifacts, or while a hint may come up unseen; any click or key
/// before the screen shows again after a level or on a screen not known; the
/// settings opened a second time or with materials in; and with them open, any
/// key, any click in a window not made out, and any but one that closes it or
/// the first on a switch that is not as it should be, right after a look that
/// told both.
struct FakeGame {
    bag: FakeBag,
    screen: Enhance,
    /// The piece whose enhance screen is open.
    open: Option<u64>,
    /// Whether materials are put in.
    filled: bool,
    /// Whether the button was clicked for the next press of "Enhance".
    added: bool,
    /// The pieces the key was pressed for in the bag.
    keyed: Vec<u64>,
    /// When "Enhance" was first pressed.
    pressed_at: Option<Duration>,
    /// A dialog over the screen, which Esc closes.
    dialog: bool,
    /// A screen not known over it.
    lost: bool,
    /// Something over "Enhance" alone.
    covered: bool,
    /// Whether "Enhance to Next Tier" and the setting that lets 5-star
    /// artifacts be materials are on.
    next_tier: bool,
    five_stars: bool,
    /// When the window of the settings was opened, while it is open.
    settings: Option<Duration>,
    /// What was clicked to open it and in it, and when.
    clicked: Vec<(Clicked, Duration)>,
    /// When the settings were last told.
    told_at: Option<Duration>,
    /// The looks at the screen and at that window.
    views: usize,
    /// When materials were first put in.
    added_at: Option<Duration>,
    /// Whether the mouse is counted from somewhere, as the real game has it:
    /// from a click or a screen told, until a key that forgets it.
    watched: bool,
    /// When Esc first left the screen.
    left_at: Option<Duration>,
    /// When the screen shows again after the last level.
    shown_at: Duration,
    /// When it takes a click, shown since the key or the last level.
    clickable_at: Duration,
    /// From a press of "Enhance" to its reply being read.
    delay: Duration,
    /// When the key first opened the screen.
    opened_at: Option<Duration>,
    /// The looks for a hint since a lock was clicked, and when one last
    /// failed.
    looks: usize,
    blind_at: Option<Duration>,
    levels: HashMap<u64, u32>,
    /// The pieces the button puts in, in its order, and how many a press.
    fodder: Vec<u64>,
    batch: usize,
    /// The levels a press gives.
    gain: u32,
    replies: Vec<(Duration, Level)>,
    gone: Vec<u64>,
    presses: usize,
    faults: Faults,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Clicked {
    Settings,
    NextTier,
    FiveStars,
    Close,
}

/// Whether `at` is on the picture.
fn on_shape(shape: &Shape, at: (f64, f64)) -> bool {
    let count = |n: usize| f64::from(u32::try_from(n).unwrap()) * shape.cell;
    let rows: Vec<_> = shape.rows.lines().collect();
    let (x, y) = (at.0 * 1920.0 - shape.at.0, at.1 * 1080.0 - shape.at.1);
    (0.0..count(rows[0].len())).contains(&x) && (0.0..count(rows.len())).contains(&y)
}

fn guids(count: u64) -> Vec<u64> {
    (0..count).map(|n| (7 << 32) + 1000 - n).collect()
}

/// Pieces below 5 stars, which the bag lists after those.
fn lesser(count: u64) -> Vec<u64> {
    (0..count).map(|n| (7 << 32) + 500 - n).collect()
}

impl FakeGame {
    /// A bag of the 5-star `order` and `fodder` pieces below 5 stars.
    fn new(order: &[u64], fodder: u64) -> Self {
        let fodder = lesser(fodder);
        Self {
            bag: FakeBag::new([order, fodder.as_slice()].concat()),
            screen: Enhance::SIXTEEN_NINE,
            open: None,
            filled: false,
            added: false,
            keyed: Vec::new(),
            pressed_at: None,
            dialog: false,
            lost: false,
            covered: false,
            next_tier: true,
            five_stars: false,
            settings: None,
            clicked: Vec::new(),
            told_at: None,
            views: 0,
            added_at: None,
            watched: false,
            left_at: None,
            shown_at: Duration::ZERO,
            clickable_at: Duration::ZERO,
            delay: DELAY,
            opened_at: None,
            looks: 0,
            blind_at: None,
            levels: HashMap::new(),
            fodder,
            batch: 10,
            gain: SUBSTAT_EVERY,
            replies: Vec::new(),
            gone: Vec::new(),
            presses: 0,
            faults: Faults::default(),
        }
    }

    fn stock(&self, order: &[u64]) -> Stock {
        Stock {
            order: order.to_vec(),
            total: self.bag.shown.len(),
        }
    }

    fn level(&self, guid: u64) -> u32 {
        self.levels.get(&guid).copied().unwrap_or_default()
    }

    /// Whether the screen shows again after the last level.
    fn settled(&self) -> bool {
        self.bag.locks.now >= self.shown_at
    }

    /// The mouse counted from where it is. A move still to come stops
    /// everything then; one that came while it was not counted is not seen.
    fn watch(&mut self) {
        if std::mem::replace(&mut self.watched, true) {
            return;
        }
        match self.faults.moved_at {
            Some(at) if at > self.bag.locks.now => self.bag.locks.faults.stop_at = Some(at),
            _ => self.faults.moved_at = None,
        }
    }

    /// The mouse counted from nowhere: a move to come is not seen.
    fn forget(&mut self) {
        self.watched = false;
        if self
            .faults
            .moved_at
            .is_some_and(|at| at > self.bag.locks.now)
        {
            self.bag.locks.faults.stop_at = None;
        }
    }

    /// Panics unless the enhance screen of `guid` takes `what` now.
    fn takes(&self, guid: u64, what: &str) {
        assert!(self.settled(), "{what} before the screen shows again");
        assert!(!self.lost, "{what} on a screen not known");
        assert!(!self.dialog, "{what} under a dialog");
        assert!(
            self.bag.locks.now >= self.clickable_at,
            "{what} while the screen fades in"
        );
        assert!(
            self.level(guid) < TOP_LEVEL,
            "{what} on a piece at its top level"
        );
    }

    /// The same for what puts materials in or uses them.
    fn takes_materials(&self, guid: u64, what: &str) {
        self.takes(guid, what);
        assert!(self.settings.is_none(), "{what} with the settings open");
        assert!(
            !self.faults.other_stars,
            "{what} with 5-star materials in the list"
        );
        assert!(!self.auto_add(), "{what} with \"Auto Add\"");
        assert!(!self.five_stars, "{what} with 5-star materials let in");
        assert!(!self.clicked.is_empty(), "{what} before the settings");
    }

    /// A click with the window of the settings open.
    fn click_settings(&mut self, at: (f64, f64)) {
        let now = self.bag.locks.now;
        assert!(
            !self.faults.settings_unread,
            "a click in a window not made out"
        );
        self.clickable_at = now + FADE;
        if at == self.screen.settings_close {
            self.clicked.push((Clicked::Close, now));
            if !self.faults.settings_stay {
                self.settings = None;
            }
            return;
        }
        let what = if on_shape(&self.screen.next_tier.on, at) {
            assert!(!self.next_tier, "\"Enhance to Next Tier\" turned off");
            Clicked::NextTier
        } else if on_shape(&self.screen.five_stars.on, at) {
            assert!(self.five_stars, "5-star materials let in");
            Clicked::FiveStars
        } else {
            panic!("a click at {at:?} in the settings");
        };
        assert_eq!(self.told_at, Some(now), "a switch clicked unseen");
        assert!(
            self.clicked.iter().all(|(before, _)| *before != what),
            "{what:?} clicked a second time"
        );
        assert!(
            ![Clicked::NextTier, Clicked::FiveStars]
                .iter()
                .any(|switch| self.turning(*switch)),
            "{what:?} clicked while a switch turns"
        );
        self.clicked.push((what, now));
        if self.faults.switch_asks == Some(what) {
            self.dialog = true;
        } else if self.faults.switch_dead == Some(what) {
        } else if what == Clicked::NextTier {
            self.next_tier = true;
        } else {
            self.five_stars = false;
            self.next_tier &= !self.faults.switch_undoes;
            self.faults.other_stars &= !self.faults.stars_follow;
        }
    }

    /// Whether this switch was clicked and still shows as before.
    fn turning(&self, switch: Clicked) -> bool {
        self.clicked
            .iter()
            .any(|(what, at)| *what == switch && self.bag.locks.now < *at + self.faults.switch_slow)
    }

    /// Whether the button is "Auto Add".
    fn auto_add(&self) -> bool {
        let slow = self.clicks().contains(&Clicked::NextTier)
            && self.clicked.iter().any(|(what, at)| {
                *what == Clicked::Close && self.bag.locks.now < *at + self.faults.button_slow
            });
        self.faults.unstaged || !self.next_tier || slow
    }

    /// Whether the window of the settings shows.
    fn settings_shown(&self) -> bool {
        self.settings
            .is_some_and(|since| self.bag.locks.now >= since + self.faults.settings_slow)
    }

    /// Counts a look, and what comes up right after it.
    fn looked(&mut self) {
        self.lost |= self.faults.lost_after == Some(self.views);
        self.views += 1;
    }

    /// A key, whatever becomes of the mouse with it.
    fn key(&mut self, key: Key) -> Result<(), Stop> {
        self.bag.locks.check()?;
        match (key, self.open) {
            (Key::Open, None) => {
                assert_eq!(self.bag.shown_screen, Shown::Artifacts);
                assert!(self.bag.locks.hint().is_none(), "the key under a hint");
                assert!(
                    self.blind_at
                        .is_none_or(|at| self.bag.locks.now >= at + HINT_LATE),
                    "the key while a hint may come up unseen"
                );
                let guid = self.bag.selected.expect("a piece is picked");
                // Once more, and it could be "Enhance" on the screen coming up.
                assert!(
                    !self.keyed.contains(&guid),
                    "the key in the bag a second time for one piece"
                );
                self.keyed.push(guid);
                if !self.faults.shut {
                    self.open = Some(guid);
                    self.opened_at.get_or_insert(self.bag.locks.now);
                    self.shown_at = self.bag.locks.now + self.faults.slow;
                    self.clickable_at = self.shown_at + FADE;
                }
                Ok(())
            }
            (Key::Open, Some(guid)) => {
                self.takes_materials(guid, "the key");
                assert!(self.added, "the key before the button was clicked for it");
                assert!(!self.covered, "the key with \"Enhance\" covered");
                self.enhance(guid);
                Ok(())
            }
            (Key::Back, Some(_)) => {
                assert!(self.settled(), "Esc before the screen shows again");
                assert!(!self.lost, "Esc on a screen not known");
                assert!(self.settings.is_none(), "Esc with the settings open");
                if self.dialog {
                    self.dialog = false;
                } else if !self.faults.held {
                    (self.open, self.filled, self.covered) = (None, false, false);
                    self.added = false;
                    self.left_at.get_or_insert(self.bag.locks.now);
                }
                Ok(())
            }
            (_, Some(_)) => panic!("{key:?} on the enhance screen"),
            // The bag panics at Esc, which would close it.
            (_, None) => self.bag.press(key),
        }
    }

    /// "Enhance", for the piece the screen is open for.
    fn enhance(&mut self, guid: u64) {
        let press = self.presses;
        self.presses += 1;
        self.added = false;
        self.pressed_at.get_or_insert(self.bag.locks.now);
        if self.faults.stop_pressed == Some(press) {
            self.bag.locks.faults.stop_at = Some(self.bag.locks.now);
        }
        if self.faults.asks == Some(press) {
            self.dialog = true;
            return;
        }
        if !self.filled || self.faults.refused == Some(press) {
            return;
        }
        self.filled = false;
        let used: Vec<u64> = self
            .fodder
            .drain(..self.batch.min(self.fodder.len()))
            .collect();
        self.bag.shown.retain(|guid| !used.contains(guid));
        self.gone.extend(used);
        let levelled = match self.faults.other {
            Some((at, other)) if at == press => other,
            _ => guid,
        };
        let level = self.levels.entry(levelled).or_default();
        *level = (*level + self.gain).min(TOP_LEVEL);
        self.shown_at = if self.faults.stuck == Some(press) {
            Duration::MAX
        } else {
            self.bag.locks.now + SHOWN_AFTER
        };
        self.clickable_at = self.shown_at.saturating_add(FADE);
        let reply = Level {
            guid: levelled,
            level: *level,
            piece: String::new(),
        };
        self.replies.push((self.bag.locks.now + self.delay, reply));
    }
}

impl Game for FakeGame {
    fn click(&mut self, at: (f64, f64)) -> Result<(), Stop> {
        let quick_add = self.screen.quick_add;
        self.watch();
        let Some(guid) = self.open else {
            assert!(
                at != quick_add,
                "a click for the enhance screen at {at:?} on the bag"
            );
            return self.bag.click(at);
        };
        self.bag.locks.check()?;
        let what = format!("a click at {at:?}");
        self.takes(guid, &what);
        if self.settings.is_some() {
            self.click_settings(at);
        } else if at == self.screen.settings {
            assert!(!self.filled, "the settings opened with materials in");
            assert!(self.clicked.is_empty(), "the settings opened again");
            let now = self.bag.locks.now;
            self.clicked.push((Clicked::Settings, now));
            self.clickable_at = now + self.faults.settings_slow + FADE;
            self.settings = (!self.faults.settings_shut).then_some(now);
        } else if at == quick_add {
            self.takes_materials(guid, &what);
            self.added_at.get_or_insert(self.bag.locks.now);
            self.added = true;
            self.filled = !self.fodder.is_empty();
            if self.faults.stop_filled == Some(self.presses) {
                self.bag.locks.faults.stop_at = Some(self.bag.locks.now);
            }
            if self.faults.stale == Some(self.presses) {
                let stale = Level {
                    guid,
                    level: self.level(guid),
                    piece: String::new(),
                };
                self.replies.push((self.bag.locks.now, stale));
            }
            self.lost = self.faults.lost_filled == Some(self.presses);
            if self.faults.stars_filled == Some(self.presses) {
                self.faults.other_stars = true;
            }
            self.covered = self.faults.covered_filled == Some(self.presses);
        } else {
            panic!("a click at {at:?} on the enhance screen");
        }
        Ok(())
    }

    fn wheel(&mut self, at: (f64, f64), notches: i32) -> Result<(), Stop> {
        assert!(self.open.is_none(), "the wheel on the enhance screen");
        self.watch();
        self.bag.wheel(at, notches)
    }

    fn next_lock(&mut self, wait: Duration) -> Result<Option<Reply>, Stop> {
        self.bag.next_lock(wait)
    }

    fn pause(&mut self, wait: Duration) -> Result<(), Stop> {
        self.bag.pause(wait)
    }

    fn look(&mut self) -> Result<Screen, Stop> {
        self.bag.locks.now += self.faults.look_takes;
        let mut screen = self.bag.look()?;
        if self.open.is_some() {
            screen.shown = Shown::Unknown;
        }
        if screen.shown != Shown::Unknown {
            self.watch();
        }
        Ok(screen)
    }

    fn hint(&mut self) -> Result<Option<Hint>, Stop> {
        if self.bag.locks.clicks > 0 {
            self.looks += 1;
            if self.faults.blind.contains(&(self.looks - 1)) {
                self.blind_at = Some(self.bag.locks.now);
                return Err(Stop::Input);
            }
        }
        let hint = self.bag.hint()?;
        if hint.is_some() {
            self.watch();
        } else if self.faults.dialog_found && self.bag.locks.clicks > 1 {
            self.bag.shown_screen = Shown::Dialog;
        }
        Ok(hint)
    }

    fn crafted(&mut self) -> Result<Option<bool>, Stop> {
        self.bag.crafted()
    }

    fn drag(&mut self, from: (f64, f64), to: (f64, f64)) -> Result<(), Stop> {
        assert!(self.open.is_none(), "a drag on the enhance screen");
        self.watch();
        self.bag.drag(from, to)
    }

    fn press(&mut self, key: Key) -> Result<(), Stop> {
        self.forget();
        self.key(key)
    }
}

impl Enhancing for FakeGame {
    fn next_level(&mut self, wait: Duration) -> Result<Option<Level>, Stop> {
        self.bag.locks.check()?;
        let reply = take(&mut self.replies, &mut self.bag.locks.now, wait);
        self.bag.locks.check()?;
        Ok(reply)
    }

    fn late_level(&mut self, wait: Duration) -> Option<Level> {
        take(&mut self.replies, &mut self.bag.locks.now, wait)
    }

    fn removed(&mut self) -> Vec<u64> {
        std::mem::take(&mut self.gone)
    }

    fn view(&mut self, _: &Enhance) -> Result<View, Stop> {
        self.bag.locks.check()?;
        let view = match self.open {
            Some(_) if self.lost || !self.settled() => View::Other,
            Some(_) if self.dialog => View::Dialog,
            Some(_) if self.settings_shown() => View::Settings,
            Some(guid) if self.level(guid) >= TOP_LEVEL => View::Maxed,
            Some(_) if self.auto_add() => View::Unstaged,
            Some(_) if self.faults.other_stars => View::OtherStars,
            Some(_) => View::Staged,
            None => View::Other,
        };
        if view != View::Other {
            self.watch();
        }
        self.looked();
        Ok(view)
    }

    fn settings(&mut self, _: &Enhance) -> Result<Option<Settings>, Stop> {
        self.bag.locks.check()?;
        let covered = self.lost || self.dialog || self.faults.settings_unread;
        let told = (self.settings_shown() && !covered).then(|| Settings {
            next_tier: self.next_tier && !self.turning(Clicked::NextTier),
            five_stars: self.five_stars || self.turning(Clicked::FiveStars),
        });
        self.told_at = told.map(|_| self.bag.locks.now);
        self.looked();
        Ok(told)
    }

    fn ready(&mut self, screen: &Enhance) -> Result<bool, Stop> {
        Ok(self.view(screen)? == View::Staged && !self.covered)
    }

    fn press_watched(&mut self, key: Key) -> Result<(), Stop> {
        self.watch();
        self.key(key)
    }
}

fn piece(guid: u64) -> Piece {
    Piece {
        guid,
        level: 0,
        asked: true,
    }
}

/// What the page heard: the pieces found, each press as the piece, its level
/// and the pieces used, the levels it was asked at, and the switches clicked
/// with whether each is told to be as it should.
#[derive(Default)]
struct Heard {
    found: Vec<u64>,
    steps: Vec<(u64, u32, usize)>,
    asked: Vec<(u64, u32)>,
    switched: Vec<(Clicked, bool)>,
}

/// Levels `pieces`, the page answering by `verdict` when asked.
fn run_with(
    game: &mut FakeGame,
    order: &[u64],
    pieces: &[Piece],
    verdict: impl Fn(u64, u32) -> Option<bool>,
) -> (Result<(), Failed>, Heard) {
    run_asking(game, order, pieces, |game, guid| {
        Ok(verdict(guid, game.level(guid)))
    })
}

/// The same, `verdict` having the game to itself while the page is asked.
fn run_asking(
    game: &mut FakeGame,
    order: &[u64],
    pieces: &[Piece],
    verdict: impl FnMut(&mut FakeGame, u64) -> Result<Option<bool>, Stop>,
) -> (Result<(), Failed>, Heard) {
    let heard = std::cell::RefCell::new(Heard::default());
    let (bag, stock) = (game.bag.bag, game.stock(order));
    let result = run(
        game,
        &bag,
        &Enhance::SIXTEEN_NINE,
        stock,
        pieces,
        |told| {
            let mut heard = heard.borrow_mut();
            match told {
                Told::Finding(guid) => heard.found.push(guid),
                Told::NextTier { on } => heard.switched.push((Clicked::NextTier, on)),
                Told::FiveStars { off } => heard.switched.push((Clicked::FiveStars, off)),
                Told::Step(step) => {
                    let Level { guid, level, .. } = *step.level;
                    heard.steps.push((guid, level, step.used));
                    if step.ask {
                        heard.asked.push((guid, level));
                    }
                }
            }
        },
        verdict,
    );
    (result, heard.into_inner())
}

#[test]
fn a_piece_goes_to_its_top_level_asked_at_each_substat_on_the_way() {
    let order = guids(120);
    let target = order[40];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    assert_eq!(game.level(target), 20);
    assert_eq!(heard.found, [target]);
    assert_eq!(
        heard.steps,
        [4, 8, 12, 16, 20].map(|level| (target, level, 10))
    );
    // Not at the top: nothing is left to decide there.
    assert_eq!(heard.asked, [4, 8, 12, 16].map(|level| (target, level)));
    // Two clicks on a lock: the piece's own, which was not locked and is not.
    assert_eq!(game.bag.locks.clicks, 2);
    assert!(!game.bag.locks.locked[&target]);
    // The screen is left once it shows the piece at its top level, with the
    // bag under it.
    assert_eq!(game.open, None);
    assert_eq!(game.bag.shown.len(), 120 + 10);
}

#[test]
fn a_piece_the_page_stops_is_left_and_the_next_found_where_the_bag_has_it_then() {
    let order = guids(120);
    let (first, second) = (order[30], order[60]);
    let mut game = FakeGame::new(&order, 80);
    // 5-star pieces the button puts in too, above the second target: used up,
    // they move it three cells.
    game.fodder.splice(0..0, [order[2], order[5], order[9]]);
    let (result, heard) = run_with(
        &mut game,
        &order,
        &[piece(first), piece(second)],
        |guid, level| Some(guid != first || level < 8),
    );
    result.unwrap();
    assert_eq!(heard.found, [first, second]);
    assert_eq!((game.level(first), game.level(second)), (8, 20));
    assert_eq!(
        heard
            .asked
            .iter()
            .filter(|(guid, _)| *guid == first)
            .count(),
        2
    );
    // Each found at the first try, by two clicks on its own lock: no other
    // piece's was clicked to tell where the cells are.
    assert_eq!(game.bag.locks.clicks, 4);
    assert!(!game.bag.shown.contains(&order[5]));
    assert_eq!(game.open, None);
}

#[test]
fn a_piece_that_is_not_asked_about_goes_to_its_top_level() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let crafted = Piece {
        asked: false,
        ..piece(target)
    };
    let (result, heard) = run_with(&mut game, &order, &[crafted], |_, _| Some(false));
    result.unwrap();
    assert_eq!(game.level(target), 20);
    assert!(heard.asked.is_empty());
    assert_eq!(heard.steps.len(), 5);
}

#[test]
fn a_press_that_crosses_no_substat_is_not_asked_about() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 120);
    game.gain = 2;
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    assert_eq!(game.presses, 10);
    assert_eq!(heard.asked, [4, 8, 12, 16].map(|level| (target, level)));
}

/// How a piece's lock is before it is levelled: not locked, locked, or locked
/// with a star.
const LOCKS: [(bool, bool); 3] = [(false, false), (true, false), (true, true)];

impl FakeGame {
    fn set_lock(&mut self, guid: u64, (locked, starred): (bool, bool)) {
        self.bag.locks.locked.insert(guid, locked);
        if starred {
            self.bag.locks.star(guid);
        }
    }

    /// The piece's lock and star.
    fn lock(&self, guid: u64) -> (bool, bool) {
        let locks = &self.bag.locks;
        (locks.locked[&guid], locks.starred.contains(&guid))
    }
}

#[test]
fn each_piece_keeps_the_lock_and_the_star_it_had() {
    let order = guids(40);
    let targets = [order[3], order[12], order[20]];
    let pieces = targets.map(piece);
    // To the top level, stopped on the way there, or ended by the screen of
    // the first, which does not open.
    for (goes_on, shut) in [(true, false), (false, false), (true, true)] {
        for turn in 0..LOCKS.len() {
            let mut game = FakeGame::new(&order, 160);
            game.faults.shut = shut;
            let mut had = LOCKS;
            had.rotate_left(turn);
            for (guid, lock) in targets.into_iter().zip(had) {
                game.set_lock(guid, lock);
            }
            let (result, _) = run_with(&mut game, &order, &pieces, |_, _| Some(goes_on));
            assert_eq!(result.is_err(), shut);
            assert_eq!(targets.map(|guid| game.lock(guid)), had);
            // Every other one is as it was too.
            let others = order.iter().filter(|guid| !targets.contains(guid));
            assert!(
                others
                    .copied()
                    .all(|guid| game.lock(guid) == (false, false))
            );
        }
    }
}

#[test]
fn a_stop_while_a_piece_is_found_names_it_where_its_lock_is_not_as_it_was() {
    let order = guids(40);
    let target = order[3];
    for had in LOCKS {
        let mut clean = FakeGame::new(&order, 60);
        clean.set_lock(target, had);
        run_with(&mut clean, &order, &[piece(target)], |_, _| Some(true))
            .0
            .unwrap();
        let opened = clean.opened_at.expect("the screen was opened").as_millis();
        let mut left = 0;
        for at in (0..u64::try_from(opened).unwrap()).step_by(10) {
            let mut game = FakeGame::new(&order, 60);
            game.set_lock(target, had);
            game.bag.locks.faults.stop_at = Some(Duration::from_millis(at));
            let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
            let failed = result.unwrap_err();
            assert_eq!(failed.failure, Failure::Stopped(Stop::User));
            if game.lock(target) != had {
                left += 1;
                let star = had.1;
                let told = match failed.changed {
                    Changed::Known(guid) => guid == target && !star,
                    Changed::Star(guid) => guid == target && star,
                    // Stopped before the reply to the click was read.
                    Changed::Unknown => true,
                    Changed::Nothing => false,
                };
                assert!(told, "{had:?} at {at}: {:?}", failed.changed);
            }
        }
        assert!(left > 0);
    }
}

#[test]
fn a_piece_at_its_top_level_is_left_alone() {
    let order = guids(40);
    let mut game = FakeGame::new(&order, 60);
    let top = Piece {
        level: 20,
        ..piece(order[3])
    };
    let (result, heard) = run_with(&mut game, &order, &[top], |_, _| Some(true));
    result.unwrap();
    assert!(heard.found.is_empty());
    assert_eq!((game.bag.clicks, game.presses), (0, 0));
}

#[test]
fn a_piece_the_bag_does_not_have_ends_it_before_any_click() {
    let order = guids(40);
    let mut game = FakeGame::new(&order, 60);
    let missing = (7 << 32) + 5000;
    let (result, _) = run_with(&mut game, &order, &[piece(missing)], |_, _| Some(true));
    assert_eq!(
        result.unwrap_err().failure,
        Failure::Bag(lock::Failure::NotFound(missing))
    );
    assert_eq!(game.bag.clicks, 0);
}

#[test]
fn a_screen_that_does_not_open_gets_no_click() {
    let order = guids(40);
    let mut game = FakeGame::new(&order, 60);
    game.faults.shut = true;
    let (result, heard) = run_with(&mut game, &order, &[piece(order[3])], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Nothing)
    );
    assert!(heard.steps.is_empty());
    assert_eq!(game.presses, 0);
}

#[test]
fn a_hint_that_stays_open_gets_no_key() {
    let order = guids(40);
    let target = order[3];
    // The first click on the lock brings one up, whose button never answers,
    // and the second is not made; or the second does, the lock back by then.
    for (click, changed) in [(0, Changed::Known(target)), (1, Changed::Nothing)] {
        let mut game = FakeGame::new(&order, 60);
        game.bag.locks.faults.hints = vec![(click, Duration::from_millis(200))];
        game.bag.locks.faults.confirms_missed = usize::MAX;
        let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        assert_eq!(
            result.unwrap_err(),
            Failed {
                failure: Failure::Bag(lock::Failure::UnknownScreen),
                changed,
                leftover: Leftover::Nothing,
            }
        );
        assert_eq!(game.bag.locks.clicks, click + 1);
        assert_eq!((game.opened_at, game.presses), (None, 0));
        // Nothing but its box and its button was clicked after it came up.
        assert_eq!(game.bag.locks.hinted().2, 0);
    }
}

#[test]
fn a_hint_closed_after_the_lock_has_the_piece_found_again_before_the_key() {
    let order = guids(40);
    let target = order[3];
    // The click that puts its lock back brings one up, which closes as it
    // should; so does the click before it, or the first as it is found again.
    for hints in [vec![1], vec![0, 1], vec![1, 2]] {
        let mut game = FakeGame::new(&order, 60);
        let after = Duration::from_millis(100);
        game.bag.locks.faults.hints = hints.iter().map(|click| (*click, after)).collect();
        let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        result.unwrap();
        assert_eq!(game.bag.locks.hinted().0, hints.len());
        // Found again: two more clicks on its lock, each reply naming it.
        assert_eq!(game.bag.locks.clicks, 4);
        assert!(!game.bag.locks.locked[&target]);
        assert_eq!(game.keyed, [target]);
        assert_eq!(game.level(target), 20);
    }
}

#[test]
fn a_click_through_a_hint_slow_to_close_does_not_open_another_piece() {
    let order = guids(40);
    let target = order[3];
    // Seen for longer than it is given to close: gone by the look before
    // another click, which it then does not get, or its button clicked once
    // more, on the cell under it by then.
    for lingers in [2050, 2100, 2250, 2300, 2400, 2600] {
        let mut game = FakeGame::new(&order, 60);
        game.bag.bag = Bag::SIXTEEN_NINE;
        game.bag.locks.faults.hints = vec![(1, Duration::from_millis(100))];
        game.bag.locks.faults.lingers = Duration::from_millis(lingers);
        let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        result.unwrap();
        assert_eq!(game.keyed, [target], "{lingers}");
        assert!(!game.bag.locks.locked[&target], "{lingers}");
        assert!(heard.steps.iter().all(|(guid, ..)| *guid == target));
        assert_eq!(game.level(target), 20);
    }
}

#[test]
fn a_hint_that_comes_up_once_it_is_no_longer_looked_for_gets_no_key() {
    let order = guids(40);
    let target = order[3];
    // It is looked for until 300 ms after the reply to the lock; the bag is
    // told once more before the key, which takes 60 ms.
    for after in [310, 330, 350, 360] {
        let mut game = FakeGame::new(&order, 60);
        game.faults.look_takes = Duration::from_millis(60);
        game.bag.locks.faults.hints = vec![(1, Duration::from_millis(after))];
        let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        let failed = result.unwrap_err();
        assert_eq!(
            (failed.failure, failed.leftover),
            (Failure::Bag(lock::Failure::Covered), Leftover::Nothing),
            "{after}"
        );
        assert_eq!(failed.changed, Changed::Nothing);
        assert!(!game.bag.locks.locked[&target]);
        assert!(game.keyed.is_empty());
        assert_eq!((game.opened_at, game.presses), (None, 0));
        // Seen, and not clicked.
        assert_eq!(game.bag.locks.hinted(), (0, 0, 0), "{after}");
    }
}

#[test]
fn a_hint_after_the_piece_is_found_again_too_gets_no_key() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    // With the click that puts its lock back, each time.
    let after = Duration::from_millis(100);
    game.bag.locks.faults.hints = vec![(1, after), (3, after)];
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Bag(lock::Failure::Covered), Leftover::Nothing)
    );
    assert_eq!(failed.changed, Changed::Nothing);
    assert!(!game.bag.locks.locked[&target]);
    assert!(game.keyed.is_empty());
    assert_eq!((game.opened_at, game.presses), (None, 0));
}

#[test]
fn a_bag_under_a_dialog_gets_no_key() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.dialog_found = true;
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (
            Failure::Bag(lock::Failure::UnknownScreen),
            Leftover::Nothing
        )
    );
    // The piece was found, its lock back: only the key was held back.
    assert_eq!(game.bag.locks.clicks, 2);
    assert!(!game.bag.locks.locked[&target]);
    assert!(game.keyed.is_empty());
    assert_eq!((game.opened_at, game.presses), (None, 0));
}

#[test]
fn a_screen_slow_to_open_gets_the_key_once_and_no_click_while_it_fades_in() {
    let order = guids(40);
    let target = order[3];
    // Wherever between two looks it comes up.
    for slow in (0..=2800).step_by(50) {
        let mut game = FakeGame::new(&order, 60);
        game.faults.slow = Duration::from_millis(slow);
        let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        result.unwrap();
        // Looked for again and again meanwhile, with nothing sent.
        assert_eq!(game.keyed, [target], "{slow}");
        assert_eq!((game.level(target), game.presses), (20, 5), "{slow}");
    }
}

#[test]
fn a_look_for_a_hint_that_fails_gets_no_key() {
    let order = guids(40);
    let target = order[3];
    // Every look from the first click on the lock, then each of them alone.
    let all = std::iter::once(0..usize::MAX);
    // Those that ended it before its lock was back, and after.
    let (mut before, mut after) = (0, 0);
    for blind in all.chain((0..14).map(|look| look..look + 1)) {
        let mut game = FakeGame::new(&order, 60);
        game.faults.blind = blind.clone();
        let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
        // A look that failed ends it with nothing more sent; one never made
        // changes nothing.
        match result {
            Ok(()) => {
                assert_eq!(game.level(target), 20);
                assert!(!game.bag.locks.locked[&target]);
            }
            Err(failed) => {
                assert_eq!(
                    (failed.failure, failed.leftover),
                    (Failure::Stopped(Stop::Input), Leftover::Nothing)
                );
                assert_eq!((game.opened_at, game.presses), (None, 0));
                if game.bag.locks.locked[&target] {
                    assert_eq!(failed.changed, Changed::Known(target));
                    before += 1;
                } else {
                    assert_eq!(failed.changed, Changed::Nothing);
                    after += 1;
                }
            }
        }
        assert!(blind.len() == 1 || game.opened_at.is_none());
    }
    assert!(before > 1 && after > 1);
}

#[test]
fn a_level_of_another_piece_ends_it_at_once() {
    let order = guids(40);
    let (target, other) = (order[3], order[7]);
    let mut game = FakeGame::new(&order, 60);
    game.faults.other = Some((1, other));
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Other(other), Leftover::Nothing)
    );
    // The page hears what the press for the other piece used up too.
    assert_eq!(heard.steps, [(target, 4, 10), (other, 4, 10)]);
    assert_eq!(heard.asked, [(target, 4)]);
    // Nothing more was sent: neither materials put in again, nor a press,
    // nor the key that leaves.
    assert_eq!(
        (game.presses, game.filled, game.open),
        (2, false, Some(target))
    );
}

#[test]
fn no_level_after_a_press_leaves_the_screen_with_nothing_put_in() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.refused = Some(1);
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoLevel, Leftover::Nothing)
    );
    assert_eq!(game.level(target), 4);
    assert_eq!((game.open, game.filled), (None, false));
}

#[test]
fn a_bag_out_of_materials_ends_it_the_same_way() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 15);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    assert_eq!(result.unwrap_err().failure, Failure::NoLevel);
    assert_eq!(heard.steps, [(target, 4, 10), (target, 8, 5)]);
    assert_eq!(game.open, None);
}

#[test]
fn a_stop_with_materials_put_in_says_so() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.stop_filled = Some(1);
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Stopped(Stop::User), Leftover::Materials)
    );
    // The second press was never made, and nothing was sent to take the
    // materials out.
    assert_eq!((game.presses, game.level(target)), (1, 4));
    assert_eq!((game.open, game.filled), (Some(target), true));
}

#[test]
fn a_stop_after_a_press_still_reads_its_reply() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.stop_pressed = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    // The press took, and the page hears so: nothing is put in any more.
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Stopped(Stop::User), Leftover::Nothing)
    );
    assert_eq!(heard.steps, [(target, 4, 10), (target, 8, 10)]);
    // No one waits for an answer about the second.
    assert_eq!(heard.asked, [(target, 4)]);
    // Nothing more was sent: the screen is still open.
    assert_eq!((game.presses, game.open), (2, Some(target)));
}

#[test]
fn a_stop_after_a_press_with_no_reply_says_it_may_have_taken() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.stop_pressed = Some(1);
    game.faults.refused = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Stopped(Stop::User), Leftover::Press)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    // The key that leaves the screen was not sent either.
    assert_eq!((game.presses, game.open), (2, Some(target)));
}

#[test]
fn a_stop_once_every_piece_is_done_is_no_failure() {
    let order = guids(40);
    let (first, second) = (order[3], order[9]);
    let crafted = |guid| Piece {
        asked: false,
        ..piece(guid)
    };
    // At the press that takes the only piece to its top level.
    let mut game = FakeGame::new(&order, 60);
    game.faults.stop_pressed = Some(4);
    let (result, heard) = run_with(&mut game, &order, &[crafted(first)], |_, _| None);
    result.unwrap();
    assert_eq!((game.level(first), heard.steps.len()), (20, 5));
    // The same with a piece still to level.
    let mut game = FakeGame::new(&order, 120);
    game.faults.stop_pressed = Some(4);
    let pieces = [crafted(first), crafted(second)];
    let (result, heard) = run_with(&mut game, &order, &pieces, |_, _| None);
    assert_eq!(result.unwrap_err().failure, Failure::Stopped(Stop::User));
    assert_eq!((game.level(first), game.level(second)), (20, 0));
    assert_eq!(heard.found, [first]);
}

#[test]
fn a_stop_key_let_go_at_once_still_ends_everything() {
    let order = guids(40);
    let target = order[3];
    let mut clean = FakeGame::new(&order, 60);
    let (result, _) = run_with(&mut clean, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    let opened = clean.opened_at.expect("the screen was opened");
    // Pressed while the bag, done with the piece's lock, still looks whether
    // a hint comes up: a stop that is not acted on there.
    let mut game = FakeGame::new(&order, 60);
    game.bag.locks.faults.blip_at = Some(opened - Duration::from_millis(150));
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    assert_eq!(result.unwrap_err().failure, Failure::Stopped(Stop::User));
    assert!(!game.bag.locks.locked[&target]);
    // Neither the key that opens the screen nor a click came after it.
    assert_eq!((game.opened_at, game.presses), (None, 0));
    assert_eq!(game.bag.clicks, clean.bag.clicks);
    assert!(heard.steps.is_empty());
}

#[test]
fn a_screen_that_does_not_show_again_after_a_level_gets_no_more_input() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.stuck = Some(0);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Nothing)
    );
    // The page heard of the press before the screen was waited for.
    assert_eq!(heard.steps, [(target, 4, 10)]);
    // Neither a click nor the key that leaves came after it.
    assert_eq!((game.presses, game.level(target)), (1, 4));
    assert_eq!(game.open, Some(target));
}

#[test]
fn a_top_level_the_screen_does_not_show_ends_it_only_with_a_piece_still_to_level() {
    let order = guids(40);
    let (first, second) = (order[3], order[9]);
    let crafted = |guid| Piece {
        asked: false,
        ..piece(guid)
    };
    let mut game = FakeGame::new(&order, 60);
    game.faults.stuck = Some(4);
    let (result, _) = run_with(&mut game, &order, &[crafted(first)], |_, _| None);
    result.unwrap();
    // The key that leaves was not sent.
    assert_eq!((game.level(first), game.open), (20, Some(first)));
    // The same with a piece still to level.
    let mut game = FakeGame::new(&order, 120);
    game.faults.stuck = Some(4);
    let pieces = [crafted(first), crafted(second)];
    let (result, heard) = run_with(&mut game, &order, &pieces, |_, _| None);
    assert_eq!(result.unwrap_err().failure, Failure::NotShown);
    assert_eq!((game.level(first), game.open), (20, Some(first)));
    assert_eq!(heard.found, [first]);
}

#[test]
fn a_button_that_puts_in_all_it_can_gets_no_click() {
    let order = guids(40);
    // With "Enhance to Next Tier" on to begin with, and turned on.
    for next_tier in [true, false] {
        let mut game = FakeGame::new(&order, 60);
        game.next_tier = next_tier;
        game.faults.unstaged = true;
        let (failure, _) = ended_before_materials(&mut game, &order);
        assert_eq!(failure, Failure::Unstaged);
        // The window is closed.
        assert_eq!((game.next_tier, game.settings), (true, None));
    }
}

#[test]
fn a_button_that_changed_while_the_page_was_asked_gets_no_click() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_asking(&mut game, &order, &[piece(target)], |game, _| {
        game.next_tier = false;
        Ok(Some(true))
    });
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Unstaged, Leftover::Nothing)
    );
    assert_eq!(heard.asked, [(target, 4)]);
    // The settings are not opened again for it.
    assert_eq!(game.clicks(), [Clicked::Settings, Clicked::Close]);
    assert_eq!((game.presses, game.filled), (1, false));
    assert_eq!(game.open, Some(target));
}

#[test]
fn a_list_with_five_star_materials_gets_none_put_in() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.other_stars = true;
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::OtherStars, Leftover::Nothing)
    );
    assert!(heard.steps.is_empty());
    // The screen stays open, for the list to be changed there.
    assert_eq!((game.presses, game.filled), (0, false));
    assert_eq!(game.open, Some(target));
}

#[test]
fn a_list_that_changed_while_the_page_was_asked_gets_no_click() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_asking(&mut game, &order, &[piece(target)], |game, _| {
        game.faults.other_stars = true;
        Ok(Some(true))
    });
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::OtherStars, Leftover::Nothing)
    );
    assert_eq!(heard.asked, [(target, 4)]);
    assert_eq!((game.presses, game.filled), (1, false));
    assert_eq!(game.open, Some(target));
}

#[test]
fn a_list_that_changed_with_materials_in_gets_no_press_and_the_screen_is_left() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.stars_filled = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Nothing)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    assert_eq!((game.presses, game.level(target)), (1, 4));
    // Esc took the materials out again.
    assert_eq!((game.open, game.filled), (None, false));
}

impl FakeGame {
    /// What was clicked to open the settings and in them.
    fn clicks(&self) -> Vec<Clicked> {
        self.clicked.iter().map(|(what, _)| *what).collect()
    }
}

/// "Enhance to Next Tier" and the 5-star setting, each way they may be at.
const BOTH: [(bool, bool); 4] = [(true, false), (true, true), (false, false), (false, true)];

/// The switches to click for those, in turn.
fn to_click((next_tier, five_stars): (bool, bool)) -> Vec<Clicked> {
    let switches = [
        (!next_tier, Clicked::NextTier),
        (five_stars, Clicked::FiveStars),
    ];
    switches
        .into_iter()
        .filter_map(|(wrong, switch)| wrong.then_some(switch))
        .collect()
}

/// What the page hears of switches that turned.
fn turned(switches: &[Clicked]) -> Vec<(Clicked, bool)> {
    switches
        .iter()
        .flat_map(|switch| [(*switch, false), (*switch, true)])
        .collect()
}

/// Every click around the settings with these switches among them.
fn with_switches(switches: &[Clicked]) -> Vec<Clicked> {
    [&[Clicked::Settings], switches, &[Clicked::Close]].concat()
}

#[test]
fn the_settings_are_put_as_they_should_be_once_a_run() {
    let order = guids(40);
    let pieces = [order[3], order[9], order[20]].map(piece);
    for both in BOTH {
        // At once, and with the window, its switches and the button taking
        // their time.
        for slow in [0, 2000] {
            let mut game = FakeGame::new(&order, 200);
            (game.next_tier, game.five_stars) = both;
            game.faults.settings_slow = Duration::from_millis(slow);
            game.faults.switch_slow = Duration::from_millis(slow);
            game.faults.button_slow = Duration::from_millis(slow);
            let (result, heard) = run_with(&mut game, &order, &pieces, |_, _| Some(true));
            result.unwrap();
            assert_eq!(heard.steps.len(), 15);
            // Only what was not as it should be, before the first materials,
            // and never back again: the game sees to that.
            let switches = to_click(both);
            assert_eq!(game.clicks(), with_switches(&switches), "{both:?}");
            assert_eq!((game.next_tier, game.five_stars), (true, false));
            assert_eq!(heard.switched, turned(&switches));
        }
    }
}

/// Runs a game with a fault that keeps materials out: nothing was put in, no
/// key pressed on the screen, and it is still open. Says why, and what the
/// page heard of the switches.
fn ended_before_materials(game: &mut FakeGame, order: &[u64]) -> (Failure, Vec<(Clicked, bool)>) {
    let target = order[3];
    let before = (game.next_tier, game.five_stars);
    let (result, heard) = run_with(game, order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.changed, failed.leftover),
        (Changed::Nothing, Leftover::Nothing)
    );
    assert!(heard.steps.is_empty());
    assert_eq!((game.added_at, game.filled, game.presses), (None, false, 0));
    assert_eq!((game.open, game.left_at), (Some(target), None));
    // The page hears of each click, and that it did what it is for only where
    // it did.
    for (switch, was, is, should) in [
        (Clicked::NextTier, before.0, game.next_tier, true),
        (Clicked::FiveStars, before.1, game.five_stars, false),
    ] {
        let clicked = game.clicks().contains(&switch);
        assert_eq!(heard.switched.contains(&(switch, false)), clicked);
        assert!(clicked || is == was);
        assert!(!heard.switched.contains(&(switch, true)) || (clicked && is == should));
    }
    (failed.failure, heard.switched)
}

#[test]
fn a_list_at_five_star_materials_counts_once_the_setting_is_off() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.five_stars = true;
    (game.faults.other_stars, game.faults.stars_follow) = (true, true);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    assert_eq!(game.level(target), 20);
    assert_eq!(heard.switched, turned(&[Clicked::FiveStars]));
    // It stays where it is: the settings were put right all the same.
    for both in BOTH {
        let mut game = FakeGame::new(&order, 60);
        (game.next_tier, game.five_stars) = both;
        game.faults.other_stars = true;
        let (failure, switched) = ended_before_materials(&mut game, &order);
        assert_eq!(failure, Failure::OtherStars);
        assert_eq!(switched, turned(&to_click(both)));
        assert_eq!((game.next_tier, game.five_stars), (true, false));
        assert_eq!(game.settings, None);
    }
}

#[test]
fn settings_not_told_get_no_click() {
    type Fault = fn(&mut Faults);
    let order = guids(40);
    let shut: Fault = |faults| faults.settings_shut = true;
    let unread: Fault = |faults| faults.settings_unread = true;
    for both in BOTH {
        for fault in [shut, unread] {
            let mut game = FakeGame::new(&order, 60);
            (game.next_tier, game.five_stars) = both;
            fault(&mut game.faults);
            let (failure, switched) = ended_before_materials(&mut game, &order);
            assert_eq!(failure, Failure::SettingsUnread);
            assert_eq!(game.clicks(), [Clicked::Settings]);
            assert!(switched.is_empty());
        }
    }
}

#[test]
fn a_switch_that_does_not_turn_ends_it_at_its_first_click() {
    type Fault = fn(&mut Faults, Clicked);
    let order = guids(40);
    let dead: Fault = |faults, switch| faults.switch_dead = Some(switch);
    let asks: Fault = |faults, switch| faults.switch_asks = Some(switch);
    for both in BOTH {
        let switches = to_click(both);
        for (at, switch) in switches.iter().enumerate() {
            for fault in [dead, asks] {
                let mut game = FakeGame::new(&order, 60);
                (game.next_tier, game.five_stars) = both;
                fault(&mut game.faults, *switch);
                let (failure, switched) = ended_before_materials(&mut game, &order);
                let expected = match switch {
                    Clicked::NextTier => Failure::NotTurnedOn,
                    _ => Failure::NotTurnedOff,
                };
                assert_eq!(failure, expected);
                // The one before it turned, and the one after it is not
                // clicked.
                assert_eq!(
                    game.clicks(),
                    [&[Clicked::Settings], &switches[..=at]].concat()
                );
                let mut told = turned(&switches[..at]);
                told.push((*switch, false));
                assert_eq!(switched, told);
            }
        }
    }
}

#[test]
fn a_switch_that_turns_the_other_back_ends_it() {
    let order = guids(40);
    for both in [BOTH[1], BOTH[3]] {
        let mut game = FakeGame::new(&order, 60);
        (game.next_tier, game.five_stars) = both;
        game.faults.switch_undoes = true;
        let (result, _) = run_with(&mut game, &order, &[piece(order[3])], |_, _| Some(true));
        assert_eq!(result.unwrap_err().failure, Failure::NotTurnedOff);
        assert_eq!(
            game.clicks(),
            [&[Clicked::Settings], &to_click(both)[..]].concat()
        );
        assert_eq!(game.added_at, None);
    }
}

#[test]
fn settings_that_do_not_close_get_no_materials() {
    let order = guids(40);
    for both in BOTH {
        let mut game = FakeGame::new(&order, 60);
        (game.next_tier, game.five_stars) = both;
        game.faults.settings_stay = true;
        let (failure, switched) = ended_before_materials(&mut game, &order);
        let switches = to_click(both);
        assert_eq!(failure, Failure::SettingsOpen);
        assert_eq!(game.clicks(), with_switches(&switches));
        assert_eq!(switched, turned(&switches));
    }
}

#[test]
fn a_screen_lost_around_the_settings_gets_no_click() {
    use Failure::{NotShown, NotTurnedOff, NotTurnedOn, SettingsUnread};
    let order = guids(40);
    // After each look that no click comes right after: at the screen, at the
    // window, after each switch, and at the screen again.
    for (both, look, expected, clicks) in [
        (BOTH[0], 0, NotShown, 0),
        (BOTH[0], 1, NotShown, 0),
        (BOTH[0], 3, SettingsUnread, 1),
        (BOTH[0], 5, NotShown, 2),
        (BOTH[0], 6, NotShown, 2),
        (BOTH[1], 3, SettingsUnread, 1),
        (BOTH[1], 5, NotTurnedOff, 2),
        (BOTH[1], 7, NotShown, 3),
        (BOTH[1], 8, NotShown, 3),
        (BOTH[2], 3, SettingsUnread, 1),
        (BOTH[2], 5, NotTurnedOn, 2),
        (BOTH[2], 7, NotShown, 3),
        (BOTH[3], 3, SettingsUnread, 1),
        (BOTH[3], 5, NotTurnedOn, 2),
        (BOTH[3], 7, NotTurnedOff, 3),
        (BOTH[3], 9, NotShown, 4),
    ] {
        let mut game = FakeGame::new(&order, 60);
        (game.next_tier, game.five_stars) = both;
        game.faults.lost_after = Some(look);
        let (failure, _) = ended_before_materials(&mut game, &order);
        assert_eq!(
            (failure, game.clicked.len()),
            (expected, clicks),
            "{both:?} {look}"
        );
    }
}

#[test]
fn a_stop_or_a_mouse_moved_around_the_settings_ends_it_at_once() {
    let order = guids(40);
    for both in BOTH {
        let mut clean = FakeGame::new(&order, 60);
        (clean.next_tier, clean.five_stars) = both;
        let (result, _) = run_with(&mut clean, &order, &[piece(order[3])], |_, _| Some(true));
        result.unwrap();
        assert_eq!(clean.clicks(), with_switches(&to_click(both)));
        let millis = |at: Option<Duration>| u64::try_from(at.unwrap().as_millis()).unwrap();
        for at in (millis(clean.opened_at) + 10..=millis(clean.added_at)).step_by(10) {
            let at = Duration::from_millis(at);
            for moved in [false, true] {
                let mut game = FakeGame::new(&order, 60);
                (game.next_tier, game.five_stars) = both;
                if moved {
                    game.faults.moved_at = Some(at);
                } else {
                    game.bag.locks.faults.stop_at = Some(at);
                }
                let (failure, _) = ended_before_materials(&mut game, &order);
                assert_eq!(failure, Failure::Stopped(Stop::User), "{at:?}");
                // Clicked as without it until then, and not once more.
                let mut clicked = clean.clicked.clone();
                clicked.retain(|(_, when)| *when < at);
                assert_eq!(game.clicked, clicked, "{at:?}");
            }
        }
    }
}

#[test]
fn enhance_under_something_else_gets_no_press_and_the_screen_is_left() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.covered_filled = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Nothing)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    assert_eq!((game.presses, game.level(target)), (1, 4));
    // The rest of the screen was told, so Esc took the materials out again.
    assert_eq!((game.open, game.filled), (None, false));
}

#[test]
fn a_mouse_moved_while_the_screen_opens_stops_it() {
    let order = guids(40);
    let target = order[3];
    let mut clean = FakeGame::new(&order, 60);
    let (result, _) = run_with(&mut clean, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    let opened = clean.opened_at.expect("the screen was opened");
    let mut game = FakeGame::new(&order, 60);
    game.faults.moved_at = Some(opened + Duration::from_millis(100));
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    assert_eq!(result.unwrap_err().failure, Failure::Stopped(Stop::User));
    // The screen is open, and nothing was clicked on it.
    assert_eq!(
        (game.open, game.filled, game.presses),
        (Some(target), false, 0)
    );
    assert!(heard.steps.is_empty());
}

#[test]
fn a_mouse_moved_while_the_bag_shows_again_stops_it() {
    let order = guids(40);
    let (first, second) = (order[3], order[20]);
    let pieces = [piece(first), piece(second)];
    let mut clean = FakeGame::new(&order, 100);
    let (result, _) = run_with(&mut clean, &order, &pieces, |_, _| Some(true));
    result.unwrap();
    let left = clean.left_at.expect("the screen was left");
    let mut game = FakeGame::new(&order, 100);
    game.faults.moved_at = Some(left + Duration::from_millis(100));
    let (result, heard) = run_with(&mut game, &order, &pieces, |_, _| Some(true));
    assert_eq!(result.unwrap_err().failure, Failure::Stopped(Stop::User));
    // The second piece was not even looked for.
    assert_eq!((game.level(first), game.level(second)), (20, 0));
    assert_eq!((heard.found, game.open), (vec![first], None));
    assert_eq!(game.bag.locks.clicks, 2);
}

#[test]
fn a_mouse_moved_while_a_failed_run_leaves_the_screen_is_not_taken_for_the_bag() {
    let order = guids(40);
    let target = order[3];
    let mut clean = FakeGame::new(&order, 60);
    clean.faults.refused = Some(0);
    let (result, _) = run_with(&mut clean, &order, &[piece(target)], |_, _| Some(true));
    assert_eq!(result.unwrap_err().leftover, Leftover::Nothing);
    let left = clean.left_at.expect("the screen was left");
    let mut game = FakeGame::new(&order, 60);
    game.faults.refused = Some(0);
    game.faults.moved_at = Some(left + Duration::from_millis(100));
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    // The bag was not looked at any more: what Esc did is not known.
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoLevel, Leftover::Materials)
    );
}

#[test]
fn a_mouse_moved_after_the_key_of_enhance_stops_it_once_its_reply_is_read() {
    let order = guids(40);
    let target = order[3];
    let mut clean = FakeGame::new(&order, 60);
    let (result, _) = run_with(&mut clean, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    let pressed = clean.pressed_at.expect("\"Enhance\" was pressed");
    let mut game = FakeGame::new(&order, 60);
    game.faults.moved_at = Some(pressed + Duration::from_millis(100));
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    // The press took, and the page hears so: nothing is put in any more.
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Stopped(Stop::User), Leftover::Nothing)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    assert!(heard.asked.is_empty());
    assert_eq!((game.presses, game.open), (1, Some(target)));
}

#[test]
fn a_screen_esc_does_not_leave_says_materials_may_be_in() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.refused = Some(1);
    game.faults.held = true;
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoLevel, Leftover::Materials)
    );
    assert_eq!((game.open, game.filled), (Some(target), true));
}

#[test]
fn no_answer_from_the_page_leaves_the_screen() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| None);
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoVerdict, Leftover::Nothing)
    );
    assert_eq!(heard.asked, [(target, 4)]);
    assert_eq!(game.open, None);
}

#[test]
fn no_answer_from_the_page_on_a_screen_esc_does_not_leave_has_nothing_put_in() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.held = true;
    let (result, _) = run_with(&mut game, &order, &[piece(target)], |_, _| None);
    let failed = result.unwrap_err();
    // The press before the question used the materials up.
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoVerdict, Leftover::Nothing)
    );
    assert_eq!((game.open, game.filled), (Some(target), false));
}

#[test]
fn a_press_across_two_substats_is_asked_about_once() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.gain = 2 * SUBSTAT_EVERY;
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    assert_eq!(heard.steps, [8, 16, 20].map(|level| (target, level, 10)));
    assert_eq!(heard.asked, [8, 16].map(|level| (target, level)));
}

#[test]
fn a_level_from_before_a_press_read_late_is_not_its_reply() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    // Replies slower than more of them are waited for: the old one would
    // stand as the press's.
    game.delay = Duration::from_millis(800);
    game.faults.stale = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    result.unwrap();
    assert_eq!(
        heard.steps,
        [4, 8, 12, 16, 20].map(|level| (target, level, 10))
    );
    assert_eq!(heard.asked, [4, 8, 12, 16].map(|level| (target, level)));
}

#[test]
fn a_dialog_in_place_of_a_level_is_closed_and_the_screen_left() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.asks = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NoLevel, Leftover::Nothing)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    // Esc for the dialog, then for the screen: back in the bag, nothing put
    // in.
    assert_eq!((game.dialog, game.open, game.filled), (false, None, false));
}

#[test]
fn a_screen_not_known_with_materials_in_gets_neither_the_press_nor_esc() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    game.faults.lost_filled = Some(1);
    let (result, heard) = run_with(&mut game, &order, &[piece(target)], |_, _| Some(true));
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Materials)
    );
    assert_eq!(heard.steps, [(target, 4, 10)]);
    assert_eq!((game.presses, game.level(target)), (1, 4));
    assert_eq!((game.open, game.filled), (Some(target), true));
}

#[test]
fn a_screen_that_changed_while_the_page_was_asked_gets_no_click() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_asking(&mut game, &order, &[piece(target)], |game, _| {
        game.lost = true;
        Ok(Some(true))
    });
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::NotShown, Leftover::Nothing)
    );
    assert_eq!(heard.asked, [(target, 4)]);
    assert_eq!((game.presses, game.filled), (1, false));
    assert_eq!(game.open, Some(target));
}

#[test]
fn a_screen_that_changed_is_not_left_by_esc() {
    let order = guids(40);
    let (first, second) = (order[3], order[9]);
    let stopped = |game: &mut FakeGame, _| {
        game.lost = true;
        Ok(Some(false))
    };
    let mut game = FakeGame::new(&order, 60);
    let (result, _) = run_asking(&mut game, &order, &[piece(first)], stopped);
    // The only piece is done with: where the game is left is no failure.
    result.unwrap();
    assert_eq!((game.level(first), game.open), (4, Some(first)));
    // With a piece still to level it is one.
    let mut game = FakeGame::new(&order, 60);
    let pieces = [piece(first), piece(second)];
    let (result, heard) = run_asking(&mut game, &order, &pieces, stopped);
    assert_eq!(result.unwrap_err().failure, Failure::NotShown);
    assert_eq!((heard.found, game.open), (vec![first], Some(first)));
}

#[test]
fn a_stop_while_the_page_is_asked_sends_nothing_more() {
    let order = guids(40);
    let target = order[3];
    let mut game = FakeGame::new(&order, 60);
    let (result, heard) = run_asking(&mut game, &order, &[piece(target)], |game, _| {
        game.bag.locks.faults.stop_at = Some(game.bag.locks.now);
        game.pause(Duration::from_millis(30))?;
        Ok(Some(true))
    });
    let failed = result.unwrap_err();
    assert_eq!(
        (failed.failure, failed.leftover),
        (Failure::Stopped(Stop::User), Leftover::Nothing)
    );
    assert_eq!(heard.asked, [(target, 4)]);
    // Neither a click nor the key that leaves came after it.
    assert_eq!((game.presses, game.open), (1, Some(target)));
}

#[test]
fn pieces_used_up_leave_the_stock() {
    let mut stock = Stock {
        order: vec![9, 7, 5, 3],
        total: 10,
    };
    stock.without(&[7, 100, 3]);
    assert_eq!(stock.order, [9, 5]);
    assert_eq!(stock.total, 7);
}
