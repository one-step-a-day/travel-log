// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Actions in the game by simulated input: locking and starring artifacts,
//! putting artifacts on a character, and levelling artifacts.
//! Every input is checked: one the server answers waits for the reply that
//! auto sync reads, one it does not answer is made only once the screen is
//! recognised. While the screen an action starts on is not recognised, only
//! Esc (and the character screen's key, to put artifacts on) is pressed, to
//! get back to one that is. The input goes only into the game's window while
//! it is in front, and stops for good when the user moves the mouse or
//! presses the right button or Esc. The game runs elevated, so the app has to
//! as well (see `elevation`).

mod enhance;
mod equip;
#[cfg(test)]
mod fake_locks;
mod layout;
mod lock;
mod screen;
mod shape;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::capture::service::{Ask, AutoSync, GAME_PROCESSES, GameEvent, Phase};
use crate::win::input::{self, GameWindow};
use enhance::{Enhancing, Leftover, Level, Stock, Told};
use equip::{Fitting, Listed, Outfit, Piece};
use layout::{Bag, Enhance, Wardrobe};
use lock::{Changed, Failed, Failure, Game, Key, Reply, Stop, Stopped, Target, Want};
use screen::{EnhanceScores, Hint, Panels, Screen, Settings, Shapes, Shown, View};

/// Progress: a guid done, as text (guids pass 2^53).
const DONE_EVENT: &str = "ingame://done";
/// The end, `null` when all went well.
const FINISHED_EVENT: &str = "ingame://finished";
/// The same for putting artifacts on.
const EQUIP_DONE_EVENT: &str = "ingame://equip-done";
const EQUIP_FINISHED_EVENT: &str = "ingame://equip-finished";
/// Levelling: the piece being found, by guid; each press the game took; and
/// the end.
const ENHANCE_NOW_EVENT: &str = "ingame://enhance-now";
const ENHANCE_STEP_EVENT: &str = "ingame://enhance-step";
const ENHANCE_FINISHED_EVENT: &str = "ingame://enhance-finished";
/// How long the page gets to say whether a piece goes on: it works that out
/// from the piece's new substats.
const VERDICT_WAIT: Duration = Duration::from_secs(60);
/// For auto sync to answer a question about the account as it reads it: it
/// may be at an export, which takes a while.
const ASK_WAIT: Duration = Duration::from_secs(5);
/// For the game to come to the front, or the user to switch to it.
const FRONT_WAIT: Duration = Duration::from_secs(15);
/// How long a finished run waits for auto sync to store its changes; the
/// export alone may take up to 20 s.
const SAVE_WAIT: Duration = Duration::from_secs(30);
/// For the game to take the focus, and the user's hand to leave the mouse
/// after the click that started it.
const SETTLE: Duration = Duration::from_millis(1200);
/// How long a press lasts: the game misses one shorter than a frame.
const HOLD: Duration = Duration::from_millis(40);
/// From the mouse arriving to the press.
const HOVER: Duration = Duration::from_millis(40);
/// How often a wait looks at the stop keys.
const TICK: Duration = Duration::from_millis(30);
/// Between wheel notches: the game takes every one however fast they come,
/// and a gap lets a stop come through between them.
const WHEEL_GAP: Duration = Duration::from_millis(2);
/// How far the mouse may be from where it was put: absolute coordinates
/// round.
const CURSOR_SLACK: i32 = 2;
/// For the mouse to get where it was sent.
const ARRIVE_WAIT: Duration = Duration::from_millis(250);
/// Moves a drag makes on its way: the game follows a moving press.
const DRAG_STEPS: u32 = 8;

fn near((x, y): (i32, i32), (at_x, at_y): (i32, i32)) -> bool {
    (x - at_x).abs() <= CURSOR_SLACK && (y - at_y).abs() <= CURSOR_SLACK
}

/// The job running, which [`ingame_cancel`] stops.
#[derive(Default)]
pub struct Running(Mutex<Option<Arc<AtomicBool>>>);

/// Where the page's answers go while artifacts are levelled: a piece's guid,
/// and whether it goes on.
#[derive(Default)]
pub struct Verdicts(Mutex<Option<Sender<(u64, bool)>>>);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LockTarget {
    guid: String,
    lock: Option<bool>,
    /// The star it should end with, whatever `lock` says; with neither, the
    /// artifact is only selected.
    star: Option<bool>,
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum IngameError {
    /// The app does not run elevated.
    NotElevated,
    /// Auto sync is not reading this account in the game.
    NotReading,
    /// Another job runs.
    Busy,
    /// So many of the pieces that have to be locked first are not known to
    /// be, as the game is read now.
    Unlocked(usize),
    /// So many of the pieces to level are not in the bag as it is read now.
    NotRead(usize),
    Invalid(String),
}

/// How a job ended, for the page.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Finished {
    /// `null` when every target is done.
    failure: Option<&'static str>,
    /// Whether a lock or a star may be left changed.
    unsure: bool,
    /// The weapon or artifact it is of, as text; `null` when not known.
    changed: Option<String>,
    /// Whether that had a star, which may be gone.
    star: bool,
}

