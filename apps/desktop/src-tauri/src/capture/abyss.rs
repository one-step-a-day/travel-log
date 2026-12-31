// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The running Spiral Abyss period's stars, chamber by chamber. Upstream reads the period from
//! `TowerAllDataRsp` and adds its floors' stars up; which chamber lacks one is in the same
//! message, read here once more.
//!
//! By shape, as upstream reads it: the field numbers change with the game version, where a
//! map's are always 1 and 2. The period's floors are the keys of the map from a floor's id to
//! the time it opened, and a floor's record holds its id and a map from a chamber's id to its
//! stars.
//!
//! Neither id tells a number, their order does. A period's floors by id are floors 9 to 12: so
//! in every period of the game's `TowerScheduleExcelConfigData`. A floor's chambers have ids
//! that go up by one (so in every floor of `TowerLevelExcelConfigData`) and are passed in
//! order, so the nth id of a record is the nth chamber.

use std::collections::BTreeMap;

use account::abyss::{CHAMBERS, Chambers, FLOORS, STARS};
use teyvatme_protocol::{ABYSS_FLOOR_IDS, AbyssPeriod};

use super::anecdotes::{Field, Value, parse};

/// The chambers' stars in `payload`, the message upstream read `period` from. None unless they
/// are told whole and add up to the stars upstream counted.
pub fn read(payload: &[u8], period: &AbyssPeriod) -> Option<Chambers> {
    let fields = parse(payload)?;
    let mut lists: BTreeMap<u64, Vec<&[u8]>> = BTreeMap::new();
    for field in &fields {
        if let Value::Bytes(body) = field.value {
            lists.entry(field.number).or_default().push(body);
        }
    }
    let mut opened = lists.iter().filter_map(|(number, list)| {
        let floors: Option<Vec<u64>> = list.iter().map(|body| opened_floor(body, period)).collect();
        Some((*number, floors?))
    });
    let ((opened_in, mut ids), None) = (opened.next()?, opened.next()) else {
        return None;
    };
    ids.sort_unstable();
    ids.dedup();
    if ids.len() != FLOORS {
        return None;
    }
    let mut record_lists = lists
        .iter()
        .filter(|(number, _)| **number != opened_in)
        .filter_map(|(_, list)| {
            let records: Option<Vec<Record>> = list.iter().map(|body| floor_record(body)).collect();
            records
        });
    // A period not entered yet has no records.
    let records = record_lists.next().unwrap_or_default();
    if record_lists.next().is_some() {
        return None;
    }
    let mut floors = [[0; CHAMBERS]; FLOORS];
    for (id, mut stars) in records {
        // The corridor's floors have records too.
        let Ok(floor) = ids.binary_search(&id) else {
            continue;
        };
        stars.sort_unstable();
        let first = stars.first().map_or(0, |(chamber, _)| *chamber);
        for (at, (chamber, won)) in stars.into_iter().enumerate() {
            if chamber.checked_sub(first) != u64::try_from(at).ok() {
                return None;
            }
            *floors[floor].get_mut(at)? = u8::try_from(won).ok()?;
        }
    }
    let read = Chambers {
        start: period.start,
        floors,
    };
    (read.stars() == period.stars).then_some(read)
}

/// A floor's id and its chambers' stars, by the chamber's id.
type Record = (u64, Vec<(u64, u64)>);

/// A message's numbers by field, or None when it holds anything else.
fn numbers(body: &[u8]) -> Option<BTreeMap<u64, u64>> {
    parse(body)?
        .into_iter()
        .map(|field| match field.value {
            Value::Varint(value) => Some((field.number, value)),
            _ => None,
        })
        .collect()
}

/// The floor of a map entry from a floor's id to the time it opened, within the period.
fn opened_floor(body: &[u8], period: &AbyssPeriod) -> Option<u64> {
    let entry = numbers(body)?;
    let (floor, time) = (*entry.get(&1)?, *entry.get(&2)?);
    let within = (u64::from(period.start)..u64::from(period.end)).contains(&time);
    (entry.len() == 2 && ABYSS_FLOOR_IDS.contains(&floor) && within).then_some(floor)
}

/// A floor's record: its id, the one number of it that is a floor's, and the entries of its one
/// map from a chamber's id to its stars. A 0 is left out on the wire, so an entry may lack its
/// stars.
fn floor_record(body: &[u8]) -> Option<Record> {
    let fields = parse(body)?;
    let mut ids = fields.iter().filter_map(|field| match field.value {
        Value::Varint(value) if ABYSS_FLOOR_IDS.contains(&value) => Some(value),
        _ => None,
    });
    let (id, None) = (ids.next()?, ids.next()) else {
        return None;
    };
    let mut maps: BTreeMap<u64, Vec<&Field>> = BTreeMap::new();
    for field in &fields {
        match field.value {
            Value::Bytes(_) => maps.entry(field.number).or_default().push(field),
            Value::Fixed(_) => return None,
            Value::Varint(_) => {}
        }
    }
    let mut star_maps = maps.values().filter_map(|entries| star_map(entries));
    let stars = star_maps.next().unwrap_or_default();
    star_maps.next().is_none().then_some((id, stars))
}

