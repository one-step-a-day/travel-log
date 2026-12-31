// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The events running. The game sends the whole list once a login, and later
//! one event at a time as it moves on (in 7.2 command 3191: the weekly training event once
//! resin is spent, a trial character after its trial). Upstream reads such an
//! update as the whole list and drops every other event till the next login,
//! so each list is merged into the login's list held here before it is
//! applied. An event that ends stays in the list; the pages leave it out by
//! its end.
//!
//! The progress counters are read here too. Upstream drops all of an event's when one of them holds
//! a message, as the unfinished ones do since 7.3. And when none has counted past 1, it can take
//! the progress for the claimed flag, so rewards not yet claimed would count as claimed.

use std::collections::BTreeMap;

use teyvatme_protocol::{CommandMatch, EventInfo, EventWatcher};

use super::anecdotes::{Field, Value, parse};

#[derive(Default)]
pub struct Events {
    held: Option<BTreeMap<u32, EventInfo>>,
}

impl Events {
    /// A new login: its own list starts over.
    pub fn new_login(&mut self) {
        self.held = None;
    }

    /// Puts every events list in `classified` together with the one held,
    /// what it says winning; an update of the same run without progress
    /// counters keeps those held, as upstream reads none from it.
    pub fn merge(&mut self, classified: &mut [(u16, CommandMatch)]) {
        for (_, found) in classified.iter_mut() {
            let CommandMatch::Events(list) = found else {
                continue;
            };
            let mut merged = self.held.take().unwrap_or_default();
            for (id, event) in list.iter() {
                let mut event = event.clone();
                // Only for the same run: a new run's counters start over.
                if event.watchers.is_empty()
                    && let Some(held) = merged
                        .get(id)
                        .filter(|held| held.schedule == event.schedule)
                {
                    event.watchers = held.watchers.clone();
                }
                merged.insert(*id, event);
            }
            list.clone_from(&merged);
            self.held = Some(merged);
        }
    }
}

/// Puts the counters `payload` holds into the events upstream read from it.
pub fn read_counters(found: &mut [(u16, CommandMatch)], payload: &[u8]) {
    for (_, found) in found {
        let CommandMatch::Events(list) = found else {
            continue;
        };
        for sent in parse(payload).unwrap_or_default() {
            let Value::Bytes(sent) = sent.value else {
                continue;
            };
            let fields = parse(sent).unwrap_or_default();
            let holds = |number: u32| {
                fields
                    .iter()
                    .any(|field| matches!(field.value, Value::Varint(n) if n == u64::from(number)))
            };
            if let Some((id, event)) = list
                .iter_mut()
                .find(|(id, event)| holds(**id) && holds(event.schedule))
                && let Some(counters) = counters(*id, &fields)
            {
                event.watchers = counters;
            }
        }
    }
}

/// The counters of event `id`: the field with one in it holds nothing else.
fn counters(id: u32, fields: &[Field]) -> Option<BTreeMap<u32, EventWatcher>> {
    let bodies = || {
        fields.iter().filter_map(|field| match field.value {
            Value::Bytes(body) => Some((field.number, counter(id, body))),
            _ => None,
        })
    };
    let (number, _) = bodies().find(|(_, counter)| counter.is_some())?;
    bodies()
        .filter(|(other, _)| *other == number)
        .map(|(_, counter)| counter)
        .collect()
}

/// A counter of event `event`: its id (a 1, the event's id and its place), the total, the progress
/// unless it is 0, and a 1 once claimed. One claimed always has its progress too, so how many
/// numbers there are tells what they are; the field numbers change with every game version. An
/// unfinished one may also hold a message. An event's own details can look alike, but have no such
/// id or hold a time.
fn counter(event: u32, body: &[u8]) -> Option<(u32, EventWatcher)> {
    let (mut numbers, mut messages) = (Vec::new(), 0);
    for field in parse(body)? {
        match field.value {
            Value::Varint(n @ 0..1_000_000_000) => numbers.push(n as u32),
            Value::Bytes(_) => messages += 1,
            _ => return None,
        }
    }
    let own = format!("1{event}");
    let at = numbers
        .iter()
        .position(|n| *n >= 100_000 && n.to_string().starts_with(&own))?;
    let id = numbers.swap_remove(at);
    numbers.sort_unstable_by(|a, b| b.cmp(a));
    let (total, progress, claimed) = match numbers[..] {
        [total] => (total, 0, false),
        [total, progress] => (total, progress, false),
        [total, progress, 1] => (total, progress, true),
        _ => return None,
    };
    (messages <= 1).then_some((
        id,
        EventWatcher {
            progress,
            total,
            claimed,
        },
    ))
}