impl Finished {
    fn new(failed: Option<(&'static str, Changed)>) -> Self {
        let changed = failed.map_or(Changed::Nothing, |(_, changed)| changed);
        Self {
            failure: failed.map(|(failure, _)| failure),
            unsure: changed != Changed::Nothing,
            changed: match changed {
                Changed::Known(guid) | Changed::Star(guid) => Some(guid.to_string()),
                Changed::Nothing | Changed::Unknown => None,
            },
            star: matches!(changed, Changed::Star(_)),
        }
    }
}

fn parse_guid(text: &str) -> Result<u64, IngameError> {
    text.parse()
        .map_err(|_| IngameError::Invalid("not a guid".to_owned()))
}

/// Sets the lock or the star of each 5-star target in the game's bag. `order` is the
/// account's 5-star artifacts from the highest guid down, `total` all its
/// artifacts. Returns once the job runs; it reports by events.
#[tauri::command]
pub fn ingame_lock(
    app: AppHandle,
    sync: State<'_, AutoSync>,
    running: State<'_, Running>,
    uid: u32,
    order: Vec<String>,
    total: usize,
    targets: Vec<LockTarget>,
) -> Result<(), IngameError> {
    check_ready(&sync, uid)?;
    let order = order
        .iter()
        .map(|guid| parse_guid(guid))
        .collect::<Result<Vec<_>, _>>()?;
    let targets = targets
        .iter()
        .map(|target| {
            Ok(Target {
                guid: parse_guid(&target.guid)?,
                want: match (target.star, target.lock) {
                    (Some(star), _) => Want::Star(star),
                    (None, Some(lock)) => Want::Lock(lock),
                    (None, None) => Want::Select,
                },
            })
        })
        .collect::<Result<Vec<_>, IngameError>>()?;
    let cancel = claim(&running)?;
    let events = sync.watch_game();
    let handle = app.clone();
    std::thread::Builder::new()
        .name("moongazer-ingame".to_owned())
        .spawn(move || {
            let result = run_lock(&app, &events, &cancel, &order, total, &targets);
            tracing::info!(
                targets = targets.len(),
                failure = result
                    .as_ref()
                    .err()
                    .map_or("", |failed| failure_kind(&failed.failure)),
                "the in-game locking ended"
            );
            // An artifact located is there to be seen in the game.
            if result.is_err() || targets.iter().any(|target| target.want != Want::Select) {
                crate::background::show_main(&app);
            }
            // The run ends once its changes are in Moongazer's data, not
            // only in the game's.
            app.state::<AutoSync>().save_changes(SAVE_WAIT);
            let finished = Finished::new(
                result
                    .err()
                    .map(|failed| (failure_kind(&failed.failure), failed.changed)),
            );
            release(&app);
            let _ = app.emit(FINISHED_EVENT, finished);
        })
        .map_err(|err| {
            release(&handle);
            IngameError::Invalid(err.to_string())
        })?;
    Ok(())
}

/// The app elevated and auto sync reading this account in the game.
fn check_ready(sync: &AutoSync, uid: u32) -> Result<(), IngameError> {
    if !crate::win::grant::elevated() {
        return Err(IngameError::NotElevated);
    }
    let status = sync.status();
    let reading = status.phase == Phase::Connected
        && status.entered
        && status.account.as_ref().and_then(|account| account.uid) == Some(uid);
    if reading {
        Ok(())
    } else {
        Err(IngameError::NotReading)
    }
}

/// Takes the one job slot, or says another job has it.
fn claim(running: &Running) -> Result<Arc<AtomicBool>, IngameError> {
    let mut slot = running.0.lock().unwrap_or_else(|e| e.into_inner());
    if slot.is_some() {
        return Err(IngameError::Busy);
    }
    let cancel = Arc::new(AtomicBool::new(false));
    *slot = Some(cancel.clone());
    Ok(cancel)
}

fn release(app: &AppHandle) {
    *app.state::<Running>()
        .0
        .lock()
        .unwrap_or_else(|e| e.into_inner()) = None;
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListedPiece {
    guid: String,
    group: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EquipPiece {
    guid: String,
    slot: usize,
    list: Vec<ListedPiece>,
}

/// The pieces (at most one a slot, flower to circlet as 0 to 4, each with
/// its slot's pieces as the list shows them by level) to put on the
/// character that wields `weapon`. The grid is filtered by `element` (none
/// for the Traveler) and `weapon_type`, as the filter lists them, and should
/// show the character on card `card` of `cards`.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EquipOutfit {
    weapon: String,
    element: Option<usize>,
    weapon_type: usize,
    card: usize,
    cards: usize,
    pieces: Vec<EquipPiece>,
}

fn parse_outfit(outfit: &EquipOutfit, wardrobe: &Wardrobe) -> Result<Outfit, IngameError> {
    let pieces = outfit
        .pieces
        .iter()
        .map(|piece| {
            let list = piece
                .list
                .iter()
                .map(|listed| {
                    Ok(Listed {
                        guid: parse_guid(&listed.guid)?,
                        group: listed.group,
                    })
                })
                .collect::<Result<Vec<_>, IngameError>>()?;
            Ok(Piece {
                guid: parse_guid(&piece.guid)?,
                slot: piece.slot,
                list,
            })
        })
        .collect::<Result<Vec<_>, IngameError>>()?;
    let mut taken = [false; 5];
    let fits = outfit
        .element
        .is_none_or(|element| element < wardrobe.elements.len())
        && outfit.weapon_type < wardrobe.weapon_types.len()
        && pieces.iter().all(|piece| {
            piece.slot < taken.len() && !std::mem::replace(&mut taken[piece.slot], true)
        });
    if !fits {
        return Err(IngameError::Invalid("not an outfit".to_owned()));
    }
    Ok(Outfit {
        weapon: parse_guid(&outfit.weapon)?,
        element: outfit.element,
        weapon_type: outfit.weapon_type,
        card: outfit.card,
        cards: outfit.cards,
        pieces,
    })
}

/// Puts each outfit on its character in the game, in turn. Returns once the
/// job runs; it reports by events.
#[tauri::command]
pub fn ingame_equip(
    app: AppHandle,
    sync: State<'_, AutoSync>,
    running: State<'_, Running>,
    uid: u32,
    outfits: Vec<EquipOutfit>,
) -> Result<(), IngameError> {
    check_ready(&sync, uid)?;
    let wardrobe = Wardrobe::SIXTEEN_NINE;
    let outfits = outfits
        .iter()
        .map(|outfit| parse_outfit(outfit, &wardrobe))
        .collect::<Result<Vec<_>, IngameError>>()?;
    if outfits.is_empty() {
        return Err(IngameError::Invalid("no outfit".to_owned()));
    }
    let cancel = claim(&running)?;
    let events = sync.watch_game();
    let handle = app.clone();
    std::thread::Builder::new()
        .name("moongazer-ingame".to_owned())
        .spawn(move || {
            let result = run_equip(&app, &events, &cancel, &outfits);
            tracing::info!(
                outfits = outfits.len(),
                pieces = outfits
                    .iter()
                    .map(|outfit| outfit.pieces.len())
                    .sum::<usize>(),
                failure = result
                    .as_ref()
                    .err()
                    .map_or("", |failed| equip_failure_kind(&failed.failure)),
                "putting artifacts on in the game ended"
            );
            crate::background::show_main(&app);
            app.state::<AutoSync>().save_changes(SAVE_WAIT);
            let finished = Finished::new(
                result
                    .err()
                    .map(|failed| (equip_failure_kind(&failed.failure), failed.changed)),
            );
            release(&app);
            let _ = app.emit(EQUIP_FINISHED_EVENT, finished);
        })
        .map_err(|err| {
            release(&handle);
            IngameError::Invalid(err.to_string())
        })?;
    Ok(())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnhancePiece {
    guid: String,
    /// Its level now, from 0.
    level: u32,
    /// Whether the page says, substat by substat, if it goes on.
    asked: bool,
}

/// The pieces to level, in turn, with `order` and `total` as for
/// [`ingame_lock`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnhanceJob {
    order: Vec<String>,
    total: usize,
    pieces: Vec<EnhancePiece>,
    /// The artifacts below 5 stars the page wants kept and found locked: the
    /// game puts in as material what is not locked. Its 5-star ones are kept
    /// out by the list's choice and a setting of the game, see [`enhance`].
    kept: Vec<String>,
}

/// A press of "Enhance" the game took, for the page.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct EnhanceStep<'a> {
    guid: String,
    level: u32,
    /// The artifact as the export has it now, as JSON.
    piece: &'a str,
    /// The weapons and artifacts it used up.
    used: usize,
    /// Whether [`ingame_enhance_verdict`] has to answer.
    ask: bool,
}

/// How levelling ended, for the page.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct EnhanceFinished {
    #[serde(flatten)]
    finished: Finished,
    /// Whether materials may be put in and not used, the enhance screen open.
    pending: bool,
    /// Whether the last press of "Enhance" got no reply read, and may have
    /// used the materials all the same.
    unread: bool,
    /// The artifact the game levelled in place of the one meant, as text.
    other: Option<String>,
    #[serde(flatten)]
    switched: Switched,
}

