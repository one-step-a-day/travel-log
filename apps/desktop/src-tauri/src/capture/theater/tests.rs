// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use serde_json::json;

use super::super::anecdotes::{Field, encode};
use super::*;

/// A part of a message: a number, or a message or list of its own.
enum Part {
    Number(u64, u64),
    Body(u64, Vec<u8>),
}
use Part::{Body, Number};

fn message(parts: &[Part]) -> Vec<u8> {
    let fields = parts.iter().map(|part| match part {
        Number(number, value) => Field {
            number: *number,
            value: Value::Varint(*value),
        },
        Body(number, body) => Field {
            number: *number,
            value: Value::Bytes(body),
        },
    });
    encode(fields.collect::<Vec<_>>().iter()).unwrap()
}

/// Numbers as the game packs a list of them.
fn list(values: &[u64]) -> Vec<u8> {
    let mut out = Vec::new();
    for &value in values {
        let mut value = value;
        while value >= 0x80 {
            out.push((value & 0x7f) as u8 | 0x80);
            value >>= 7;
        }
        out.push(value as u8);
    }
    out
}

/// The fake characters' ids start here: character 1 is `Fake1`.
const CHARACTER: u64 = 9000;

fn row(level: u32, acts: u32, extras: u32) -> TheaterDifficulty {
    TheaterDifficulty {
        level,
        acts,
        extras,
    }
}

/// Three seasons of two difficulties each. Season 3 has the row 10 and season 10 is a number
/// of acts too, as the game's first seasons are.
fn tables() -> Tables {
    Tables {
        seasons: BTreeMap::from([
            (3, BTreeSet::from([10, 12])),
            (10, BTreeSet::from([37, 38])),
            (20, BTreeSet::from([84, 85])),
        ]),
        difficulties: BTreeMap::from([
            (10, row(3, 8, 0)),
            (12, row(4, 10, 0)),
            (37, row(3, 8, 0)),
            (38, row(4, 10, 0)),
            (84, row(4, 10, 0)),
            (85, row(5, 10, 2)),
        ]),
        characters: (1..=40)
            .map(|n| (CHARACTER + n, format!("Fake{n}")))
            .collect(),
    }
}

/// Seasons whose numbers are difficulty rows of earlier ones as well: season 10 has the rows
/// 28 to 31, and 28 to 31 are seasons. Each has four rows, of three, six, eight and ten acts,
/// numbered as the game numbers those of its seasons 5 to 17; its later seasons have five.
fn numbered() -> Tables {
    let seasons = [6, 8, 10, 12, 13, 14, 15, 20, 21, 22, 23, 28, 29, 30, 31];
    let rows = |season: u32| (season - 3) * 4..(season - 2) * 4;
    Tables {
        seasons: seasons
            .iter()
            .map(|&season| (season, rows(season).collect()))
            .collect(),
        difficulties: seasons
            .iter()
            .flat_map(|&season| rows(season).zip(1..).zip([3, 6, 8, 10]))
            .map(|((id, level), acts)| (id, row(level, acts, 0)))
            .collect(),
        characters: tables().characters,
    }
}

/// A season to send: its run, the acts that won a Stella, the cast by character, element and
/// kind, and the Arcana Challenges by whether they were won and their team; one without a team
/// is sent without the list.
struct Sent {
    season: u64,
    row: u64,
    acts: u64,
    starred: Vec<u64>,
    cast: Vec<(u64, u64, u64)>,
    challenges: Vec<(bool, Vec<u64>)>,
    /// Which Arcana the first challenge is, the next the one after it: 1 is one of them.
    arcana: u64,
    /// A challenge's other numbers by field, as the game's are: four, the second of them 1.
    plain: Vec<(u64, u64)>,
    /// Messages or lists more, by field.
    more: Vec<(u64, Vec<u8>)>,
}

impl Sent {
    /// A run of every act and Stella with three of the account's own characters.
    fn full(season: u64, row: u64) -> Self {
        Self {
            season,
            row,
            acts: 10,
            starred: (1..=10).collect(),
            cast: vec![(1, 1, OWN), (2, 4, OWN), (3, 7, OWN)],
            challenges: Vec::new(),
            arcana: 7,
            plain: vec![(1, 900), (5, 1), (9, 4), (15, 8)],
            more: Vec::new(),
        }
    }