/// A repeated field as a map from a chamber's id to its stars: every entry a chamber, each once,
/// and at least one with stars. None for any other field.
fn star_map(entries: &[&Field]) -> Option<Vec<(u64, u64)>> {
    let mut stars = Vec::new();
    for entry in entries {
        let Value::Bytes(body) = entry.value else {
            return None;
        };
        let entry = numbers(body)?;
        let chamber = *entry.get(&1)?;
        let won = entry.get(&2).copied();
        if entry.len() != 1 + usize::from(won.is_some())
            || won.is_some_and(|won| won > u64::from(STARS))
            || stars.iter().any(|(other, _)| *other == chamber)
        {
            return None;
        }
        stars.push((chamber, won));
    }
    stars.iter().any(|(_, won)| won.is_some()).then(|| {
        stars
            .into_iter()
            .map(|(chamber, won)| (chamber, won.unwrap_or(0)))
            .collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn varint(number: u64, value: u64) -> Field<'static> {
        Field {
            number,
            value: Value::Varint(value),
        }
    }

    fn message(fields: &[Field]) -> Vec<u8> {
        super::super::anecdotes::encode(fields.iter()).unwrap()
    }

    fn entry(key: u64, value: u64) -> Vec<u8> {
        if value == 0 {
            message(&[varint(1, key)])
        } else {
            message(&[varint(1, key), varint(2, value)])
        }
    }

    /// A floor's record as the game sends it: its id among other numbers, its stars by the
    /// chamber's id, and what each chamber passed met.
    fn record(floor: u64, stars: &[(u64, u64)]) -> Vec<u8> {
        let entries: Vec<Vec<u8>> = stars.iter().map(|(c, won)| entry(*c, *won)).collect();
        let met: Vec<Vec<u8>> = stars
            .iter()
            .map(|(chamber, _)| {
                message(&[
                    varint(2, *chamber),
                    Field {
                        number: 9,
                        value: Value::Bytes(&[1, 2, 3]),
                    },
                ])
            })
            .collect();
        let mut fields = vec![varint(2, floor), varint(4, 3)];
        fields.extend(entries.iter().map(|body| Field {
            number: 11,
            value: Value::Bytes(body),
        }));
        fields.extend(met.iter().map(|body| Field {
            number: 14,
            value: Value::Bytes(body),
        }));
        message(&fields)
    }

    const START: u32 = 1_800_000_000;
    const END: u32 = START + 30 * 86_400;

    /// The period's message: its two times, the floors opened and the records.
    fn tower(open: &[u64], records: &[Vec<u8>]) -> Vec<u8> {
        let opened: Vec<Vec<u8>> = open
            .iter()
            .map(|floor| entry(*floor, u64::from(START)))
            .collect();
        let mut fields = vec![
            varint(3, u64::from(START)),
            varint(6, u64::from(END)),
            varint(8, 124),
        ];
        fields.extend(opened.iter().map(|body| Field {
            number: 5,
            value: Value::Bytes(body),
        }));
        fields.extend(records.iter().map(|body| Field {
            number: 13,
            value: Value::Bytes(body),
        }));
        message(&fields)
    }

    fn period(stars: u32) -> AbyssPeriod {
        AbyssPeriod {
            start: START,
            end: END,
            stars,
            max_stars: 36,
        }
    }

    const OPEN: [u64; 4] = [1140, 1134, 1141, 1135];

    #[test]
    fn reads_each_chamber_of_the_floors_in_order() {
        let records = [
            // The corridor's, which is not the period's.
            record(1008, &[(22, 3), (23, 3), (24, 3)]),
            record(1141, &[(421, 2)]),
            record(1134, &[(400, 3), (401, 3), (402, 3)]),
            record(1140, &[(420, 1), (418, 3), (419, 3)]),
            // A chamber cleared without a star.
            record(1135, &[(403, 3), (404, 0), (405, 2)]),
        ];
        let read = read(&tower(&OPEN, &records), &period(23)).unwrap();
        assert_eq!(read.start, START);
        assert_eq!(read.floors, [[3, 3, 3], [3, 0, 2], [3, 3, 1], [2, 0, 0]]);
    }

    #[test]
    fn a_period_not_entered_has_no_stars() {
        let read = read(&tower(&OPEN, &[]), &period(0)).unwrap();
        assert_eq!(read.floors, [[0; 3]; 4]);
    }

    #[test]
    fn is_not_read_unless_the_stars_add_up_to_upstreams() {
        let records = [record(1134, &[(400, 3), (401, 3), (402, 3)])];
        assert!(read(&tower(&OPEN, &records), &period(9)).is_some());
        assert!(read(&tower(&OPEN, &records), &period(8)).is_none());
    }

    #[test]
    fn is_not_read_with_other_than_four_floors_or_chambers_out_of_place() {
        let records = [record(1134, &[(400, 3)])];
        assert!(read(&tower(&OPEN[..3], &records), &period(3)).is_none());
        let fourth = [record(1134, &[(400, 1), (401, 1), (402, 1), (403, 1)])];
        assert!(read(&tower(&OPEN, &fourth), &period(4)).is_none());
        let apart = [record(1134, &[(400, 2), (402, 1)])];
        assert!(read(&tower(&OPEN, &apart), &period(3)).is_none());
        assert!(read(&[0xff], &period(0)).is_none());
    }

    #[test]
    fn serializes_as_the_export_carries_it() {
        let read = read(&tower(&OPEN, &[record(1134, &[(400, 3)])]), &period(3)).unwrap();
        assert_eq!(
            serde_json::to_string(&read).unwrap(),
            format!(r#"{{"start":{START},"floors":[[3,0,0],[0,0,0],[0,0,0],[0,0,0]]}}"#)
        );
    }
}