/// The game's settings for the materials whose switch was clicked, each with
/// whether it is told to be as it should since; none without that click.
#[derive(Clone, Copy, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct Switched {
    /// "Enhance to Next Tier".
    next_tier_on: Option<bool>,
    /// The one that lets 5-star artifacts be materials.
    five_stars_off: Option<bool>,
}

/// Levels each 5-star piece of the job in the game, as far as the page lets it
/// go. Returns once the job runs; it reports by events, and
/// [`ingame_enhance_verdict`] answers those that ask. Off the main thread: it
/// waits for auto sync to say what is locked.
#[tauri::command(async)]
pub fn ingame_enhance(
    app: AppHandle,
    sync: State<'_, AutoSync>,
    running: State<'_, Running>,
    verdicts: State<'_, Verdicts>,
    uid: u32,
    job: EnhanceJob,
) -> Result<(), IngameError> {
    check_ready(&sync, uid)?;
    let total = job.total;
    let order = job
        .order
        .iter()
        .map(|guid| parse_guid(guid))
        .collect::<Result<Vec<_>, _>>()?;
    let pieces = job
        .pieces
        .iter()
        .map(|piece| {
            Ok(enhance::Piece {
                guid: parse_guid(&piece.guid)?,
                level: piece.level,
                asked: piece.asked,
            })
        })
        .collect::<Result<Vec<_>, IngameError>>()?;
    if pieces.is_empty() {
        return Err(IngameError::Invalid("no piece".to_owned()));
    }
    let kept = job
        .kept
        .iter()
        .map(|guid| parse_guid(guid))
        .collect::<Result<Vec<_>, _>>()?;
    // Before auto sync is asked, which may take seconds: a stop meanwhile
    // counts.
    let cancel = claim(&running)?;
    // The page goes by a snapshot: a piece unlocked in the game since would
    // be put in, and so might one auto sync has not read; one to level may be
    // gone.
    let guids = pieces.iter().map(|piece| piece.guid).collect();
    none_of(&sync, Ask::Unread, guids, IngameError::NotRead)
        .and_then(|()| none_of(&sync, Ask::Unlocked, kept, IngameError::Unlocked))
        .inspect_err(|_| release(&app))?;
    let (answer, answers) = mpsc::channel();
    *verdicts.0.lock().unwrap_or_else(|e| e.into_inner()) = Some(answer);
    let events = sync.watch_game();
    let handle = app.clone();
    std::thread::Builder::new()
        .name("moongazer-ingame".to_owned())
        .spawn(move || {
            let stock = Stock { order, total };
            let mut switched = Switched::default();
            let result = run_enhance(
                &app,
                &events,
                &cancel,
                &answers,
                stock,
                &pieces,
                &mut switched,
            );
            tracing::info!(
                pieces = pieces.len(),
                failure = result
                    .as_ref()
                    .err()
                    .map_or("", |failed| enhance_failure_kind(&failed.failure)),
                switched = ?switched,
                "levelling artifacts in the game ended"
            );
            crate::background::show_main(&app);
            app.state::<AutoSync>().save_changes(SAVE_WAIT);
            let failed = result.err();
            let leftover = failed.as_ref().map(|failed| failed.leftover);
            let finished = EnhanceFinished {
                pending: leftover == Some(Leftover::Materials),
                unread: leftover == Some(Leftover::Press),
                other: failed.as_ref().and_then(|failed| match failed.failure {
                    enhance::Failure::Other(guid) => Some(guid.to_string()),
                    _ => None,
                }),
                switched,
                finished: Finished::new(
                    failed.map(|failed| (enhance_failure_kind(&failed.failure), failed.changed)),
                ),
            };
            release(&app);
            let _ = app.emit(ENHANCE_FINISHED_EVENT, finished);
        })
        .map_err(|err| {
            release(&handle);
            IngameError::Invalid(err.to_string())
        })?;
    Ok(())
}

