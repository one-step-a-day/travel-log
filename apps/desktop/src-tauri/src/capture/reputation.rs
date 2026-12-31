// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Which message is the cities' reputation. Upstream takes any list of two
//! numbers, a city's id and one from 1 to 10, for it, and the last such
//! message stands. The login has another of that shape (7.2: a map of small
//! ids, all to one number) that is not the reputation, and one after the
//! login would replace the levels read.
//!
//! The reputation lists every city that has one, whatever the account: a new
//! one (Adventure Rank below 5) had each at level 1. Its field numbers change
//! with the game version, where a map's are always 1 and 2. Its command id
//! holds for the login.

use std::collections::BTreeSet;

use teyvatme_protocol::{CommandMatch, RecordsMessage};

/// The levels upstream believes.
const LEVELS: std::ops::RangeInclusive<u64> = 1..=10;

pub struct Reputation {
    /// The cities with a reputation, by id.
    cities: BTreeSet<u32>,
    /// The command id of the login's reputation.
    command: Option<u16>,
}

impl Reputation {
    pub fn new(cities: BTreeSet<u32>) -> Self {
        Self {
            cities,
            command: None,
        }
    }

    pub fn new_login(&mut self) {
        self.command = None;
    }

    /// Whether `found` is a list of the cities that is not the reputation.
    /// Upstream takes it for that or for nothing.
    pub fn is_mistaken(&mut self, command_id: u16, found: &CommandMatch) -> bool {
        let CommandMatch::Records(message) = found else {
            return false;
        };
        let Some((field, listed)) = self.cities_of(message) else {
            return false;
        };
        let numbers = || message.records.iter().flat_map(|record| &record.varints);
        let is_map = numbers().all(|(number, _)| *number <= 2);
        // A city can lack its level: a 0 is left out on the wire.
        let mut others = numbers().filter(|(number, _)| **number != field).peekable();
        let level = others.peek().map(|(number, _)| **number);
        let has_levels = level.is_some()
            && others.all(|(number, value)| Some(*number) == level && LEVELS.contains(value));
        let is_real = !is_map
            && has_levels
            && listed == self.cities
            && self.command.is_none_or(|command| command == command_id);
        if is_real {
            self.command = Some(command_id);
        }
        !is_real
    }

    /// The field with a different city in every record, and those cities; none
    /// when the message is not a list of cities with a number each.
    fn cities_of(&self, message: &RecordsMessage) -> Option<(u32, BTreeSet<u32>)> {
        let records = &message.records;
        if records
            .iter()
            .any(|record| record.varints.len() > 2 || !record.lists.is_empty())
        {
            return None;
        }
        records.first()?.varints.keys().find_map(|field| {
            let mut listed = BTreeSet::new();
            let each = records.iter().all(|record| {
                record
                    .varints
                    .get(field)
                    .and_then(|id| u32::try_from(*id).ok())
                    .is_some_and(|id| self.cities.contains(&id) && listed.insert(id))
            });
            each.then_some((*field, listed))
        })
    }
}

#[cfg(test)]
mod tests {
    use teyvatme_protocol::Record;

    use super::*;

    const REAL: u16 = 901;
    const OTHER: u16 = 902;

    fn reputation() -> Reputation {
        Reputation::new(BTreeSet::from([1, 2, 3]))
    }

    /// Records of (field number, value) pairs.
    fn records(rows: &[&[(u32, u64)]]) -> CommandMatch {
        CommandMatch::Records(RecordsMessage {
            records: rows
                .iter()
                .map(|row| Record {
                    varints: row.iter().copied().collect(),
                    ..Default::default()
                })
                .collect(),
            ..Default::default()
        })
    }

    fn levels(level: u64) -> CommandMatch {
        records(&[
            &[(5, 1), (13, level)],
            &[(5, 2), (13, level)],
            &[(5, 3), (13, level)],
        ])
    }

    #[test]
    fn a_map_of_the_cities_ids_is_not_the_reputation() {
        let mut reputation = reputation();
        let some = records(&[&[(1, 3), (2, 2)], &[(1, 2), (2, 2)]]);
        let all = records(&[&[(1, 3), (2, 5)], &[(1, 1), (2, 5)], &[(1, 2), (2, 5)]]);
        assert!(reputation.is_mistaken(OTHER, &some));
        assert!(reputation.is_mistaken(OTHER, &all));
        assert!(!reputation.is_mistaken(REAL, &levels(8)));
        assert!(reputation.is_mistaken(OTHER, &all));
        // Its values the cities' ids, in another order.
        let values = records(&[&[(1, 6), (2, 3)], &[(1, 7), (2, 1)], &[(1, 8), (2, 2)]]);
        assert!(reputation.is_mistaken(OTHER, &values));
    }

    #[test]
    fn a_list_without_levels_does_not_stand_for_the_reputation() {
        let past = records(&[&[(4, 1), (9, 300)], &[(4, 2), (9, 8)], &[(4, 3), (9, 8)]]);
        // Such as each city beside a submessage, which is left out.
        let bare = records(&[&[(4, 1)], &[(4, 2)], &[(4, 3)]]);
        let mixed = records(&[&[(4, 1), (9, 8)], &[(4, 2), (7, 8)], &[(4, 3), (9, 8)]]);
        for other in [past, bare, mixed] {
            let mut reputation = reputation();
            reputation.is_mistaken(OTHER, &other);
            assert!(!reputation.is_mistaken(REAL, &levels(8)));
        }
    }

    #[test]
    fn a_city_can_lack_its_level() {
        let some = records(&[&[(5, 1), (13, 8)], &[(5, 2)], &[(5, 3), (13, 1)]]);
        assert!(!reputation().is_mistaken(REAL, &some));
    }

    #[test]
    fn a_list_without_every_city_is_not_the_reputation() {
        let two = records(&[&[(5, 1), (13, 8)], &[(5, 2), (13, 8)]]);
        assert!(reputation().is_mistaken(REAL, &two));
    }

    #[test]
    fn only_the_logins_message_is_the_reputation_until_the_next_login() {
        let mut reputation = reputation();
        assert!(!reputation.is_mistaken(REAL, &levels(8)));
        assert!(!reputation.is_mistaken(REAL, &levels(9)));
        assert!(reputation.is_mistaken(OTHER, &levels(5)));
        reputation.new_login();
        assert!(!reputation.is_mistaken(OTHER, &levels(5)));
    }

    #[test]
    fn a_message_upstream_reads_as_something_else_is_left_to_it() {
        let mut reputation = reputation();
        // Another id among them, and three numbers a record.
        let more = records(&[&[(5, 1), (13, 8)], &[(5, 4), (13, 8)]]);
        let wider = records(&[&[(5, 1), (7, 2), (13, 8)], &[(5, 2), (7, 2), (13, 8)]]);
        for found in [
            more,
            wider,
            CommandMatch::Records(RecordsMessage::default()),
        ] {
            assert!(!reputation.is_mistaken(OTHER, &found));
        }
    }
}
