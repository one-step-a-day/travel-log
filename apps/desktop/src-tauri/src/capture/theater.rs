// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The Imaginarium Theater's past seasons, as the game's Past Performances screen lists them:
//! a season's best run with its difficulty, the acts passed and the ones that won a Stella,
//! its cast and, in Lunar Mode, the Arcana Challenges with their teams. The game sends them
//! when the screen is opened, in a message upstream takes for lists of numbers.
//!
//! By shape, as upstream reads the running season: the field numbers change with the game
//! version, and are the same in every season of a message. A season is a message that holds
//!
//! - one message of two or three numbers, the run: the season and one of its difficulty rows,
//!   as the game data has them, and the acts passed, no more than the row has;
//! - messages of numbers with a character's id each: the cast. One number more is 1, 2 or 3
//!   in every one of them: the account's own character, a trial one, or a friend's Supporting
//!   Cast character, of which a season has one at most;
//! - a list of numbers that rise from 1 or more: the acts that won a Stella, none past the acts
//!   passed;
//! - in Lunar Mode, messages with a list of up to four characters: the Arcana Challenges. One
//!   has five numbers, and a sixth, a 1, when it won its Stella. With them comes a list of one
//!   number, the Arcana of one of them.
//!
//! A season's other numbers are not read: what they are is not known. Any other list of rising
//! numbers is a list like the two above, and `starred_field` tells the acts' among them all:
//! beside an acts' list of more numbers than one, one of a single number is passed over and
//! one of more leaves the review unread; with no such acts' list, one of more is read as the
//! acts. Where every list has one number, one in a difficulty without Arcana Challenges leaves
//! the review unread beside the acts' list there, and is read as the acts without it. A season
//! that holds any other message or list is not told, a challenge without its team for one.

use std::collections::{BTreeMap, BTreeSet};

use serde::Serialize;
use teyvatme_core::good::to_good_key;
use teyvatme_game_data::{AnimeGameData, TheaterDifficulty};

use super::anecdotes::{Value, parse, read_varint};

/// An Arcana Challenge's team at most.
const TEAM: usize = 4;
/// The numbers an Arcana Challenge has, before the one more of one that won its Stella.
const CHALLENGE: usize = 5;
/// What a cast member is: the account's own character, a trial one, a friend's.
const OWN: u64 = 1;
const TRIAL: u64 = 2;
const SUPPORTING: u64 = 3;

/// A message's numbers by field.
type Numbers = BTreeMap<u64, u64>;

/// The game data a season is read against.
pub struct Tables {
    /// Each season's difficulty rows.
    seasons: BTreeMap<u32, BTreeSet<u32>>,
    difficulties: BTreeMap<u32, TheaterDifficulty>,
    /// Each character's key, as the export names it.
    characters: BTreeMap<u64, String>,
}

impl Tables {
    pub fn new(data: &AnimeGameData) -> Self {
        let endgame = data.endgame().ok();
        Self {
            seasons: endgame
                .map(|endgame| &endgame.theater_seasons)
                .into_iter()
                .flatten()
                .map(|(id, season)| (*id, season.difficulties.clone()))
                .collect(),
            difficulties: endgame
                .map(|endgame| endgame.theater_difficulties.clone())
                .unwrap_or_default(),
            characters: data
                .characters()
                .map(|(id, name)| (u64::from(id), to_good_key(name)))
                .collect(),
        }
    }

    /// Whether `season` is one and `row` one of its difficulty rows.
    fn has(&self, season: u64, row: u64) -> bool {
        let (Ok(season), Ok(row)) = (u32::try_from(season), u32::try_from(row)) else {
            return false;
        };
        self.seasons
            .get(&season)
            .is_some_and(|rows| rows.contains(&row))
    }