/// Asks auto sync how many of `guids` are as `ask` says; `some` is the error
/// where any is.
fn none_of(
    sync: &AutoSync,
    ask: fn(Vec<u64>, Sender<Option<usize>>) -> Ask,
    guids: Vec<u64>,
    some: fn(usize) -> IngameError,
) -> Result<(), IngameError> {
    let (reply, count) = mpsc::channel();
    sync.ask_game(ask(guids, reply));
    match count.recv_timeout(ASK_WAIT) {
        Ok(Some(0)) => Ok(()),
        Ok(Some(count)) => Err(some(count)),
        Ok(None) | Err(_) => Err(IngameError::NotReading),
    }
}

/// Whether the piece the last [`ENHANCE_STEP_EVENT`] asked about goes on.
#[tauri::command]
pub fn ingame_enhance_verdict(
    verdicts: State<'_, Verdicts>,
    guid: String,
    go: bool,
) -> Result<(), IngameError> {
    let guid = parse_guid(&guid)?;
    if let Some(answer) = &*verdicts.0.lock().unwrap_or_else(|e| e.into_inner()) {
        // No job waits for it any more.
        let _ = answer.send((guid, go));
    }
    Ok(())
}

fn enhance_failure_kind(failure: &enhance::Failure) -> &'static str {
    use enhance::Failure as F;
    match failure {
        F::Stopped(stop) => failure_kind(&Failure::Stopped(*stop)),
        F::Bag(failure) => failure_kind(failure),
        F::NotShown => "notEnhance",
        F::Unstaged => "unstaged",
        F::OtherStars => "otherStars",
        F::SettingsUnread => "settingsUnread",
        F::NotTurnedOn => "notTurnedOn",
        F::NotTurnedOff => "notTurnedOff",
        F::SettingsOpen => "settingsOpen",
        F::NoLevel => "noLevel",
        F::Other(_) => "otherLevelled",
        F::NoVerdict => "noVerdict",
    }
}