#[cfg(test)]
mod tests {
    use teyvatme_protocol::matches_activity_info_rsp;

    use super::super::anecdotes::encode;
    use super::*;

    fn event(schedule: u32, watchers: &[(u32, u32)]) -> EventInfo {
        EventInfo {
            schedule,
            start: 1,
            end: 2,
            watchers: watchers
                .iter()
                .map(|&(id, progress)| {
                    let watcher = EventWatcher {
                        progress,
                        total: 5,
                        claimed: false,
                    };
                    (id, watcher)
                })
                .collect(),
        }
    }

    fn list(found: &CommandMatch) -> Vec<(u32, u32, usize)> {
        let CommandMatch::Events(list) = found else {
            panic!("not an events list");
        };
        list.iter()
            .map(|(id, event)| (*id, event.schedule, event.watchers.len()))
            .collect()
    }

    #[test]
    fn an_update_of_one_event_keeps_the_rest_of_the_login_list() {
        let mut events = Events::default();
        let login = BTreeMap::from([
            (5002, event(5_002_001, &[])),
            (5294, event(5_294_001, &[])),
            (5352, event(5_352_001, &[(1, 3)])),
        ]);
        let mut first = vec![(26746, CommandMatch::Events(login))];
        events.merge(&mut first);
        assert_eq!(list(&first[0].1).len(), 3);

        // One event moved on: its own fields win, the others stay.
        let update = BTreeMap::from([(5294, event(5_294_002, &[]))]);
        let mut second = vec![(3191, CommandMatch::Events(update))];
        events.merge(&mut second);
        assert_eq!(
            list(&second[0].1),
            vec![
                (5002, 5_002_001, 0),
                (5294, 5_294_002, 0),
                (5352, 5_352_001, 1)
            ]
        );

        // An update without counters keeps the ones held, for the same run only.
        let bare = BTreeMap::from([(5352, event(5_352_001, &[]))]);
        let mut third = vec![(3191, CommandMatch::Events(bare))];
        events.merge(&mut third);
        assert_eq!(list(&third[0].1)[2], (5352, 5_352_001, 1));
        let next_run = BTreeMap::from([(5352, event(5_352_002, &[]))]);
        let mut fourth = vec![(3191, CommandMatch::Events(next_run))];
        events.merge(&mut fourth);
        assert_eq!(list(&fourth[0].1)[2], (5352, 5_352_002, 0));
    }

