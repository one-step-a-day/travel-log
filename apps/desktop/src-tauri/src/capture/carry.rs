// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! What the game sends only when its screen is opened: the Stygian Onslaught
//! records, the Spiral Abyss record book, Paimon's Bargains, the Imaginarium
//! Theater's past seasons and the Battle Pass schedule. A new login has none until then, so the account's
//! last ones are carried into its exports. The pages count a record or the
//! shop's buys for the period running, so one carried past the end of its
//! period reads as not started. The Theater's seasons add up: the ones a later
//! reading of the screen lacks stay.

use serde_json::{Map, Value};

/// The carried parts, by key, and the export section each sits in: none for
/// one of the export's own fields.
const CARRIED: [(&str, Option<&str>); 5] = [
    ("stygian", Some("gi_endgame")),
    ("abyss", Some("gi_endgame")),
    ("bargains", Some("gi_tasks")),
    (THEATER, None),
    ("mg_battle_pass", None),
];

/// The Imaginarium Theater's past seasons, the carried part that adds up.
const THEATER: &str = "mg_theater";

pub type Carry = Map<String, Value>;

/// The carried parts `export` holds itself.
pub fn held(export: &Value) -> Carry {
    let mut held = Carry::new();
    for (key, section) in CARRIED {
        let within = section.map_or(Some(export), |section| export.get(section));
        if let Some(part) = within.and_then(|within| within.get(key)) {
            held.insert(key.to_owned(), part.clone());
        }
    }
    held
}

/// Adds what `from` holds and `carry` lacks, a Theater season among them: an
/// export saved outside a session holds only the seasons its own login read.
pub fn gather(carry: &mut Carry, from: &Value) {
    for (key, record) in held(from) {
        match carry.get_mut(&key) {
            Some(kept) if key == THEATER => {
                add_seasons(kept, &record);
            }
            Some(_) => {}
            None => {
                carry.insert(key, record);
            }
        }
    }
}

/// Puts the parts `export` lacks in from `carry`, and the Theater seasons only
/// `carry` has in with the ones it holds; true when it did.
pub fn fill(export: &mut Value, carry: &Carry) -> bool {
    let present = held(export);
    let mut filled = match (export.get_mut(THEATER), carry.get(THEATER)) {
        (Some(own), Some(kept)) => add_seasons(own, kept),
        _ => false,
    };
    for (key, section) in CARRIED {
        let Some(part) = carry.get(key).filter(|_| !present.contains_key(key)) else {
            continue;
        };
        let Some(root) = export.as_object_mut() else {
            return filled;
        };
        let within = match section {
            Some(section) => root
                .entry(section)
                .or_insert_with(|| Value::Object(Map::new()))
                .as_object_mut(),
            None => Some(root),
        };
        let Some(within) = within else {
            continue;
        };
        within.insert(key.to_owned(), part.clone());
        filled = true;
    }
    filled
}

/// Puts the seasons only `older` has in with the ones of `theater`, both the
/// Theater's past seasons, in the seasons' order; true when it did. Whether the
/// game's screen lists a season for good is not known, and one it lists again
/// is told as it is now.
fn add_seasons(theater: &mut Value, older: &Value) -> bool {
    let number = |season: &Value| season.get("season").and_then(Value::as_u64);
    let kept = older.get("seasons").and_then(Value::as_array);
    let own = theater.get_mut("seasons").and_then(Value::as_array_mut);
    let (Some(kept), Some(own)) = (kept, own) else {
        return false;
    };
    let told: Vec<u64> = own.iter().filter_map(number).collect();
    let before = own.len();
    own.extend(
        kept.iter()
            .filter(|season| number(season).is_some_and(|season| !told.contains(&season)))
            .cloned(),
    );
    if own.len() == before {
        return false;
    }
    own.sort_by_key(number);
    true
}