fn run_enhance(
    app: &AppHandle,
    events: &Receiver<GameEvent>,
    cancel: &AtomicBool,
    answers: &Receiver<(u64, bool)>,
    stock: Stock,
    pieces: &[enhance::Piece],
    switched: &mut Switched,
) -> Result<(), enhance::Failed> {
    // Stopped while auto sync was asked: the game is not even brought up.
    if cancel.load(Ordering::Relaxed) {
        return Err(Stop::Cancelled.into());
    }
    let window = wait_for_game(cancel).map_err(|failed| match failed.failure {
        Failure::Stopped(stop) => enhance::Failed::from(stop),
        _ => enhance::Failed::from(Stop::Window),
    })?;
    let mut game = RealGame {
        window,
        cursor: None,
        events,
        cancel,
        stopped: Stopped::default(),
        removed: Vec::new(),
        seen: String::new(),
        app,
    };
    game.pause(SETTLE)?;
    while events.try_recv().is_ok() {}
    let result = enhance::run(
        &mut game,
        &Bag::SIXTEEN_NINE,
        &Enhance::SIXTEEN_NINE,
        stock,
        pieces,
        |told| match told {
            Told::Finding(guid) => {
                let _ = app.emit(ENHANCE_NOW_EVENT, guid.to_string());
            }
            Told::NextTier { on } => switched.next_tier_on = Some(on),
            Told::FiveStars { off } => switched.five_stars_off = Some(off),
            Told::Step(step) => {
                // An answer from before the question is to another one.
                while answers.try_recv().is_ok() {}
                let Level {
                    guid,
                    level,
                    ref piece,
                } = *step.level;
                let told = EnhanceStep {
                    guid: guid.to_string(),
                    level,
                    piece,
                    used: step.used,
                    ask: step.ask,
                };
                let _ = app.emit(ENHANCE_STEP_EVENT, told);
            }
        },
        |game, guid| {
            let until = Instant::now() + VERDICT_WAIT;
            while Instant::now() < until {
                match answers.try_recv() {
                    Ok((about, go)) if about == guid => return Ok(Some(go)),
                    _ => game.pause(TICK)?,
                }
            }
            Ok(None)
        },
    );
    ended("enhance", &game.window, &game.seen, result, |failed| {
        enhance_failure_kind(&failed.failure)
    })
}

fn equip_failure_kind(failure: &equip::Failure) -> &'static str {
    use equip::Failure as F;
    match failure {
        F::Stopped(stop) => failure_kind(&Failure::Stopped(*stop)),
        F::NotCharacters => "notCharacters",
        F::NotGrid => "notGrid",
        F::Filtered => "filtered",
        F::NotSorted => "notSorted",
        F::NoReply => "noReply",
        F::Unexpected => "unexpected",
        F::Unknown => "unknown",
        F::CharacterNotFound => "characterNotFound",
        F::NotList => "notList",
        F::NotFound(_) => "notFound",
        F::NotPutOn(_) => "notPutOn",
    }
}

fn run_equip(
    app: &AppHandle,
    events: &Receiver<GameEvent>,
    cancel: &AtomicBool,
    outfits: &[Outfit],
) -> Result<(), equip::Failed> {
    let window = wait_for_game(cancel).map_err(|failed| match failed.failure {
        Failure::Stopped(stop) => equip::Failed::from(stop),
        _ => equip::Failed::from(Stop::Window),
    })?;
    let mut game = RealGame {
        window,
        cursor: None,
        events,
        cancel,
        stopped: Stopped::default(),
        removed: Vec::new(),
        seen: String::new(),
        app,
    };
    game.pause(SETTLE)?;
    while events.try_recv().is_ok() {}
    let result = equip::run_all(&mut game, &Wardrobe::SIXTEEN_NINE, outfits, |guid| {
        let _ = app.emit(EQUIP_DONE_EVENT, guid.to_string());
    });
    ended("equip", &game.window, &game.seen, result, |failed| {
        equip_failure_kind(&failed.failure)
    })
}

#[tauri::command]
pub fn ingame_cancel(running: State<'_, Running>) {
    if let Some(cancel) = &*running.0.lock().unwrap_or_else(|e| e.into_inner()) {
        cancel.store(true, Ordering::Relaxed);
    }
}

fn failure_kind(failure: &Failure) -> &'static str {
    match failure {
        Failure::Stopped(Stop::User) => "user",
        Failure::Stopped(Stop::Window) => "window",
        Failure::Stopped(Stop::Input) => "input",
        Failure::Stopped(Stop::Cancelled) => "cancelled",
        Failure::NotBag => "notBag",
        Failure::UnknownScreen => "unknownScreen",
        Failure::Covered => "covered",
        Failure::NotInOrder => "notInOrder",
        Failure::NoReply => "noReply",
        Failure::Unexpected => "unexpected",
        Failure::Unknown => "unknown",
        Failure::NotFound(_) => "notFound",
    }
}

/// Whether the window is 16:9, give or take a pixel's rounding.
fn sixteen_nine(window: &GameWindow) -> bool {
    window.width > 0 && (window.width * 9 - window.height * 16).abs() <= 16
}

fn run_lock(
    app: &AppHandle,
    events: &Receiver<GameEvent>,
    cancel: &AtomicBool,
    order: &[u64],
    total: usize,
    targets: &[Target],
) -> Result<(), Failed> {
    let window = wait_for_game(cancel)?;
    let mut game = RealGame {
        window,
        cursor: None,
        events,
        cancel,
        stopped: Stopped::default(),
        removed: Vec::new(),
        seen: String::new(),
        app,
    };
    game.pause(SETTLE)?;
    // Replies from before the first click are someone else's.
    while events.try_recv().is_ok() {}
    let result = lock::run(
        &mut game,
        &Bag::SIXTEEN_NINE,
        order,
        total,
        targets,
        |guid| {
            let _ = app.emit(DONE_EVENT, guid.to_string());
        },
    );
    ended("lock", &game.window, &game.seen, result, |failed| {
        failure_kind(&failed.failure)
    })
}