    fn body(&self) -> Vec<u8> {
        let mut parts = vec![
            Body(
                4,
                message(&[
                    Number(3, self.season),
                    Number(7, self.acts),
                    Number(14, self.row),
                ]),
            ),
            // The counts that are not read.
            Number(5, 1200),
            Number(10, 800),
        ];
        if !self.starred.is_empty() {
            parts.push(Body(3, list(&self.starred)));
        }
        for &(character, element, kind) in &self.cast {
            parts.push(Body(
                9,
                message(&[
                    Number(2, CHARACTER + character),
                    Number(5, element),
                    Number(9, kind),
                ]),
            ));
        }
        for (at, (won, team)) in self.challenges.iter().enumerate() {
            let team: Vec<u64> = team.iter().map(|n| CHARACTER + n).collect();
            let mut challenge = vec![Number(4, self.arcana + at as u64)];
            challenge.extend(
                self.plain
                    .iter()
                    .map(|&(field, value)| Number(field, value)),
            );
            if *won {
                challenge.push(Number(7, 1));
            }
            if !team.is_empty() {
                challenge.push(Body(13, list(&team)));
            }
            parts.push(Body(6, message(&challenge)));
        }
        if !self.challenges.is_empty() {
            // Lunar Mode's list of one number: the first challenge's Arcana.
            parts.push(Body(15, list(&[self.arcana])));
        }
        for (field, body) in &self.more {
            parts.push(Body(*field, body.clone()));
        }
        message(&parts)
    }
}

fn sent(seasons: &[Sent]) -> Vec<u8> {
    let parts: Vec<Part> = seasons.iter().map(|s| Body(14, s.body())).collect();
    message(&parts)
}

fn read_against(tables: &Tables, seasons: &[Sent]) -> Option<serde_json::Value> {
    read(&sent(seasons), tables).map(|past| serde_json::to_value(past).unwrap())
}

fn read_json(seasons: &[Sent]) -> Option<serde_json::Value> {
    read_against(&tables(), seasons)
}

#[test]
fn seasons_are_read_with_their_casts_and_challenges() {
    let lunar = Sent {
        season: 20,
        row: 85,
        acts: 10,
        starred: vec![1, 3, 4, 5, 6, 7, 9],
        cast: vec![
            (1, 1, OWN),
            (2, 2, OWN),
            (3, 3, TRIAL),
            (4, 3, SUPPORTING),
            (5, 8, OWN),
        ],
        challenges: vec![(true, vec![1, 2, 3, 4]), (false, vec![5, 2])],
        ..Sent::full(20, 85)
    };
    // Sent the newest first, exported the oldest first.
    let past = read_json(&[lunar, Sent::full(10, 38)]).unwrap();
    assert_eq!(
        past,
        json!({ "seasons": [
            {
                "season": 10,
                "level": 4,
                "acts": 10,
                "stars": 10,
                "maxStars": 10,
                "starredActs": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                "cast": ["Fake1", "Fake2", "Fake3"],
            },
            {
                "season": 20,
                "level": 5,
                "acts": 10,
                "stars": 8,
                "maxStars": 12,
                "starredActs": [1, 3, 4, 5, 6, 7, 9],
                "cast": ["Fake1", "Fake2", "Fake5"],
                "trial": ["Fake3"],
                "supporting": ["Fake4"],
                "challenges": [
                    { "won": true, "team": ["Fake1", "Fake2", "Fake3", "Fake4"] },
                    { "won": false, "team": ["Fake5", "Fake2"] },
                ],
            },
        ] })
    );
}

#[test]
fn a_season_is_told_from_the_acts_where_the_numbers_agree() {
    // Season 10 with ten acts, and season 3, whose rows have the number of its acts.
    let past = read_json(&[Sent::full(10, 38), Sent::full(3, 12)]).unwrap();
    assert_eq!(past["seasons"][0]["season"], json!(3));
    assert_eq!(past["seasons"][0]["level"], json!(4));
    assert_eq!(past["seasons"][0]["acts"], json!(10));
    assert_eq!(past["seasons"][1]["season"], json!(10));
    assert_eq!(past["seasons"][1]["acts"], json!(10));
    // A run of fewer acts, in an easier difficulty.
    let short = Sent {
        acts: 8,
        starred: vec![2, 8],
        ..Sent::full(3, 10)
    };
    let past = read_json(&[Sent::full(10, 38), short]).unwrap();
    assert_eq!(past["seasons"][0]["level"], json!(3));
    assert_eq!(past["seasons"][0]["acts"], json!(8));
    assert_eq!(past["seasons"][0]["maxStars"], json!(8));
    assert_eq!(past["seasons"][0]["starredActs"], json!([2, 8]));
    // Alone, season 3 is told as well: with 10 for its row, the row 12 would be the acts.
    let past = read_json(&[Sent::full(3, 12)]).unwrap();
    assert_eq!(past["seasons"][0]["season"], json!(3));
    assert_eq!(past["seasons"][0]["level"], json!(4));
    // Alone, season 10 with ten acts is not: either ten could be the season.
    assert!(read_json(&[Sent::full(10, 38)]).is_none());
}