    fn message(fields: &[(u64, Value<'_>)]) -> Vec<u8> {
        let fields: Vec<_> = fields
            .iter()
            .map(|&(number, value)| Field { number, value })
            .collect();
        encode(fields.iter()).unwrap()
    }

    /// Event `id` as 7.3 sends it: its counters in `5`, its own details in `33`.
    fn sent(id: u64, counters: &[Vec<u8>], details: &[u8]) -> Vec<u8> {
        let mut fields = vec![
            (1, Value::Varint(id)),
            (2, Value::Varint(id * 1_000 + 1)),
            (3, Value::Varint(1_790_000_000)),
            (4, Value::Varint(1_791_000_000)),
        ];
        fields.extend(counters.iter().map(|counter| (5, Value::Bytes(counter))));
        fields.push((33, Value::Bytes(details)));
        message(&fields)
    }

    /// Counter `place` of event `id` as 7.3 sends it: `14` its id, `15` the total, `5` the
    /// progress, `9` claimed, `6` a message while it is unfinished.
    fn sent_counter(id: u64, place: u64, progress: u64, total: u64, claimed: bool) -> Vec<u8> {
        let own = 10_000_000 + id * 1_000 + place;
        let mut fields = vec![(14, Value::Varint(own)), (15, Value::Varint(total))];
        if progress > 0 {
            fields.push((5, Value::Varint(progress)));
        }
        if claimed {
            fields.push((9, Value::Varint(1)));
        }
        if progress < total {
            fields.push((6, Value::Bytes(&[0x0a, 0x02, 0x08, 0x01])));
        }
        message(&fields)
    }

    fn payload(events: &[Vec<u8>]) -> Vec<u8> {
        let fields: Vec<_> = events
            .iter()
            .map(|event| (13, Value::Bytes(event)))
            .collect();
        message(&fields)
    }

    fn read(payload: &[u8]) -> BTreeMap<u32, EventInfo> {
        let list = matches_activity_info_rsp(payload).unwrap();
        let mut found = vec![(1, CommandMatch::Events(list))];
        read_counters(&mut found, payload);
        let Some((_, CommandMatch::Events(list))) = found.pop() else {
            panic!("not an events list");
        };
        list
    }

    /// What is read of event 5354 with these counters, given as (progress, total, claimed).
    fn read_back(counters: &[(u64, u64, bool)]) -> Vec<(u64, u64, bool)> {
        let counters: Vec<_> = (1..)
            .zip(counters)
            .map(|(place, &(progress, total, claimed))| {
                sent_counter(5354, place, progress, total, claimed)
            })
            .collect();
        read(&payload(&[sent(5354, &counters, &[])]))[&5354]
            .watchers
            .values()
            .map(|read| (read.progress.into(), read.total.into(), read.claimed))
            .collect()
    }

    #[test]
    fn counters_are_read_as_the_game_sends_them() {
        for counters in [
            // Unfinished ones, which hold a message.
            &[(1, 8, false)][..],
            &[(0, 1, false), (0, 1, false)],
            &[(1, 1, true), (20, 20, true), (7, 40, false), (0, 1, false)],
            &[(1, 1, false), (0, 1, false), (0, 1, false)],
            // All finished: no messages, and nothing past 1 to know the progress by.
            &[(1, 1, false)],
            &[(1, 1, false), (1, 1, false), (1, 1, false)],
            &[(1, 1, true), (1, 1, false)],
            &[(1, 1, true), (1, 1, true)],
        ] {
            assert_eq!(read_back(counters), counters);
        }
    }

    #[test]
    fn each_event_of_a_list_gets_its_own_counters() {
        let list = read(&payload(&[
            sent(5354, &[sent_counter(5354, 1, 1, 1, true)], &[]),
            sent(5360, &[], &[]),
            sent(5355, &[sent_counter(5355, 1, 0, 1, false)], &[]),
        ]));
        let ids = |id: u32| list[&id].watchers.keys().copied().collect::<Vec<_>>();
        assert_eq!(ids(5354), [15_354_001]);
        assert!(ids(5360).is_empty());
        assert_eq!(ids(5355), [15_355_001]);
        assert_eq!(list[&5354].schedule, 5_354_001);
    }

    #[test]
    fn details_of_an_event_are_not_counters() {
        let nested = (10, Value::Bytes(&[0x08, 0x01][..]));
        let character = message(&[
            (6, Value::Varint(10_000_109)),
            (8, Value::Varint(3)),
            nested,
        ]);
        let timed = message(&[
            (6, Value::Varint(15_294_001)),
            (5, Value::Varint(1_790_500_000)),
            nested,
        ]);
        for details in [character, timed] {
            let list = read(&payload(&[sent(5294, &[], &details)]));
            assert!(list[&5294].watchers.is_empty());
        }
    }

    #[test]
    fn a_new_login_starts_its_list_over() {
        let mut events = Events::default();
        let mut first = vec![(
            26746,
            CommandMatch::Events(BTreeMap::from([(1, event(1001, &[]))])),
        )];
        events.merge(&mut first);
        events.new_login();
        let mut next = vec![(
            26746,
            CommandMatch::Events(BTreeMap::from([(2, event(2001, &[]))])),
        )];
        events.merge(&mut next);
        assert_eq!(list(&next[0].1), vec![(2, 2001, 0)]);
    }
}