/// Brings the game to the front and waits for it there; should Windows
/// refuse, the user can switch to it.
fn wait_for_game(cancel: &AtomicBool) -> Result<GameWindow, Failed> {
    GameWindow::bring_to_front(&GAME_PROCESSES);
    let until = Instant::now() + FRONT_WAIT;
    while Instant::now() < until {
        if cancel.load(Ordering::Relaxed) {
            return Err(Stop::Cancelled.into());
        }
        if let Some(window) = GameWindow::in_front(&GAME_PROCESSES) {
            if !sixteen_nine(&window) {
                let window = size(&window);
                tracing::warn!(window, "the game's window is not 16:9");
                return Err(Stop::Window.into());
            }
            return Ok(window);
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    tracing::warn!("the game did not come to the front");
    Err(Stop::Window.into())
}

/// "2560x1440", as text: the error report leaves numbers out.
fn size(window: &GameWindow) -> String {
    format!("{}x{}", window.width, window.height)
}

/// Hands on how `job` ended. What stops one other than the user is a warning, which the error
/// report counts: whether the game's screens are made out depends on the PC and the game's
/// settings. So nothing here differs from one time to the next, as the scores do: those are in
/// the log's lines before.
fn ended<E>(
    job: &str,
    window: &GameWindow,
    seen: &str,
    result: Result<(), E>,
    kind: impl Fn(&E) -> &'static str,
) -> Result<(), E> {
    if let Err(err) = &result
        && !matches!(kind(err), "user" | "cancelled" | "window")
    {
        tracing::warn!(
            job,
            failure = kind(err),
            window = size(window),
            seen,
            "an in-game action stopped"
        );
    }
    result
}

struct RealGame<'a> {
    window: GameWindow,
    /// Where the mouse is counted from: where this put it last, or where it
    /// was when a screen was first known after a key. Elsewhere, the user
    /// moved it. None from a key to that screen: the game may move the mouse
    /// itself with what the key brings up. Not so at the keys of levelling,
    /// over which it stays counted.
    cursor: Option<(i32, i32)>,
    events: &'a Receiver<GameEvent>,
    cancel: &'a AtomicBool,
    stopped: Stopped,
    /// The weapons and artifacts the game said left the bag, whatever reply
    /// was waited for then.
    removed: Vec<u64>,
    /// What the last look at the game's screen made out, for [`ended`].
    seen: String,
    app: &'a AppHandle,
}

impl RealGame<'_> {
    /// Whether the job may go on: not once anything stopped it.
    fn check(&self) -> Result<(), Stop> {
        self.stopped.keep(|| self.check_now())
    }

    fn check_now(&self) -> Result<(), Stop> {
        if self.cancel.load(Ordering::Relaxed) {
            return Err(Stop::Cancelled);
        }
        if input::stop_pressed() {
            tracing::info!("in-game actions stop: a stop key is down");
            return Err(Stop::User);
        }
        if !self.window.still_in_front() {
            return Err(Stop::Window);
        }
        if let (Some(put), Some(now)) = (self.cursor, input::cursor())
            && !near(put, now)
        {
            tracing::info!(
                dx = now.0 - put.0,
                dy = now.1 - put.1,
                "in-game actions stop: the mouse moved"
            );
            return Err(Stop::User);
        }
        Ok(())
    }

    /// The next event `pick` takes, within `wait`; those before it are
    /// dropped. How long a reply took is logged: it depends on the PC's way
    /// of capturing.
    fn next_event<T>(
        &mut self,
        wait: Duration,
        pick: impl Fn(GameEvent) -> Option<T>,
    ) -> Result<Option<T>, Stop> {
        self.read_event(wait, true, pick)
    }

    /// [`Self::next_event`]; not `checked`, it reads on whatever stopped the
    /// job, and never fails.
    fn read_event<T>(
        &mut self,
        wait: Duration,
        checked: bool,
        pick: impl Fn(GameEvent) -> Option<T>,
    ) -> Result<Option<T>, Stop> {
        let start = Instant::now();
        loop {
            if checked {
                self.check()?;
            }
            let left = wait.saturating_sub(start.elapsed());
            if left.is_zero() {
                return Ok(None);
            }
            match self.events.recv_timeout(left.min(TICK)) {
                Ok(GameEvent::Removed { guids }) => self.removed.extend(guids),
                Ok(event) => {
                    if let Some(picked) = pick(event) {
                        tracing::info!(
                            waited_ms = start.elapsed().as_millis(),
                            "in-game actions: a reply read"
                        );
                        return Ok(Some(picked));
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return Ok(None),
            }
        }
    }

    /// Counts the mouse from where it is now, unless it is counted from
    /// somewhere already: for a screen known again after a key.
    fn watch_mouse(&mut self) {
        if self.cursor.is_none() {
            self.cursor = input::cursor();
        }
    }

    /// Puts the mouse at a point given as fractions of the client area.
    fn point_at(&mut self, at: (f64, f64)) -> Result<(), Stop> {
        self.check()?;
        #[expect(
            clippy::cast_possible_truncation,
            reason = "a point inside the window, a few thousand pixels at most"
        )]
        let (x, y) = (
            (at.0 * f64::from(self.window.width)).round() as i32,
            (at.1 * f64::from(self.window.height)).round() as i32,
        );
        if !input::point_at(&self.window, x, y) {
            return Err(Stop::Input);
        }
        let at = (self.window.left + x, self.window.top + y);
        // Windows moves the mouse a moment after taking the input: until then
        // it is not the user who left it elsewhere. Taken and still not there,
        // the user's hand moved it.
        let until = Instant::now() + ARRIVE_WAIT;
        while !input::cursor().is_some_and(|now| near(now, at)) {
            if Instant::now() >= until {
                let now = input::cursor().unwrap_or_default();
                tracing::info!(
                    dx = now.0 - at.0,
                    dy = now.1 - at.1,
                    "in-game actions stop: the mouse did not arrive"
                );
                return self.stopped.keep(|| Err(Stop::User));
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        self.cursor = Some(at);
        self.pause(HOVER)
    }
}

impl Game for RealGame<'_> {
    fn click(&mut self, at: (f64, f64)) -> Result<(), Stop> {
        self.point_at(at)?;
        if !input::click(HOLD) {
            return Err(Stop::Input);
        }
        Ok(())
    }

    fn wheel(&mut self, at: (f64, f64), notches: i32) -> Result<(), Stop> {
        self.point_at(at)?;
        // One notch a message: the game scrolls one notch for any delta.
        for _ in 0..notches.unsigned_abs() {
            if !input::wheel(notches.signum()) {
                return Err(Stop::Input);
            }
            self.pause(WHEEL_GAP)?;
        }
        Ok(())
    }

    fn next_lock(&mut self, wait: Duration) -> Result<Option<Reply>, Stop> {
        self.next_event(wait, |event| match event {
            GameEvent::Locked {
                guid,
                locked,
                repeat,
                starred,
                star_lost,
            } => Some(Reply {
                guid,
                locked,
                repeat,
                starred,
                star_lost,
            }),
            _ => None,
        })
    }

    fn pause(&mut self, wait: Duration) -> Result<(), Stop> {
        let until = Instant::now() + wait;
        loop {
            self.check()?;
            let left = until.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return Ok(());
            }
            std::thread::sleep(left.min(TICK));
        }
    }

    fn look(&mut self) -> Result<Screen, Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let (screen, scores) = screen::read(&frame, &Bag::SIXTEEN_NINE.bar, &Shapes::GAME);
        self.seen = format!("{:?}, in order: {}", screen.shown, screen.in_order);
        if screen.shown != Shown::Artifacts || !screen.in_order {
            tracing::info!(
                width = window.width,
                height = window.height,
                shown = ?screen.shown,
                in_order = screen.in_order,
                scores = ?scores,
                seen = screen::seen(&frame),
                "the game does not show the artifacts in order"
            );
        }
        if screen.shown != Shown::Unknown {
            self.watch_mouse();
        }
        Ok(screen)
    }

    fn hint(&mut self) -> Result<Option<Hint>, Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let hint = screen::read_hint(&frame);
        if hint.is_some() {
            self.seen = "a hint".to_owned();
        }
        // Its box and button are clicked next.
        if hint.is_some() {
            self.watch_mouse();
        }
        Ok(hint)
    }

    fn crafted(&mut self) -> Result<Option<bool>, Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let crafted = screen::read_crafted(&frame);
        if crafted.is_none() {
            self.seen = "the bag without a piece".to_owned();
            tracing::info!(
                seen = screen::seen_details(&frame),
                "the bag's details show no piece"
            );
        }
        Ok(crafted)
    }

    fn press(&mut self, key: Key) -> Result<(), Stop> {
        self.send(key)?;
        // Back in the world the game puts the cursor in the middle itself:
        // it is counted again from where it is once a screen is known.
        self.cursor = None;
        Ok(())
    }

    fn drag(&mut self, from: (f64, f64), to: (f64, f64)) -> Result<(), Stop> {
        self.point_at(from)?;
        if !input::press() {
            return Err(Stop::Input);
        }
        let moved = (1..=DRAG_STEPS).try_for_each(|step| {
            let part = f64::from(step) / f64::from(DRAG_STEPS);
            self.point_at((
                from.0 + (to.0 - from.0) * part,
                from.1 + (to.1 - from.1) * part,
            ))
        });
        // Let go whatever happened: held, the game would drag on.
        let released = input::release();
        moved?;
        if released { Ok(()) } else { Err(Stop::Input) }
    }
}

