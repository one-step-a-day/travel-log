// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Levelling 5-star artifacts from the bag. Each piece is found as
//! [`lock`](super::lock) does it, by clicks on its lock that leave it as it
//! was, whose replies also tell that the bag has it picked, and found again
//! should a hint have to be closed after that; the key beside its "Enhance"
//! button opens the enhance screen, where one button puts materials in and the
//! same key, beside "Enhance" there, uses them. The game's reply names the
//! piece levelled and its level, and the pieces used up leave the bag beside
//! it, which moves the pieces after them: the next piece is found in the bag
//! as it is then. The page hears of each reply as soon as it is read. A reply
//! for another piece ends everything at once. Each time a piece crosses a
//! level that gives or raises a substat, the page says whether it is still
//! worth going on with.
//!
//! Materials are put in only by the button of the game's "Enhance to Next
//! Tier", which stops at the next such level: "Auto Add" in its place would
//! take a piece past the levels the page is asked at. And only with the list
//! beside it at a choice without 5-star materials, and with the game's setting
//! that lets 5-star artifacts be materials off: nothing else here keeps a
//! 5-star piece that is not locked from being used up, those still to level
//! among them. "Enhance to Next Tier" is turned on and that setting off here,
//! once a run and before the first materials, in the window of the screen's
//! settings button, and both stay so. Neither switch is clicked before both
//! settings are told, each by its own name with its switch beside it. Then only
//! one that is not as it should be is, and once at most, as a second click
//! could turn it back; the next waits for it to be told as it should be. The
//! list is never clicked. Each click is made only on what is told right before
//! it: the enhance screen with its button and list as said, or with either any
//! other way for the settings button, and that window for what is in it. Esc is
//! pressed only on the enhance screen or on a dialog.
//! The key does one thing in the bag, another on the enhance screen and others
//! elsewhere: it is pressed once on the bag told right before, and on the
//! enhance screen only after its button was clicked for that press, with the
//! words of "Enhance" told on theirs. Materials put in and not used are taken
//! out again by leaving the screen. A stop allows no more input: it leaves
//! them in, and after a press of "Enhance" its reply is still read, which
//! sends nothing. The result says what may be left.

use std::time::Duration;

use super::layout::{Bag, Enhance};
use super::lock::{self, Changed, Game, Key, STALE_WAIT, Stop, Target, Want};
use super::screen::{Settings, Shown, View};

/// The highest level of a 5-star artifact.
const TOP_LEVEL: u32 = 20;
/// A substat comes or grows at every multiple of this.
const SUBSTAT_EVERY: u32 = 4;
/// How far apart the looks for the enhance screen are. It takes a click once
/// it was told at two of them in a row, so it has shown for this long by
/// then, wherever between two looks it came up: taken to be longer than it
/// fades in for.
const LOOK_EVERY: Duration = Duration::from_millis(700);
/// Looks at most for the screen or the window of its settings to open, for a
/// switch there to turn, and for the screen to show again after a level.
const OPEN_LOOKS: usize = 5;
const SHOWN_AGAIN_LOOKS: usize = 10;
/// Times a piece is found in the bag at most: once more after a hint.
const PICKS: usize = 2;
/// For the button to put the materials in.
const FILL_WAIT: Duration = Duration::from_millis(500);
/// The pieces a press used up are told beside its level, as a rule before
/// it: this long for those told after.
const TRAIL_WAIT: Duration = Duration::from_millis(300);
/// For Esc to leave the screen, and how often it is pressed: once more for a
/// dialog over it.
const LEAVE_WAIT: Duration = Duration::from_millis(900);
const LEAVES: usize = 2;

/// A piece to level.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Piece {
    pub guid: u64,
    /// Its level now, from 0.
    pub level: u32,
    /// Whether the page is asked if it is still worth levelling. Not one made
    /// with a Sanctifying Elixir, whose substats are set.
    pub asked: bool,
}

/// A level the game confirmed.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Level {
    pub guid: u64,
    /// From 0.
    pub level: u32,
    /// The artifact as the export has it now.
    pub piece: String,
}

/// One press of "Enhance" the game took, for the page.
#[derive(Clone, Copy, Debug)]
pub struct Step<'a> {
    pub level: &'a Level,
    /// The weapons and artifacts it used up.
    pub used: usize,
    /// Whether the page has to say if the piece goes on.
    pub ask: bool,
}