/// `json` parsed with the records it lacks put in from `carry`, and its text:
/// written out again only when something was put in. `None` when it does not
/// parse.
pub fn parse_filled(json: String, carry: &Carry) -> Option<(Value, String)> {
    let mut export = serde_json::from_str::<Value>(&json).ok()?;
    if !fill(&mut export, carry) {
        return Some((export, json));
    }
    let json = serde_json::to_string(&export).ok()?;
    Some((export, json))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn records_an_export_lacks_are_put_in_and_its_own_kept() {
        let mut carry = Carry::new();
        gather(
            &mut carry,
            &json!({ "gi_endgame": { "stygian": { "records": [1] }, "theater": {} } }),
        );
        gather(
            &mut carry,
            &json!({ "gi_endgame": { "stygian": { "records": [0] }, "abyss": { "periods": [2] } } }),
        );
        gather(
            &mut carry,
            &json!({ "gi_tasks": { "bargains": { "at": 0, "fates": [] } } }),
        );
        gather(&mut carry, &json!({ "mg_theater": { "seasons": [4] } }));
        gather(
            &mut carry,
            &json!({ "mg_battle_pass": { "scheduleId": 7200, "level": 17 } }),
        );
        assert_eq!(carry.len(), CARRIED.len());
        // The newer record stays: gathering goes from the newest export back.
        assert_eq!(carry["stygian"], json!({ "records": [1] }));

        let mut fresh = json!({ "gi_endgame": { "abyss": { "periods": [3] }, "theater": {} } });
        assert!(fill(&mut fresh, &carry));
        assert_eq!(
            fresh,
            json!({
                "gi_endgame": {
                    "abyss": { "periods": [3] },
                    "theater": {},
                    "stygian": { "records": [1] },
                },
                "gi_tasks": { "bargains": { "at": 0, "fates": [] } },
                "mg_theater": { "seasons": [4] },
                "mg_battle_pass": { "scheduleId": 7200, "level": 17 },
            })
        );
        assert!(!fill(&mut fresh, &carry));

        let mut bare = json!({ "format": "GOOD" });
        assert!(fill(&mut bare, &carry));
        assert_eq!(bare["gi_endgame"]["abyss"], json!({ "periods": [2] }));
    }

    #[test]
    fn the_shop_is_carried_into_the_tasks() {
        let mut carry = Carry::new();
        gather(
            &mut carry,
            &json!({ "gi_tasks": { "bargains": { "at": 1, "fates": [] }, "resin": {} } }),
        );
        let mut fresh = json!({ "gi_tasks": { "resin": { "value": 3 } } });
        assert!(fill(&mut fresh, &carry));
        assert_eq!(
            fresh,
            json!({ "gi_tasks": { "resin": { "value": 3 }, "bargains": { "at": 1, "fates": [] } } })
        );
        let mut newer = json!({ "gi_tasks": { "bargains": { "at": 2, "fates": [] } } });
        assert!(!fill(&mut newer, &carry));
        assert_eq!(newer["gi_tasks"]["bargains"]["at"], json!(2));
    }

    #[test]
    fn the_theaters_past_seasons_are_carried_beside_the_sections() {
        let carry = held(&json!({ "mg_theater": { "seasons": [1] }, "mg_abyss": {} }));
        assert_eq!(carry.len(), 1);
        let mut fresh = json!({ "format": "GOOD" });
        assert!(fill(&mut fresh, &carry));
        assert_eq!(
            fresh,
            json!({ "format": "GOOD", "mg_theater": { "seasons": [1] } })
        );
    }

    #[test]
    fn the_theaters_seasons_read_before_stay_with_the_ones_read_again() {
        let season = |season: u64, acts: u64| json!({ "season": season, "acts": acts });
        let read = |seasons: Value| json!({ "mg_theater": { "seasons": seasons } });
        let mut carry = held(&read(json!([season(8, 3), season(9, 6)])));
        // The screen opened again: the season it lists no more stays, and the one it lists is
        // as it is now.
        let mut newer = read(json!([season(9, 10), season(10, 8)]));
        assert!(fill(&mut newer, &carry));
        let all = json!([season(8, 3), season(9, 10), season(10, 8)]);
        assert_eq!(newer["mg_theater"]["seasons"], all);
        assert!(!fill(&mut newer, &carry));
        // The next login is given them all, and one that reads the screen keeps them.
        carry.extend(held(&newer));
        let mut fresh = json!({ "format": "GOOD" });
        assert!(fill(&mut fresh, &carry));
        assert_eq!(fresh["mg_theater"]["seasons"], all);
        let mut later = read(json!([season(10, 8)]));
        assert!(fill(&mut later, &carry));
        assert_eq!(later["mg_theater"]["seasons"], all);
        // A carried season without its number is not put in, and seasons that are no list are
        // left as they are.
        let odd = held(&read(json!([{ "acts": 3 }, 4])));
        let mut own = read(json!([season(9, 10)]));
        assert!(!fill(&mut own, &odd));
        assert_eq!(own["mg_theater"]["seasons"], json!([season(9, 10)]));
        let mut none = read(json!(4));
        assert!(!fill(&mut none, &carry));
        assert_eq!(none["mg_theater"]["seasons"], json!(4));
    }

    #[test]
    fn the_theaters_seasons_are_gathered_from_every_export_looked_at() {
        let season = |season: u64, acts: u64| json!({ "season": season, "acts": acts });
        let read = |seasons: Value| json!({ "mg_theater": { "seasons": seasons } });
        // The newest export was saved outside a session, with its own login's reading alone;
        // the one before it has no reading, and the one before that the seasons added up.
        let mut carry = Carry::new();
        gather(&mut carry, &read(json!([season(9, 10), season(10, 8)])));
        gather(&mut carry, &json!({ "format": "GOOD" }));
        gather(&mut carry, &read(json!([season(8, 3), season(9, 6)])));
        assert_eq!(
            carry["mg_theater"]["seasons"],
            json!([season(8, 3), season(9, 10), season(10, 8)])
        );
    }

    #[test]
    fn text_stays_as_it_was_without_anything_to_put_in() {
        let carry = held(&json!({ "gi_endgame": { "stygian": { "records": [] } } }));
        let full = r#"{"gi_endgame":{"stygian":{"records":[5]}}}"#.to_owned();
        assert_eq!(parse_filled(full.clone(), &carry).unwrap().1, full);
        assert!(parse_filled("not json".to_owned(), &carry).is_none());
        let (value, filled) = parse_filled(r#"{"gi_endgame":{}}"#.to_owned(), &carry).unwrap();
        let expected = json!({ "gi_endgame": { "stygian": { "records": [] } } });
        assert_eq!(serde_json::from_str::<Value>(&filled).unwrap(), expected);
        assert_eq!(value, expected);
    }
}