#[test]
fn a_season_numbered_as_an_earlier_season_s_row_is_told_by_the_acts() {
    let tables = numbered();
    // What is read of runs by season and acts, each of every act of the row that has as many.
    let told = |runs: &[(u64, u64)]| {
        let sent: Vec<Sent> = runs
            .iter()
            .map(|&(season, acts)| {
                let level = [3, 6, 8, 10].iter().position(|of| *of == acts).unwrap();
                Sent {
                    acts,
                    starred: (1..=acts).collect(),
                    ..Sent::full(season, (season - 3) * 4 + level as u64)
                }
            })
            .collect();
        let past = read_against(&tables, &sent)?;
        let seasons = past["seasons"].as_array().unwrap().iter();
        Some(
            seasons
                .map(|season| {
                    (
                        season["season"].as_u64().unwrap(),
                        season["acts"].as_u64().unwrap(),
                    )
                })
                .collect::<Vec<_>>(),
        )
    };
    // 31 is a row of season 10 and ten the acts passed. Read as season 10, the acts would be
    // the number of season 31's row.
    for runs in [
        vec![(31, 10)],
        vec![(28, 10), (29, 10), (30, 10), (31, 10)],
        // Likewise the rows of season 8 with eight acts, and those of season 6 with six.
        vec![(20, 8), (21, 8), (22, 8), (23, 8)],
        vec![(12, 6), (13, 6), (14, 6), (15, 6)],
        vec![(13, 6), (22, 8), (31, 10)],
    ] {
        assert_eq!(told(&runs), Some(runs));
    }
}

#[test]
fn a_run_without_a_stella_has_no_starred_acts() {
    let none = Sent {
        acts: 4,
        starred: Vec::new(),
        ..Sent::full(20, 84)
    };
    let past = read_json(&[none]).unwrap();
    assert_eq!(past["seasons"][0]["stars"], json!(0));
    assert_eq!(past["seasons"][0]["starredActs"], json!([]));
    // In Lunar Mode a challenge's Stella still counts, and its list of one number does not.
    let lunar = Sent {
        acts: 10,
        starred: Vec::new(),
        challenges: vec![(true, vec![1])],
        ..Sent::full(20, 85)
    };
    let past = read_json(&[lunar, Sent::full(10, 38)]).unwrap();
    assert_eq!(past["seasons"][1]["stars"], json!(1));
    assert_eq!(past["seasons"][1]["starredActs"], json!([]));
}

#[test]
fn the_starred_acts_are_told_from_lunar_mode_s_list_of_one_number() {
    // A Lunar Mode season of ten acts, with these starred and its list of this one number.
    let lunar = |starred: &[u64], arcana: u64| Sent {
        starred: starred.to_vec(),
        challenges: vec![(false, vec![1]), (false, vec![2])],
        arcana,
        ..Sent::full(20, 85)
    };
    let starred = |seasons: &[Sent]| {
        let past = read_json(seasons)?;
        let seasons = past["seasons"].as_array().unwrap().iter();
        Some(
            seasons
                .map(|season| (season["starredActs"].clone(), season["stars"].clone()))
                .collect::<Vec<_>>(),
        )
    };
    // The number is an act passed, or past them: either way the longer list is the acts'.
    for arcana in [1, 7, 21] {
        assert_eq!(
            starred(&[lunar(&[2, 3], arcana)]),
            Some(vec![(json!([2, 3]), json!(2))])
        );
    }
    // So is the one a difficulty without the challenges has, of one act as well.
    let plain = |starred: &[u64]| Sent {
        starred: starred.to_vec(),
        ..Sent::full(10, 38)
    };
    for arcana in [1, 7, 21] {
        assert_eq!(
            starred(&[lunar(&[9], arcana), plain(&[4])]),
            Some(vec![(json!([4]), json!(1)), (json!([9]), json!(1))])
        );
        assert_eq!(
            starred(&[lunar(&[], arcana), plain(&[4])]),
            Some(vec![(json!([4]), json!(1)), (json!([]), json!(0))])
        );
    }
    // Lunar Mode's lists of one number alone do not tell which is which: the one number is not
    // taken for a starred act.
    for arcana in [1, 7, 21] {
        assert_eq!(starred(&[lunar(&[], arcana)]), None);
        assert_eq!(starred(&[lunar(&[9], arcana)]), None);
        assert_eq!(starred(&[lunar(&[], arcana), plain(&[])]), None);
    }
    // Should a season of another difficulty have such a list too, the longer one is still the
    // acts'; with one act starred, the lists do not tell.
    let both = |starred: &[u64]| Sent {
        starred: starred.to_vec(),
        more: vec![(15, list(&[7]))],
        ..Sent::full(20, 84)
    };
    assert_eq!(
        starred(&[both(&[1, 2, 3])]),
        Some(vec![(json!([1, 2, 3]), json!(3))])
    );
    assert_eq!(starred(&[both(&[4])]), None);
    // Nor do two lists of more numbers than one, whichever is the longer, in one season or two.
    for other in [&[1, 2][..], &[1, 2, 3], &[4, 5, 6, 7]] {
        let with = |mut season: Sent| {
            season.more.push((11, list(other)));
            season
        };
        assert_eq!(starred(&[with(lunar(&[2, 3, 4], 7))]), None);
        assert_eq!(starred(&[with(lunar(&[], 7)), plain(&[2, 3, 4])]), None);
    }
    // A starred act past the ones passed is not read as none.
    let past = Sent {
        acts: 4,
        starred: vec![2, 5],
        ..Sent::full(20, 84)
    };
    assert_eq!(starred(&[past]), None);
}

