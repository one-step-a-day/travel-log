// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The Spiral Abyss's stars chamber by chamber. The game tells them of the
//! running period only, so those of a past one are what an account's exports
//! said while it ran. What the exports no longer held said is kept as a list,
//! one entry a period.

use serde::{Deserialize, Serialize};

/// A period's floors, 9 to 12.
pub const FLOORS: usize = 4;
/// A floor's chambers.
pub const CHAMBERS: usize = 3;
/// A chamber's stars.
pub const STARS: u8 = 3;

/// The stars of the period that began at `start` (unix seconds, as
/// upstream's export has it): a floor a row from floor 9 up, a chamber a
/// number. The export's `mg_abyss`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Chambers {
    pub start: u32,
    pub floors: [[u8; CHAMBERS]; FLOORS],
}

impl Chambers {
    /// The period's stars.
    pub fn stars(&self) -> u32 {
        self.floors.iter().flatten().copied().map(u32::from).sum()
    }
}

/// The kept periods in `text`; none when it does not parse.
pub fn kept(text: &str) -> Vec<Chambers> {
    serde_json::from_str(text).unwrap_or_default()
}

/// Puts `seen` among `periods`; whether that changed them. Stars never drop
/// within a period, so of two sights of one the better is the later: the
/// better stands.
pub fn add(periods: &mut Vec<Chambers>, seen: Chambers) -> bool {
    match periods.iter_mut().find(|held| held.start == seen.start) {
        Some(held) if held.stars() >= seen.stars() => return false,
        Some(held) => *held = seen,
        None => periods.push(seen),
    }
    true
}

/// The kept periods `text` with `seen` among them, as text to keep; `None`
/// when they stay as they are.
pub fn keep(text: Option<&str>, seen: Chambers) -> Option<String> {
    let mut periods = text.map(kept).unwrap_or_default();
    if !add(&mut periods, seen) {
        return None;
    }
    serde_json::to_string(&periods).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A made-up sight of the period that began at `start`: every chamber
    /// passed with three stars but the last, which has `last`.
    fn seen(start: u32, last: u8) -> Chambers {
        let mut floors = [[STARS; CHAMBERS]; FLOORS];
        floors[FLOORS - 1][CHAMBERS - 1] = last;
        Chambers { start, floors }
    }

    #[test]
    fn a_period_keeps_the_sight_with_more_stars() {
        let first = keep(None, seen(2_000, 1)).expect("kept");
        assert_eq!(
            first,
            r#"[{"start":2000,"floors":[[3,3,3],[3,3,3],[3,3,3],[3,3,1]]}]"#
        );
        let both = keep(Some(&first), seen(1_000, 0)).expect("kept");
        assert_eq!(kept(&both), [seen(2_000, 1), seen(1_000, 0)]);
        // As many or fewer change nothing, whichever was read later.
        assert_eq!(keep(Some(&both), seen(2_000, 1)), None);
        assert_eq!(keep(Some(&both), seen(2_000, 0)), None);
        let better = keep(Some(&both), seen(2_000, 3)).expect("kept");
        assert_eq!(kept(&better), [seen(2_000, 3), seen(1_000, 0)]);
    }

    #[test]
    fn text_that_does_not_parse_is_started_over() {
        for text in ["not json", r#"{"start":1}"#, r#"[{"start":1,"floors":[]}]"#] {
            assert!(kept(text).is_empty());
            let fresh = keep(Some(text), seen(1_000, 2)).expect("kept");
            assert_eq!(kept(&fresh), [seen(1_000, 2)]);
        }
    }
}
