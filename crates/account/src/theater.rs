// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The Imaginarium Theater's season state in an export. The game tells the
//! running season only, so an account's past seasons are what its exports
//! said of them. What the exports no longer held said is kept as a list of
//! sights, one a season.

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// What an export read at `taken_at` (unix milliseconds) says of the season
/// running then: its `gi_endgame.theater`, as it is.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Sight {
    pub taken_at: i64,
    pub theater: Value,
}

impl Sight {
    fn season(&self) -> Option<i64> {
        self.theater.get("season")?.as_i64()
    }

    /// Whether a run of the season shows: the Challenges page asks the same.
    fn played(&self) -> bool {
        self.theater
            .get("acts")
            .and_then(Value::as_f64)
            .is_some_and(|acts| acts > 0.0)
    }
}

/// The kept sights in `text`, by season; none when it does not parse. One
/// that names no season is left out: the page would refuse the whole list for
/// it, and no later sight could take its place.
pub fn kept(text: &str) -> Vec<Sight> {
    let sights: Vec<Sight> = serde_json::from_str(text).unwrap_or_default();
    sights
        .into_iter()
        .filter(|sight| sight.season().is_some())
        .collect()
}

/// The kept sights `text` with `sight` among them, as text to keep; `None`
/// when they stay as they are. A season keeps its later sight, but one
/// without a run never takes the place of one with: a run started over shows
/// nothing until it ends. A sight that names no season is not kept.
pub fn keep(text: Option<&str>, sight: Sight) -> Option<String> {
    let season = sight.season()?;
    let mut sights = text.map(kept).unwrap_or_default();
    match sights.iter_mut().find(|held| held.season() == Some(season)) {
        Some(held) => {
            let stands = if sight.taken_at >= held.taken_at {
                held.played() && !sight.played()
            } else {
                held.played() || !sight.played()
            };
            if stands {
                return None;
            }
            *held = sight;
        }
        None => sights.push(sight),
    }
    sights.sort_by_key(Sight::season);
    serde_json::to_string(&sights).ok()
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn sight(taken_at: i64, theater: Value) -> Sight {
        Sight { taken_at, theater }
    }

    /// The seasons and times kept in `text`.
    fn seasons(text: &str) -> Vec<(i64, i64)> {
        kept(text)
            .iter()
            .map(|sight| (sight.season().expect("has a season"), sight.taken_at))
            .collect()
    }

    #[test]
    fn keeps_one_sight_a_season_the_later_one() {
        let first = keep(None, sight(10, json!({"season": 9002, "acts": 3}))).expect("kept");
        let both = keep(Some(&first), sight(5, json!({"season": 9001, "acts": 8}))).expect("kept");
        assert_eq!(seasons(&both), [(9001, 5), (9002, 10)]);
        let later = keep(Some(&both), sight(20, json!({"season": 9002, "acts": 6}))).expect("kept");
        assert_eq!(seasons(&later), [(9001, 5), (9002, 20)]);
        // One read before the kept one changes nothing.
        assert_eq!(
            keep(Some(&later), sight(15, json!({"season": 9002, "acts": 4}))),
            None
        );
    }

    #[test]
    fn a_sight_without_a_run_does_not_replace_one_with() {
        let played = keep(None, sight(10, json!({"season": 9001, "acts": 8}))).expect("kept");
        // The run was started over: the later export shows none.
        assert_eq!(
            keep(Some(&played), sight(20, json!({"season": 9001, "acts": 0}))),
            None
        );
        assert_eq!(
            keep(Some(&played), sight(20, json!({"season": 9001}))),
            None
        );
        // And an earlier one with a run replaces a later one without.
        let idle = keep(None, sight(20, json!({"season": 9001, "acts": 0}))).expect("kept");
        let back = keep(Some(&idle), sight(10, json!({"season": 9001, "acts": 8}))).expect("kept");
        assert_eq!(seasons(&back), [(9001, 10)]);
        // Between two without a run the later one stands.
        let newer = keep(Some(&idle), sight(30, json!({"season": 9001, "acts": 0}))).expect("kept");
        assert_eq!(seasons(&newer), [(9001, 30)]);
    }

    #[test]
    fn keeps_the_state_as_it_is() {
        // Stellas the export does not tell stay untold: no field is added.
        let text = keep(
            None,
            sight(10, json!({"season": 9001, "acts": 3, "level": 2})),
        )
        .expect("kept");
        let [only] = &kept(&text)[..] else {
            panic!("expected one sight")
        };
        assert_eq!(only.theater.as_object().map(serde_json::Map::len), Some(3));
        assert_eq!(only.theater["season"], 9001);
        assert_eq!(only.theater["acts"], 3);
        assert_eq!(only.theater["level"], 2);
        assert!(text.contains(r#""takenAt":10"#));
    }

    #[test]
    fn a_sight_without_a_season_and_text_that_does_not_parse() {
        assert_eq!(keep(None, sight(10, json!({"acts": 3}))), None);
        assert!(kept("not json").is_empty());
        // Unreadable text is started over rather than kept in the way.
        let fresh = keep(
            Some("not json"),
            sight(10, json!({"season": 9001, "acts": 3})),
        )
        .expect("kept");
        assert_eq!(seasons(&fresh), [(9001, 10)]);
    }

    #[test]
    fn kept_sights_without_a_season_are_left_out() {
        // A state that is no object, one without a season, and one as it should be.
        let text = r#"[{"takenAt":1,"theater":7},{"takenAt":2,"theater":{"acts":3}},
            {"takenAt":3,"theater":{"season":9001,"acts":8}}]"#;
        assert_eq!(seasons(text), [(9001, 3)]);
        // They go from the text the next time it is written.
        let next = keep(Some(text), sight(4, json!({"season": 9002, "acts": 1}))).expect("kept");
        assert_eq!(kept(&next).len(), 2);
        assert!(!next.contains(r#""takenAt":1,"#));
        assert!(!next.contains(r#""takenAt":2,"#));
    }
}