/// What the page hears while pieces are levelled.
#[derive(Clone, Copy, Debug)]
pub enum Told<'a> {
    /// The piece being found.
    Finding(u64),
    /// The switch of "Enhance to Next Tier" was clicked, and whether it is
    /// told to be on since.
    NextTier {
        on: bool,
    },
    /// The same for the setting that lets 5-star artifacts be materials, told
    /// to be off.
    FiveStars {
        off: bool,
    },
    Step(Step<'a>),
}

/// The bag's list as the account has it: its 5-star artifacts from the
/// highest guid down, and how many artifacts there are in all.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Stock {
    pub order: Vec<u64>,
    pub total: usize,
}

impl Stock {
    fn without(&mut self, gone: &[u64]) {
        self.order.retain(|guid| !gone.contains(guid));
        self.total = self.total.saturating_sub(gone.len());
    }
}

/// The game as levelling sees it.
pub trait Enhancing: Game {
    /// The next level the game confirms within `wait`.
    fn next_level(&mut self, wait: Duration) -> Result<Option<Level>, Stop>;
    /// The same once the job is stopped: reading sends nothing.
    fn late_level(&mut self, wait: Duration) -> Option<Level>;
    /// The weapons and artifacts that left the bag since this was last asked.
    fn removed(&mut self) -> Vec<u64>;
    fn view(&mut self, screen: &Enhance) -> Result<View, Stop>;
    /// Whether one look shows the screen as [`View::Staged`] with the words
    /// of "Enhance" on its button.
    fn ready(&mut self, screen: &Enhance) -> Result<bool, Stop>;
    /// How the window of the screen's settings shows its two for the
    /// materials: none unless both are told.
    fn settings(&mut self, screen: &Enhance) -> Result<Option<Settings>, Stop>;
    /// [`Game::press`] for the keys of levelling: into the enhance screen, on
    /// it and out of it, where the game is taken to leave the mouse alone. It
    /// stays counted from where it was before the key, so that a move while
    /// the game answers stops everything like any other.
    fn press_watched(&mut self, key: Key) -> Result<(), Stop>;
}

/// Why levelling stopped.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Failure {
    Stopped(Stop),
    /// The piece was not found in the bag, or its lock not left as it was.
    Bag(lock::Failure),
    /// The enhance screen did not open, did not show again after a level,
    /// was another screen when looked at before a click, or did not show the
    /// words of "Enhance" when that was to be used.
    NotShown,
    /// The enhance screen's button is not that of "Enhance to Next Tier".
    Unstaged,
    /// The enhance screen's list of materials is not told to be at a choice
    /// without 5-star ones.
    OtherStars,
    /// The window of the settings did not open, or one of its two for the
    /// materials was not made out in it.
    SettingsUnread,
    /// "Enhance to Next Tier" was off, and is not told to be on after the click
    /// on its switch.
    NotTurnedOn,
    /// The setting that lets 5-star artifacts be materials was on, and is not
    /// told to be off after the click on its switch.
    NotTurnedOff,
    /// The window of the settings did not close.
    SettingsOpen,
    /// No level came after "Enhance": out of materials or Mora, most likely.
    NoLevel,
    /// The game levelled another artifact.
    Other(u64),
    /// The page did not say whether to go on.
    NoVerdict,
}

/// What a run that ends early may leave on the enhance screen.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Leftover {
    Nothing,
    /// Materials put in and not used, the screen still open.
    Materials,
    /// "Enhance" pressed and no reply to it read: it may have used them all
    /// the same.
    Press,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Failed {
    pub failure: Failure,
    /// The lock or star that may not be as it was.
    pub changed: Changed,
    pub leftover: Leftover,
}

impl Failed {
    fn new(failure: Failure, leftover: Leftover) -> Self {
        Self {
            failure,
            changed: Changed::Nothing,
            leftover,
        }
    }
}

impl From<Stop> for Failed {
    fn from(stop: Stop) -> Self {
        Self::new(Failure::Stopped(stop), Leftover::Nothing)
    }
}

impl From<lock::Failed> for Failed {
    fn from(failed: lock::Failed) -> Self {
        Self {
            failure: match failed.failure {
                lock::Failure::Stopped(stop) => Failure::Stopped(stop),
                failure => Failure::Bag(failure),
            },
            changed: failed.changed,
            leftover: Leftover::Nothing,
        }
    }
}

/// A stop while materials are in.
fn put_in(stop: Stop) -> Failed {
    Failed::new(Failure::Stopped(stop), Leftover::Materials)
}