impl RealGame<'_> {
    /// Sends a key. What becomes of the mouse's place is the caller's.
    fn send(&mut self, key: Key) -> Result<(), Stop> {
        self.check()?;
        let key = match key {
            Key::Bag => input::KEY_BAG,
            Key::Back => input::KEY_BACK,
            Key::Characters => input::KEY_CHARACTERS,
            Key::Open => input::KEY_OPEN,
            Key::Replace => input::KEY_REPLACE,
        };
        if input::key(key) {
            Ok(())
        } else {
            Err(Stop::Input)
        }
    }

    /// One look at the enhance screen: what it shows, and how well each of
    /// its pictures matches.
    fn look_at(&mut self, screen: &Enhance) -> Result<(View, EnhanceScores), Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let (view, scores) = screen::read_enhance(&frame, screen, &Shapes::GAME);
        self.seen = format!("{view:?}");
        if view != View::Staged {
            tracing::info!(
                width = window.width,
                height = window.height,
                view = ?view,
                scores = ?scores,
                "the game does not show the enhance screen ready"
            );
        }
        if view != View::Other {
            self.watch_mouse();
        }
        Ok((view, scores))
    }

    /// The next level the game confirms within `wait`, with the artifact as
    /// auto sync exports it then. A stop while that is waited for is kept for
    /// the next step, so that the level read is not lost to it.
    fn read_level(&mut self, wait: Duration, checked: bool) -> Result<Option<Level>, Stop> {
        let levelled = self.read_event(wait, checked, |event| match event {
            GameEvent::Levelled { guid, level } => Some((guid, level)),
            _ => None,
        })?;
        let Some((guid, level)) = levelled else {
            return Ok(None);
        };
        let (reply, answer) = mpsc::channel();
        self.app
            .state::<AutoSync>()
            .ask_game(Ask::Artifact(guid, reply));
        let until = Instant::now() + ASK_WAIT;
        let piece = loop {
            let _ = self.check();
            match answer.recv_timeout(TICK) {
                Ok(piece) => break piece,
                Err(RecvTimeoutError::Timeout) if Instant::now() < until => {}
                Err(_) => break String::new(),
            }
        };
        Ok(Some(Level { guid, level, piece }))
    }
}