    /// A run's season, difficulty row and acts passed, its numbers read by `fields`: the
    /// season's field, the row's and the acts'. None unless the game data has the row as one of
    /// the season's, with that many acts or more.
    fn told(
        &self,
        run: &Numbers,
        (season, row, acts): (u64, u64, Option<u64>),
    ) -> Option<(u32, TheaterDifficulty, u64)> {
        let (season, row) = (*run.get(&season)?, *run.get(&row)?);
        let acts = acts.and_then(|at| run.get(&at)).copied().unwrap_or(0);
        let difficulty = *self.difficulties.get(&u32::try_from(row).ok()?)?;
        let fits =
            self.has(season, row) && difficulty.acts != 0 && acts <= u64::from(difficulty.acts);
        fits.then_some((u32::try_from(season).ok()?, difficulty, acts))
    }

    /// A run in `body`: its numbers, a season and one of its rows among them.
    fn run(&self, body: &[u8]) -> Option<Numbers> {
        let numbers = numbers(body)?;
        let told = numbers.len() <= 3
            && numbers.iter().any(|(at, season)| {
                numbers
                    .iter()
                    .any(|(other, row)| at != other && self.has(*season, *row))
            });
        told.then_some(numbers)
    }

    /// A cast member in `body`: its numbers, a character's id among them.
    fn member(&self, body: &[u8]) -> Option<Numbers> {
        let numbers = numbers(body)?;
        let known = numbers
            .values()
            .any(|value| self.characters.contains_key(value));
        (known && numbers.len() > 1).then_some(numbers)
    }

    /// An Arcana Challenge's team in `list`, by key: up to four characters.
    fn team(&self, list: &[u8]) -> Option<Vec<String>> {
        let ids = packed(list)?;
        if ids.is_empty() || ids.len() > TEAM {
            return None;
        }
        ids.iter()
            .map(|id| self.characters.get(id).cloned())
            .collect()
    }
}

/// The past seasons, as the export carries them: the oldest first.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Past {
    seasons: Vec<Run>,
}

impl Past {
    /// How many seasons there are.
    pub fn len(&self) -> usize {
        self.seasons.len()
    }
}