/// Levels each piece in turn, as far as the page lets it go. `tell` hears the
/// piece being found and each press the game took; `verdict` answers, for a
/// press that asks, whether the piece goes on: none ends everything.
pub fn run<G: Enhancing>(
    game: &mut G,
    bag: &Bag,
    screen: &Enhance,
    mut stock: Stock,
    pieces: &[Piece],
    mut tell: impl FnMut(Told),
    mut verdict: impl FnMut(&mut G, u64) -> Result<Option<bool>, Stop>,
) -> Result<(), Failed> {
    let pieces: Vec<Piece> = pieces
        .iter()
        .copied()
        .filter(|piece| piece.level < TOP_LEVEL)
        .collect();
    for (index, piece) in pieces.iter().enumerate() {
        tell(Told::Finding(piece.guid));
        pick(game, bag, &stock, piece.guid)?;
        if index == 0 {
            // The button changes with one setting and the list may with the
            // other: they count once both are set.
            open(
                game,
                screen,
                &[View::Staged, View::Unstaged, View::OtherStars],
            )?;
            set_up(game, screen, &mut tell)?;
        } else {
            open(game, screen, &[View::Staged])?;
        }
        let top = level_up(game, screen, *piece, &mut stock, &mut tell, &mut verdict)?;
        // Back to the bag, for the next piece or the user. After the last
        // piece all is done: what ends this only leaves the game where it is.
        let back = back(game, screen, top);
        if index + 1 < pieces.len() {
            back?;
        }
    }
    Ok(())
}

/// Looks at the enhance screen every so often, `looks` times at most, until
/// it shows as one of `wanted` twice in a row: once could be a screen still
/// fading in, which takes no click. Says what it showed last when it does not.
/// Nothing is sent meanwhile.
fn await_view(
    game: &mut impl Enhancing,
    screen: &Enhance,
    wanted: &[View],
    looks: usize,
) -> Result<Result<(), View>, Stop> {
    let mut seen = View::Other;
    for _ in 0..looks {
        game.pause(LOOK_EVERY)?;
        let before = seen;
        seen = game.view(screen)?;
        if wanted.contains(&seen) && wanted.contains(&before) {
            return Ok(Ok(()));
        }
    }
    Ok(Err(seen))
}

/// Why a screen seen as `seen` gets no click.
fn not_staged(seen: View) -> Failed {
    let failure = match seen {
        View::Unstaged => Failure::Unstaged,
        View::OtherStars => Failure::OtherStars,
        _ => Failure::NotShown,
    };
    Failed::new(failure, Leftover::Nothing)
}

/// The screen looked at once more right before a click or Esc: it may have
/// changed since it was told, the page taking its time to answer.
fn still_staged(game: &mut impl Enhancing, screen: &Enhance) -> Result<(), Failed> {
    match game.view(screen)? {
        View::Staged => Ok(()),
        seen => Err(not_staged(seen)),
    }
}

/// Picks `guid` in the bag, its lock and star left as they were: the replies
/// to the clicks on its lock tell that the bag has it picked. The hint the
/// last of them may bring up is closed, by clicks that go through one slow to
/// close, to the cell under it, which picks another piece: after them the
/// piece is found again. A hint that a click on its lock brings up while it is
/// found again is closed, and the search goes on; one after the last click of
/// that search ends it, as does one that stays or a look for it that fails.
fn pick(game: &mut impl Enhancing, bag: &Bag, stock: &Stock, guid: u64) -> Result<(), Failed> {
    let failed = |failure| Failed::new(Failure::Bag(failure), Leftover::Nothing);
    let target = Target {
        guid,
        want: Want::Select,
    };
    for _ in 0..PICKS {
        lock::set(game, bag, &stock.order, stock.total, &[target], |_| {})?;
        if !lock::settle_hint(game)? {
            return Ok(());
        }
        if game.hint()?.is_some() {
            tracing::info!("in-game actions stop: a hint is still seen after the piece was found");
            return Err(failed(lock::Failure::UnknownScreen));
        }
    }
    tracing::info!("in-game actions stop: a hint came up again after the piece was found again");
    Err(failed(lock::Failure::Covered))
}