impl Enhancing for RealGame<'_> {
    fn next_level(&mut self, wait: Duration) -> Result<Option<Level>, Stop> {
        self.read_level(wait, true)
    }

    fn late_level(&mut self, wait: Duration) -> Option<Level> {
        self.read_level(wait, false).ok().flatten()
    }

    fn removed(&mut self) -> Vec<u64> {
        std::mem::take(&mut self.removed)
    }

    fn view(&mut self, screen: &Enhance) -> Result<View, Stop> {
        Ok(self.look_at(screen)?.0)
    }

    fn ready(&mut self, screen: &Enhance) -> Result<bool, Stop> {
        let (view, scores) = self.look_at(screen)?;
        let ready = view == View::Staged && scores.confirm_shown();
        if view == View::Staged && !ready {
            self.seen = "Staged, no words on the button".to_owned();
            tracing::info!(
                scores = ?scores,
                "the enhance screen does not show \"Enhance\" on its button"
            );
        }
        Ok(ready)
    }

    fn settings(&mut self, screen: &Enhance) -> Result<Option<Settings>, Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let (settings, scores) = screen::read_settings(&frame, screen, &Shapes::GAME);
        self.seen = settings.map_or("no settings".to_owned(), |settings| format!("{settings:?}"));
        tracing::info!(
            width = window.width,
            height = window.height,
            settings = ?settings,
            scores = ?scores,
            "looked at the enhance screen's settings"
        );
        Ok(settings)
    }

    fn press_watched(&mut self, key: Key) -> Result<(), Stop> {
        // Counted from before the key, if from nowhere yet.
        self.watch_mouse();
        self.send(key)
    }
}

impl Fitting for RealGame<'_> {
    fn next_equip(&mut self, wait: Duration) -> Result<Option<Vec<u64>>, Stop> {
        self.next_event(wait, |event| match event {
            GameEvent::Equipped { guids } => Some(guids),
            _ => None,
        })
    }

    fn panels(&mut self) -> Result<Panels, Stop> {
        self.check()?;
        let window = &self.window;
        let frame =
            crate::win::screen::capture(window.left, window.top, window.width, window.height)
                .ok_or(Stop::Input)?;
        let panels = screen::read_panels(&frame);
        // Which slot is shown says nothing of the screen.
        let shown = Panels {
            slot: None,
            ..panels
        };
        self.seen = format!("{shown:?}");
        if panels.characters || panels.inner() {
            self.watch_mouse();
        } else {
            tracing::info!(
                seen = screen::seen_panels(&frame),
                "the game does not show the character screen"
            );
        }
        Ok(panels)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_job_stopped_by_the_game_is_a_warning_and_one_by_the_user_is_not() {
        let mut window = GameWindow::default();
        (window.width, window.height) = (2560, 1440);
        let end = |job, failure: Failure| {
            let failed = Failed {
                failure,
                changed: Changed::Nothing,
            };
            let kind = |failed: &Failed| failure_kind(&failed.failure);
            let result = ended(job, &window, "Unknown, in order: false", Err(failed), kind);
            assert!(result.is_err());
        };
        let log = crate::logging::logged(|| {
            end("lock", Failure::NotBag);
            for stop in [Stop::User, Stop::Cancelled, Stop::Window] {
                end("equip", stop.into());
            }
            end("enhance", Stop::Input.into());
        });
        let warned: Vec<&str> = log
            .lines()
            .filter_map(|line| line.split_once("an in-game action stopped "))
            .map(|(_, fields)| fields)
            .collect();
        assert_eq!(
            warned,
            [
                r#"job="lock" failure="notBag" window="2560x1440" seen="Unknown, in order: false""#,
                r#"job="enhance" failure="input" window="2560x1440" seen="Unknown, in order: false""#,
            ]
        );
    }
}