/// A season's best run; the first six fields are named as upstream names the running season's.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
struct Run {
    season: u32,
    /// The difficulty, 1 Easy to 5 Lunar Mode.
    level: u32,
    acts: u64,
    stars: usize,
    max_stars: u32,
    starred_acts: Vec<u64>,
    /// The account's own characters of the cast, by key.
    cast: Vec<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    trial: Vec<String>,
    /// The friend's Supporting Cast character.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    supporting: Vec<String>,
    /// Lunar Mode's Arcana Challenges.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    challenges: Vec<Challenge>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
struct Challenge {
    won: bool,
    team: Vec<String>,
}

/// A season as its message tells it, before the fields are told apart.
struct Season {
    run: Numbers,
    cast: Vec<Numbers>,
    /// Its lists of rising numbers from 1 on, by field.
    lists: BTreeMap<u64, Vec<u64>>,
    challenges: Vec<Challenge>,
}

/// The past seasons in `payload`. None unless every one of them is told whole.
pub fn read(payload: &[u8], tables: &Tables) -> Option<Past> {
    let fields = parse(payload)?;
    let list = fields.first()?.number;
    let seasons: Option<Vec<Season>> = fields
        .iter()
        .map(|field| match field.value {
            Value::Bytes(body) if field.number == list => season(body, tables),
            _ => None,
        })
        .collect();
    let seasons = seasons?;

    let runs: Vec<&Numbers> = seasons.iter().map(|season| &season.run).collect();
    let fields = run_fields(&runs, tables)?;
    let told = seasons
        .iter()
        .map(|season| {
            let told = tables.told(&season.run, fields)?;
            (season.challenges.len() <= told.1.extras as usize).then_some(told)
        })
        .collect::<Option<Vec<_>>>()?;

    let members: Vec<&Numbers> = seasons.iter().flat_map(|season| &season.cast).collect();
    let who = only(members.first()?.keys().copied().filter(|field| {
        members.iter().all(|member| {
            member
                .get(field)
                .is_some_and(|id| tables.characters.contains_key(id))
        })
    }))?;
    let kind = only(members.first()?.keys().copied().filter(|field| {
        seasons.iter().all(|season| {
            let mut supporting = 0;
            season.cast.iter().all(|member| match member.get(field) {
                Some(&SUPPORTING) => {
                    supporting += 1;
                    supporting == 1
                }
                Some(&OWN | &TRIAL) => true,
                _ => false,
            })
        })
    }))?;
    let starred = starred_field(&seasons, &told)?;

    let mut runs: Vec<Run> = seasons
        .iter()
        .zip(told)
        .map(|(season, (id, row, acts))| {
            let of = |wanted: u64| -> Vec<String> {
                season
                    .cast
                    .iter()
                    .filter(|member| member.get(&kind) == Some(&wanted))
                    .filter_map(|member| tables.characters.get(member.get(&who)?).cloned())
                    .collect()
            };
            let challenges = season.challenges.clone();
            let starred_acts = starred
                .and_then(|field| season.lists.get(&field))
                .cloned()
                .unwrap_or_default();
            Run {
                season: id,
                level: row.level,
                acts,
                stars: starred_acts.len() + challenges.iter().filter(|c| c.won).count(),
                max_stars: row.acts + row.extras,
                starred_acts,
                cast: of(OWN),
                trial: of(TRIAL),
                supporting: of(SUPPORTING),
                challenges,
            }
        })
        .collect();
    runs.sort_by_key(|run| run.season);
    let twice = runs.windows(2).any(|pair| pair[0].season == pair[1].season);
    (!twice).then_some(Past { seasons: runs })
}

fn season(body: &[u8], tables: &Tables) -> Option<Season> {
    let mut parts: BTreeMap<u64, Vec<&[u8]>> = BTreeMap::new();
    for field in parse(body)? {
        if let Value::Bytes(part) = field.value {
            parts.entry(field.number).or_default().push(part);
        }
    }
    let (mut run, mut cast, mut challenges) = (None, None, None);
    let mut lists = BTreeMap::new();
    for (field, part) in parts {
        let one = match part.as_slice() {
            [one] => Some(*one),
            _ => None,
        };
        if let Some(numbers) = one.and_then(|one| tables.run(one)) {
            hold(&mut run, numbers)?;
        } else if let Some(members) = each(&part, |body| tables.member(body)) {
            hold(&mut cast, members)?;
        } else if let Some(played) = each(&part, challenge) {
            // What looks like the challenges is read whole.
            let played = played.into_iter().map(|(numbers, list)| {
                Some(Challenge {
                    won: won(&numbers)?,
                    team: tables.team(list)?,
                })
            });
            hold(&mut challenges, played.collect::<Option<Vec<_>>>()?)?;
        } else {
            // What is left is a list, or the season is not one as the game sends them.
            lists.insert(field, rising(one?)?);
        }
    }
    // A season without a challenge played has none.
    Some(Season {
        run: run?,
        cast: cast?,
        lists,
        challenges: challenges.unwrap_or_default(),
    })
}

/// What `read` makes of each of `bodies`; None when there is one it does not read.
fn each<'a, T>(bodies: &[&'a [u8]], read: impl Fn(&'a [u8]) -> Option<T>) -> Option<Vec<T>> {
    bodies.iter().copied().map(read).collect()
}

/// Keeps `found` as the one of its kind; None when there is one already.
fn hold<T>(held: &mut Option<T>, found: T) -> Option<()> {
    held.replace(found).is_none().then_some(())
}

/// The fields of the runs' numbers: the season's, its difficulty row's and, the one left, the
/// acts': the one way to read them in which the game data has every run. A season's number
/// is a row of an earlier season as well; read so, a row's number stands for the acts, and no
/// difficulty has that many.
fn run_fields(runs: &[&Numbers], tables: &Tables) -> Option<(u64, u64, Option<u64>)> {
    let fields: BTreeSet<u64> = runs.iter().flat_map(|run| run.keys().copied()).collect();
    only(
        fields
            .iter()
            .flat_map(|season| fields.iter().map(move |row| (*season, *row)))
            .filter(|(season, row)| season != row)
            .filter_map(|(season, row)| {
                let mut left = fields
                    .iter()
                    .copied()
                    .filter(|field| *field != season && *field != row);
                let read = (season, row, left.next());
                let fits = left.next().is_none()
                    && runs.iter().all(|run| tables.told(run, read).is_some());
                fits.then_some(read)
            }),
    )
}

