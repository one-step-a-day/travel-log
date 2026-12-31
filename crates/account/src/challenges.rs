// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! What an export says of the challenges of which a login tells the running
//! period only: read in one pass, as an export is large and a hundred of
//! them are read in a row.

use serde::Deserialize;
use serde_json::Value;

use crate::abyss::{Chambers, STARS};

#[derive(Default)]
pub struct Told {
    /// The Imaginarium Theater's state: `gi_endgame.theater`, as it is.
    pub theater: Option<Value>,
    /// The Spiral Abyss's stars by chamber: `mg_abyss`.
    pub abyss: Option<Chambers>,
}

/// Only these are read; serde skips the rest of the export.
#[derive(Deserialize)]
struct Extras {
    gi_endgame: Option<Endgame>,
    mg_abyss: Option<Value>,
}

#[derive(Deserialize)]
struct Endgame {
    theater: Option<Value>,
}

/// What the export `raw` says of them: nothing when it does not parse or
/// its `gi_endgame` is no object. Otherwise a state that is missing, or not
/// as it should be, leaves the other.
pub fn told(raw: &[u8]) -> Told {
    let Ok(extras) = serde_json::from_slice::<Extras>(raw) else {
        return Told::default();
    };
    Told {
        theater: extras
            .gi_endgame
            .and_then(|endgame| endgame.theater)
            .filter(Value::is_object),
        abyss: extras
            .mg_abyss
            .and_then(|state| serde_json::from_value::<Chambers>(state).ok())
            .filter(|state| state.floors.iter().flatten().all(|stars| *stars <= STARS)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_two_states_and_nothing_else() {
        let raw = br#"{"format":"FAKE","characters":[],"gi_endgame":{
            "theater":{"season":9001,"acts":8,"stars":7,"maxStars":8},
            "stygian":{"records":[]}
        },"mg_abyss":{"start":1000,"floors":[[3,3,3],[3,2,3],[1,0,0],[0,0,0]]}}"#;
        let found = told(raw);
        let theater = found.theater.expect("has a theater state");
        assert_eq!(theater["season"], 9001);
        assert_eq!(theater["stars"], 7);
        assert_eq!(theater.as_object().map(serde_json::Map::len), Some(4));
        let abyss = found.abyss.expect("has the chambers");
        assert_eq!((abyss.start, abyss.stars()), (1000, 18));
    }

    #[test]
    fn an_export_without_a_state_has_none() {
        for raw in [
            &br#"{"characters":[]}"#[..],
            br#"{"gi_endgame":{"stygian":{"records":[]}}}"#,
            br#"{"gi_endgame":{"theater":7},"mg_abyss":7}"#,
            b"not json",
        ] {
            let found = told(raw);
            assert!(found.theater.is_none());
            assert!(found.abyss.is_none());
        }
    }

    #[test]
    fn one_state_that_is_not_as_it_should_be_leaves_the_other() {
        // Three floors, a floor of two chambers, and more stars than a chamber has.
        for floors in [
            "[[3,3,3],[3,3,3],[3,3,3]]",
            "[[3,3],[3,3,3],[3,3,3],[3,3,3]]",
            "[[3,3,4],[3,3,3],[3,3,3],[3,3,3]]",
        ] {
            let raw = format!(
                r#"{{"gi_endgame":{{"theater":{{"season":9001}}}},
                "mg_abyss":{{"start":1000,"floors":{floors}}}}}"#
            );
            let found = told(raw.as_bytes());
            assert!(found.theater.is_some());
            assert!(found.abyss.is_none());
        }
        let raw = br#"{"gi_endgame":{"theater":7},
            "mg_abyss":{"start":1000,"floors":[[3,3,3],[0,0,0],[0,0,0],[0,0,0]]}}"#;
        assert!(told(raw).theater.is_none());
        assert!(told(raw).abyss.is_some());
    }
}