#[test]
fn a_challenge_that_won_its_stella_has_one_number_more() {
    let read_with = |change: fn(&mut Sent), challenges: &[bool]| {
        let mut lunar = Sent {
            challenges: challenges.iter().map(|won| (*won, vec![1, 2])).collect(),
            ..Sent::full(20, 85)
        };
        change(&mut lunar);
        read_json(&[lunar, Sent::full(10, 38)])
    };
    let won = |change: fn(&mut Sent), challenges: &[bool]| {
        let past = read_with(change, challenges).unwrap();
        let won: Vec<bool> = past["seasons"][1]["challenges"]
            .as_array()
            .unwrap()
            .iter()
            .map(|challenge| challenge["won"] == json!(true))
            .collect();
        (won, past["seasons"][1]["stars"].clone())
    };
    // Whichever Arcana it is: with the first, a challenge has a 1 more that is not the Stella's.
    let arcana: [fn(&mut Sent); 2] = [|_| {}, |season| season.arcana = 1];
    for arcana in arcana {
        assert_eq!(won(arcana, &[false, true]), (vec![false, true], json!(11)));
        assert_eq!(
            won(arcana, &[false, false]),
            (vec![false, false], json!(10))
        );
        assert_eq!(won(arcana, &[true, true]), (vec![true, true], json!(12)));
        assert_eq!(won(arcana, &[false]), (vec![false], json!(10)));
        assert_eq!(won(arcana, &[true]), (vec![true], json!(11)));
    }
    // A number fewer or more is not a challenge as the game sends one.
    assert!(read_with(|season| season.plain.truncate(3), &[false]).is_none());
    assert!(read_with(|season| season.plain.push((16, 3)), &[true]).is_none());
    // Nor is one without the 1 every challenge has, whatever came of it.
    assert!(read_with(|season| season.plain[1].1 = 2, &[false]).is_none());
    assert!(read_with(|season| season.plain[1].1 = 2, &[true]).is_none());
}

#[test]
fn the_kind_is_told_from_the_element_by_the_one_supporting_character() {
    // Every element is 1, 2 or 3 as well; only the kind has a single 3.
    let cast = vec![(1, 1, OWN), (2, 3, OWN), (3, 3, SUPPORTING), (4, 2, TRIAL)];
    let past = read_json(&[Sent {
        cast,
        ..Sent::full(20, 84)
    }])
    .unwrap();
    assert_eq!(past["seasons"][0]["cast"], json!(["Fake1", "Fake2"]));
    assert_eq!(past["seasons"][0]["supporting"], json!(["Fake3"]));
    assert_eq!(past["seasons"][0]["trial"], json!(["Fake4"]));
}