/// The field of the acts that won a Stella, of the seasons' lists; `told` has each season's
/// difficulty and acts passed. Lunar Mode's list of one number is a list as well, and its
/// number may be an act passed: the acts' field is the one with a list of more numbers than one
/// where a season has such a list, and else the one with a list in a difficulty without Arcana
/// Challenges. `Some(None)` when no season has a list. None when the lists tell two fields
/// so or none, or when a list of the field names an act past the ones passed.
fn starred_field(
    seasons: &[Season],
    told: &[(u32, TheaterDifficulty, u64)],
) -> Option<Option<u64>> {
    let lists = || {
        seasons
            .iter()
            .zip(told)
            .flat_map(|(season, (_, row, acts))| {
                let lists = season.lists.iter();
                lists.map(move |(field, list)| (*field, list, row.extras, *acts))
            })
    };
    let Some(most) = lists().map(|(_, list, ..)| list.len()).max() else {
        return Some(None);
    };
    let acts: BTreeSet<u64> = lists()
        .filter(|(_, list, extras, _)| match most {
            1 => *extras == 0,
            _ => list.len() > 1,
        })
        .map(|(field, ..)| field)
        .collect();
    let field = only(acts.into_iter())?;
    let fits = lists()
        .filter(|(at, ..)| *at == field)
        .all(|(_, list, _, acts)| list.last().is_some_and(|last| *last <= acts));
    fits.then_some(Some(field))
}

/// The one item of `found`; None when there is none, or more than one.
fn only<T>(mut found: impl Iterator<Item = T>) -> Option<T> {
    let first = found.next()?;
    found.next().is_none().then_some(first)
}

/// What an Arcana Challenge is by its shape: numbers and one list, here its team.
fn challenge(body: &[u8]) -> Option<(Numbers, &[u8])> {
    let mut numbers = Numbers::new();
    let mut team = None;
    for field in parse(body)? {
        match field.value {
            Value::Varint(value) => {
                if numbers.insert(field.number, value).is_some() {
                    return None;
                }
            }
            Value::Bytes(list) if team.is_none() => team = Some(list),
            _ => return None,
        }
    }
    Some((numbers, team?))
}

/// Whether the Arcana Challenge of these numbers won its Stella: it has one number more
/// then, a 1 beside the 1 every challenge has. Which Arcana it was is a number that can be 1
/// too, so the 1s alone do not tell. None when the numbers are not a challenge's.
fn won(numbers: &Numbers) -> Option<bool> {
    let won = match numbers.len() {
        CHALLENGE => false,
        more if more == CHALLENGE + 1 => true,
        _ => return None,
    };
    let ones = numbers.values().filter(|value| **value == 1).count();
    (ones > usize::from(won)).then_some(won)
}

/// A message of numbers only, by field; None for anything else, or a field told twice.
fn numbers(body: &[u8]) -> Option<Numbers> {
    let mut numbers = Numbers::new();
    for field in parse(body)? {
        let Value::Varint(value) = field.value else {
            return None;
        };
        if numbers.insert(field.number, value).is_some() {
            return None;
        }
    }
    Some(numbers)
}

/// A list of numbers, as the game packs one.
fn packed(list: &[u8]) -> Option<Vec<u64>> {
    let mut values = Vec::new();
    let mut at = 0;
    while at < list.len() {
        values.push(read_varint(list, &mut at)?);
    }
    Some(values)
}

/// `list` as numbers that rise from 1 or more; None for any other list.
fn rising(list: &[u8]) -> Option<Vec<u64>> {
    let list = packed(list)?;
    let fits = list.first().is_some_and(|first| *first >= 1)
        && list.windows(2).all(|pair| pair[0] < pair[1]);
    fits.then_some(list)
}

#[cfg(test)]
mod tests;