/// Opens the enhance screen of the piece picked in the bag, by one press of
/// the key: the screen may take its time, and on it the key is "Enhance".
/// Where it does not show as one of `wanted` it is left open as it is, for the
/// user to see to it there. The key is pressed on nothing but the bag's
/// artifacts with no hint over them, both told right before it.
fn open(game: &mut impl Enhancing, screen: &Enhance, wanted: &[View]) -> Result<(), Failed> {
    if lock::recognise(game)?.shown != Shown::Artifacts {
        return Err(Failed::new(
            Failure::Bag(lock::Failure::UnknownScreen),
            Leftover::Nothing,
        ));
    }
    // One may have come up since it was last looked for. It is left open:
    // closing it could pick another piece, as in `pick`.
    if game.hint()?.is_some() {
        tracing::info!("in-game actions stop: a hint is open where the key would be pressed");
        return Err(Failed::new(
            Failure::Bag(lock::Failure::Covered),
            Leftover::Nothing,
        ));
    }
    game.press_watched(Key::Open)?;
    await_view(game, screen, wanted, OPEN_LOOKS)?.map_err(not_staged)
}

/// Turns the game's "Enhance to Next Tier" on and its setting that lets 5-star
/// artifacts be materials off, where they are not, in the window that the
/// settings button opens, and closes that. Anything not told as it should be
/// ends it, with no materials put in and the game left as it is.
fn set_up(
    game: &mut impl Enhancing,
    screen: &Enhance,
    tell: &mut impl FnMut(Told),
) -> Result<(), Failed> {
    let ended = |failure| Failed::new(failure, Leftover::Nothing);
    match game.view(screen)? {
        View::Staged | View::Unstaged | View::OtherStars => {}
        seen => return Err(not_staged(seen)),
    }
    game.click(screen.settings)?;
    let mut seen =
        await_settings(game, screen, |_| true)?.ok_or_else(|| ended(Failure::SettingsUnread))?;
    if !seen.next_tier {
        game.click(screen.next_tier.switch)?;
        tell(Told::NextTier { on: false });
        seen = await_settings(game, screen, |seen| seen.next_tier)?
            .ok_or_else(|| ended(Failure::NotTurnedOn))?;
        tell(Told::NextTier { on: true });
    }
    if seen.five_stars {
        game.click(screen.five_stars.switch)?;
        tell(Told::FiveStars { off: false });
        await_settings(game, screen, |seen| seen.next_tier && !seen.five_stars)?
            .ok_or_else(|| ended(Failure::NotTurnedOff))?;
        tell(Told::FiveStars { off: true });
    }
    game.click(screen.settings_close)?;
    await_view(game, screen, &[View::Staged], OPEN_LOOKS)?.map_err(|seen| match seen {
        View::Settings => ended(Failure::SettingsOpen),
        seen => not_staged(seen),
    })
}

/// Looks at those settings until they are told the same way, one that is
/// `wanted`, twice in a row, as [`await_view`] does; none when they never are.
fn await_settings(
    game: &mut impl Enhancing,
    screen: &Enhance,
    wanted: impl Fn(Settings) -> bool,
) -> Result<Option<Settings>, Stop> {
    let mut seen = None;
    for _ in 0..OPEN_LOOKS {
        game.pause(LOOK_EVERY)?;
        let before = seen;
        seen = game.settings(screen)?;
        if seen == before && seen.is_some_and(&wanted) {
            return Ok(seen);
        }
    }
    Ok(None)
}

/// Leaves the enhance screen for the bag: of a piece that reached its `top`
/// level, once the screen shows it there.
fn back(game: &mut impl Enhancing, screen: &Enhance, top: bool) -> Result<(), Failed> {
    if top {
        settle(game, screen, View::Maxed)?;
    } else {
        still_staged(game, screen)?;
    }
    game.press_watched(Key::Back)?;
    game.pause(LEAVE_WAIT)?;
    Ok(())
}

/// Presses Esc until the bag shows again, which takes out what was put in.
/// Only on the enhance screen or a dialog: on a screen not known Esc could
/// close the bag, or what the user opened. Says whether the bag shows.
fn leave(game: &mut impl Enhancing, screen: &Enhance) -> Result<bool, Stop> {
    for _ in 0..LEAVES {
        if matches!(game.view(screen)?, View::Settings | View::Other) {
            break;
        }
        game.press_watched(Key::Back)?;
        game.pause(LEAVE_WAIT)?;
        if lock::recognise(game)?.shown == Shown::Artifacts {
            return Ok(true);
        }
    }
    Ok(false)
}

/// The failure of a run that ends by itself with materials perhaps put in:
/// the screen is left first, so that none stay in.
fn left(game: &mut impl Enhancing, screen: &Enhance, failure: Failure) -> Failed {
    let gone = leave(game, screen).unwrap_or(false);
    let leftover = if gone {
        Leftover::Nothing
    } else {
        Leftover::Materials
    };
    Failed::new(failure, leftover)
}