#[test]
fn what_is_not_told_whole_is_not_read() {
    let with = |change: fn(&mut Sent)| {
        let mut season = Sent::full(20, 85);
        change(&mut season);
        read_json(&[Sent::full(10, 38), season])
    };
    assert!(with(|_| {}).is_some());
    // A character the game data lacks, in the cast or in a team.
    assert!(with(|s| s.cast.push((77, 4, OWN))).is_none());
    assert!(with(|s| s.challenges.push((true, vec![77]))).is_none());
    // A kind that is none of the three, and two Supporting Cast characters.
    assert!(with(|s| s.cast.push((6, 4, 4))).is_none());
    assert!(with(|s| s.cast.extend([(6, 4, SUPPORTING), (7, 5, SUPPORTING)])).is_none());
    // A difficulty row of another season, and one the game data lacks.
    assert!(with(|s| s.row = 38).is_none());
    assert!(with(|s| s.row = 86).is_none());
    // More acts than the difficulty has, and more challenges.
    assert!(with(|s| s.acts = 11).is_none());
    assert!(with(|s| s.challenges = vec![(true, vec![1]); 3]).is_none());
    // Challenges in a difficulty without them.
    assert!(
        with(|s| {
            s.row = 84;
            s.challenges = vec![(true, vec![1])];
        })
        .is_none()
    );
    // A team of five.
    assert!(with(|s| s.challenges = vec![(true, vec![1, 2, 3, 4, 5])]).is_none());
    // The same season twice.
    assert!(read_json(&[Sent::full(20, 84), Sent::full(20, 84)]).is_none());
}

#[test]
fn a_season_that_holds_what_is_none_of_its_parts_is_not_read() {
    fn with(change: impl FnOnce(&mut Sent)) -> Option<serde_json::Value> {
        let mut season = Sent {
            challenges: vec![(true, vec![1, 2])],
            ..Sent::full(20, 85)
        };
        change(&mut season);
        read_json(&[Sent::full(10, 38), season])
    }
    assert!(with(|_| {}).is_some());
    // A challenge without its team, beside one with it or alone: it is not left out, and the
    // Stella it won with it.
    assert!(with(|s| s.challenges.push((true, Vec::new()))).is_none());
    assert!(with(|s| s.challenges = vec![(true, Vec::new())]).is_none());
    // A challenge with a list more.
    let two = message(&[
        Number(4, 7),
        Body(13, list(&[CHARACTER + 1])),
        Body(14, list(&[2])),
    ]);
    assert!(with(|s| s.more.push((6, two))).is_none());
    // Messages of another kind, one or several.
    let other = || message(&[Number(1, 5), Number(2, 6)]);
    assert!(with(|s| s.more.push((11, other()))).is_none());
    assert!(with(|s| s.more.extend([(11, other()), (11, other())])).is_none());
    // A list that does not rise from 1 or more.
    assert!(with(|s| s.more.push((11, list(&[3, 2])))).is_none());
    assert!(with(|s| s.more.push((11, list(&[0])))).is_none());
    // A second run, and a second cast.
    let run = message(&[Number(3, 20), Number(7, 10), Number(14, 85)]);
    assert!(with(|s| s.more.push((11, run))).is_none());
    let member = || message(&[Number(2, CHARACTER + 9), Number(5, 2), Number(9, OWN)]);
    assert!(with(|s| s.more.extend([(11, member()), (11, member())])).is_none());
}

#[test]
fn other_messages_are_not_read() {
    let tables = tables();
    assert!(read(&[], &tables).is_none());
    assert!(read(&[0xff, 0xff], &tables).is_none());
    assert!(read(&message(&[Number(14, 3)]), &tables).is_none());
    // Seasons beside something else.
    let mut beside = sent(&[Sent::full(20, 84)]);
    beside.extend(message(&[Number(2, 1)]));
    assert!(read(&beside, &tables).is_none());
    // A season without a cast, and one without its run.
    let run = message(&[Number(3, 10), Number(7, 10), Number(14, 38)]);
    let bare = message(&[Body(14, message(&[Body(4, run)]))]);
    assert!(read(&bare, &tables).is_none());
    let member = message(&[Number(2, CHARACTER + 1), Number(9, OWN)]);
    let castaway = message(&[Body(14, message(&[Body(9, member)]))]);
    assert!(read(&castaway, &tables).is_none());
}

#[test]
fn the_same_seasons_sent_again_are_equal() {
    let tables = tables();
    let first = read(&sent(&[Sent::full(20, 84)]), &tables).unwrap();
    let again = read(&sent(&[Sent::full(20, 84)]), &tables).unwrap();
    assert_eq!(first, again);
    assert_eq!(first.len(), 1);
    let other = Sent {
        starred: vec![1],
        ..Sent::full(20, 84)
    };
    assert_ne!(read(&sent(&[other]), &tables).unwrap(), first);
}