/// Uses the materials put in. How "Enhance" is set off is said here alone:
/// by the key beside it, the one that opened the screen. [`Enhancing::ready`]
/// tells the button first. The mouse stays where the click that put them in
/// left it.
fn use_materials(game: &mut impl Enhancing) -> Result<(), Stop> {
    game.press_watched(Key::Open)
}

/// The next level told within `wait`, read on after a stop, which is kept in
/// `stop`.
fn read(game: &mut impl Enhancing, wait: Duration, stop: &mut Option<Stop>) -> Option<Level> {
    if stop.is_none() {
        match game.next_level(wait) {
            Ok(level) => return level,
            Err(seen) => *stop = Some(seen),
        }
    }
    game.late_level(wait)
}

/// The reply to a press of "Enhance": the last level told for the piece, or
/// the first for another, with the stop that came while it was waited for. A
/// stop does not end the reading: the press may have taken all the same.
fn reply_to(game: &mut impl Enhancing, guid: u64) -> (Option<Level>, Option<Stop>) {
    let mut stop = None;
    let Some(mut reply) = read(game, lock::REPLY_WAIT, &mut stop) else {
        return (None, stop);
    };
    while reply.guid == guid
        && let Some(more) = read(game, TRAIL_WAIT, &mut stop)
    {
        reply = more;
    }
    (Some(reply), stop)
}

/// Puts materials in and uses them, press after press, until the piece is at
/// its highest level or the page stops it. Says whether it is at its highest.
fn level_up<G: Enhancing>(
    game: &mut G,
    screen: &Enhance,
    piece: Piece,
    stock: &mut Stock,
    tell: &mut impl FnMut(Told),
    verdict: &mut impl FnMut(&mut G, u64) -> Result<Option<bool>, Stop>,
) -> Result<bool, Failed> {
    let mut level = piece.level;
    loop {
        still_staged(game, screen)?;
        game.click(screen.quick_add)?;
        game.pause(FILL_WAIT).map_err(put_in)?;
        // A level from before the press, read late, would pass for its reply.
        while game.next_level(STALE_WAIT).map_err(put_in)?.is_some() {}
        // "Enhance" is used on the screen the materials went into and no
        // other, and only with its own words where it is.
        if !game.ready(screen).map_err(put_in)? {
            return Err(left(game, screen, Failure::NotShown));
        }
        use_materials(game).map_err(put_in)?;
        let (reply, stop) = reply_to(game, piece.guid);
        let Some(reply) = reply else {
            return Err(match stop {
                Some(stop) => Failed::new(Failure::Stopped(stop), Leftover::Press),
                None => left(game, screen, Failure::NoLevel),
            });
        };
        // The press took: nothing is put in any more, and the page hears of
        // it whatever comes next.
        let gone = game.removed();
        stock.without(&gone);
        let own = reply.guid == piece.guid;
        let top = reply.level >= TOP_LEVEL;
        let crossed = reply.level / SUBSTAT_EVERY > level / SUBSTAT_EVERY;
        let ask = own && piece.asked && crossed && !top && stop.is_none();
        tell(Told::Step(Step {
            level: &reply,
            used: gone.len(),
            ask,
        }));
        if !own {
            return Err(Failed::new(Failure::Other(reply.guid), Leftover::Nothing));
        }
        if top {
            return Ok(true);
        }
        if let Some(stop) = stop {
            return Err(stop.into());
        }
        level = reply.level;
        settle(game, screen, View::Staged)?;
        if ask {
            match verdict(game, piece.guid)? {
                Some(true) => {}
                Some(false) => return Ok(false),
                None => {
                    // The last press took: nothing is put in, wherever Esc
                    // gets from here.
                    let _ = leave(game, screen);
                    return Err(Failed::new(Failure::NoVerdict, Leftover::Nothing));
                }
            }
        }
    }
}

/// Waits for the enhance screen to show as `wanted` after a level. Nothing is
/// clicked meanwhile: a screen that stays another ends it.
fn settle(game: &mut impl Enhancing, screen: &Enhance, wanted: View) -> Result<(), Failed> {
    await_view(game, screen, &[wanted], SHOWN_AGAIN_LOOKS)?
        .map_err(|_| Failed::new(Failure::NotShown, Leftover::Nothing))
}

#[cfg(test)]
mod tests;
