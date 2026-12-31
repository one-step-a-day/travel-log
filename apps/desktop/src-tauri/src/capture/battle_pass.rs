// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The Battle Pass (BattlePassCurScheduleUpdateNotify and BattlePassAllDataNotify).
//! No upstream matcher reads these, so the server's schedule is read by shape
//! here and carried into the export as `mg_battle_pass`.
//!
//! The field numbers below are the 7.3 and 7.2 clients', mapped from their
//! generated protos' field name tokens. The schedule is only believed when
//! the product ids, schedule id, week timestamps and level all agree.

use std::collections::HashMap;

use serde::Serialize;
use teyvatme_protocol::GameCommand;

use super::anecdotes::{Value, parse};

#[derive(Clone, Copy)]
struct Layout {
    product: u64,
    level: u64,
    begin: u64,
    end: u64,
    point: u64,
    extra_paid: u64,
    unlock: u64,
    schedule_id: u64,
}

const LAYOUTS: [Layout; 2] = [
    // OSRELWin7.3.0
    Layout {
        product: 5,
        level: 14,
        begin: 10,
        end: 7,
        point: 4,
        extra_paid: 8,
        unlock: 9,
        schedule_id: 13,
    },
    // OSRELWin7.2.0
    Layout {
        product: 4,
        level: 5,
        begin: 9,
        end: 10,
        point: 3,
        extra_paid: 11,
        unlock: 13,
        schedule_id: 15,
    },
];

const MAX_LEVEL: u64 = 50;
const MIN_TIME: u64 = 1_500_000_000;
const MAX_TIME: u64 = 2_200_000_000;
const MIN_SPAN: u64 = 15 * 86_400;
const MAX_SPAN: u64 = 70 * 86_400;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BattlePass {
    pub schedule_id: u32,
    pub level: u32,
    pub point: u32,
    pub begin_time: u32,
    pub end_time: u32,
    pub unlock_status: u32,
    pub extra_paid: bool,
}

#[derive(Default)]
pub struct BattlePassWatch {
    current: Option<BattlePass>,
}

impl BattlePassWatch {
    pub fn new_login(&mut self) {
        self.current = None;
    }

    pub fn current(&self) -> Option<&BattlePass> {
        self.current.as_ref()
    }

    pub fn observe(&mut self, commands: &[GameCommand]) -> bool {
        let mut changed = false;
        for command in commands.iter().filter(|command| !command.sent) {
            if let Some(next) = parse_command(&command.proto_data)
                && self.current.as_ref() != Some(&next)
            {
                // A point tick changes nothing the report shows; only a visible
                // field should start a new export batch.
                let visible = self.current.as_ref().is_none_or(|previous| {
                    previous.schedule_id != next.schedule_id
                        || previous.level != next.level
                        || previous.begin_time != next.begin_time
                        || previous.end_time != next.end_time
                        || previous.unlock_status != next.unlock_status
                        || previous.extra_paid != next.extra_paid
                });
                self.current = Some(next);
                changed |= visible;
            }
        }
        changed
    }
}

fn fields_map(bytes: &[u8]) -> Option<HashMap<u64, Vec<Value<'_>>>> {
    let mut map: HashMap<u64, Vec<Value<'_>>> = HashMap::new();
    for field in parse(bytes)? {
        map.entry(field.number).or_default().push(field.value);
    }
    Some(map)
}

fn uint(map: &HashMap<u64, Vec<Value<'_>>>, number: u64) -> Option<u64> {
    match map.get(&number)?.as_slice() {
        [Value::Varint(value)] => Some(*value),
        _ => None,
    }
}

fn optional_uint(map: &HashMap<u64, Vec<Value<'_>>>, number: u64) -> Option<u64> {
    match map.get(&number) {
        None => Some(0),
        Some(values) => match values.as_slice() {
            [Value::Varint(value)] => Some(*value),
            _ => None,
        },
    }
}

fn optional_bool(map: &HashMap<u64, Vec<Value<'_>>>, number: u64) -> Option<bool> {
    match optional_uint(map, number)? {
        0 => Some(false),
        1 => Some(true),
        _ => None,
    }
}

fn product_ok(value: &Value<'_>) -> bool {
    let Value::Bytes(body) = value else {
        return false;
    };
    let Some(fields) = parse(body) else {
        return false;
    };
    let mut count = 0;
    for field in fields {
        let Value::Bytes(text) = field.value else {
            return false;
        };
        if text.is_empty() || text.len() > 80 || !text.iter().all(|byte| byte.is_ascii_graphic()) {
            return false;
        }
        count += 1;
    }
    (1..=8).contains(&count)
}

fn schedule_id_ok(id: u64) -> bool {
    id == 9998 || ((1000..=9900).contains(&id) && id.is_multiple_of(100))
}

fn parse_schedule(bytes: &[u8]) -> Option<BattlePass> {
    let map = fields_map(bytes)?;
    LAYOUTS
        .iter()
        .find_map(|layout| parse_schedule_with(&map, *layout))
}

fn parse_schedule_with(
    map: &std::collections::HashMap<u64, Vec<Value<'_>>>,
    layout: Layout,
) -> Option<BattlePass> {
    let product = map.get(&layout.product)?.as_slice();
    if product.len() != 1 || !product_ok(&product[0]) {
        return None;
    }
    let schedule_id = uint(map, layout.schedule_id)?;
    let begin = uint(map, layout.begin)?;
    let end = uint(map, layout.end)?;
    let level = optional_uint(map, layout.level)?;
    let point = optional_uint(map, layout.point)?;
    let unlock_status = optional_uint(map, layout.unlock)?;
    let extra_paid = optional_bool(map, layout.extra_paid)?;
    if !schedule_id_ok(schedule_id)
        || !(MIN_TIME..=MAX_TIME).contains(&begin)
        || !(MIN_TIME..=MAX_TIME).contains(&end)
        || end <= begin
        || !(MIN_SPAN..=MAX_SPAN).contains(&(end - begin))
        || level > MAX_LEVEL
        || point > 100_000
        || unlock_status > 2
    {
        return None;
    }
    Some(BattlePass {
        schedule_id: u32::try_from(schedule_id).ok()?,
        level: u32::try_from(level).ok()?,
        point: u32::try_from(point).ok()?,
        begin_time: u32::try_from(begin).ok()?,
        end_time: u32::try_from(end).ok()?,
        unlock_status: u32::try_from(unlock_status).ok()?,
        extra_paid,
    })
}

/// The schedule inside BattlePassCurScheduleUpdateNotify or
/// BattlePassAllDataNotify, whichever wrapper the message is.
pub fn parse_command(raw: &[u8]) -> Option<BattlePass> {
    let fields = parse(raw)?;
    fields.into_iter().find_map(|field| match field.value {
        Value::Bytes(body) => parse_schedule(body),
        _ => None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn varint(mut value: u64, out: &mut Vec<u8>) {
        loop {
            let byte = (value & 0x7f) as u8;
            value >>= 7;
            if value == 0 {
                out.push(byte);
                return;
            }
            out.push(byte | 0x80);
        }
    }

    fn put_varint(number: u64, value: u64, out: &mut Vec<u8>) {
        varint(number << 3, out);
        varint(value, out);
    }

    fn put_bytes(number: u64, body: &[u8], out: &mut Vec<u8>) {
        varint(number << 3 | 2, out);
        varint(body.len() as u64, out);
        out.extend_from_slice(body);
    }

    fn product_ids() -> Vec<u8> {
        let mut out = Vec::new();
        for (number, value) in [
            (1, "bp_normal_1"),
            (4, "bp_extra_1"),
            (5, "bp_normal_discount"),
            (7, "bp_extra_discount"),
            (8, "bp_upgrade"),
        ] {
            put_bytes(number, value.as_bytes(), &mut out);
        }
        out
    }

    fn schedule_with(layout: Layout, level: u64, unlock: u64, extra: bool) -> Vec<u8> {
        let mut out = Vec::new();
        put_bytes(layout.product, &product_ids(), &mut out);
        put_varint(layout.level, level, &mut out);
        put_varint(layout.begin, 1_796_000_000, &mut out);
        put_varint(layout.end, 1_799_600_000, &mut out);
        if extra {
            put_varint(layout.extra_paid, 1, &mut out);
        }
        put_varint(layout.unlock, unlock, &mut out);
        put_varint(layout.schedule_id, 7200, &mut out);
        out
    }

    fn schedule(level: u64, unlock: u64, extra: bool) -> Vec<u8> {
        schedule_with(LAYOUTS[1], level, unlock, extra)
    }

    fn wrapper(schedule: &[u8]) -> Vec<u8> {
        let mut payload = Vec::new();
        // A notify wrapper: the schedule under one field, a flag beside it.
        put_bytes(12, schedule, &mut payload);
        put_varint(3, 1, &mut payload);
        payload
    }

    fn command(sent: bool, schedule: &[u8]) -> GameCommand {
        let payload = wrapper(schedule);
        GameCommand {
            command_id: 1,
            header_len: 0,
            data_len: payload.len() as u32,
            proto_header: Vec::new(),
            proto_data: payload,
            sent,
        }
    }

    #[test]
    fn reads_a_battle_pass_schedule_from_a_notify() {
        let pass = parse_command(&wrapper(&schedule(17, 2, false))).expect("schedule");
        assert_eq!(pass.schedule_id, 7200);
        assert_eq!(pass.level, 17);
        assert_eq!(pass.begin_time, 1_796_000_000);
        assert_eq!(pass.end_time, 1_799_600_000);
        assert_eq!(pass.unlock_status, 2);
        assert!(!pass.extra_paid);
    }

    #[test]
    fn reads_the_7_3_layout_too() {
        let pass =
            parse_command(&wrapper(&schedule_with(LAYOUTS[0], 23, 2, true))).expect("7.3 schedule");
        assert_eq!(pass.schedule_id, 7200);
        assert_eq!(pass.level, 23);
        assert_eq!(pass.unlock_status, 2);
        assert!(pass.extra_paid);
    }

    #[test]
    fn the_watch_keeps_the_latest_schedule_and_ignores_client_messages() {
        let mut watch = BattlePassWatch::default();
        assert!(!watch.observe(&[command(true, &schedule(17, 2, false))]));
        assert!(watch.observe(&[command(false, &schedule(17, 2, false))]));
        assert!(!watch.observe(&[command(false, &schedule(17, 2, false))]));
        assert!(watch.observe(&[command(false, &schedule(18, 2, true))]));
        assert_eq!(
            watch.current().map(|pass| (pass.level, pass.extra_paid)),
            Some((18, true))
        );
        assert!(!watch.observe(&[command(false, &schedule(18, 2, true))]));
        watch.new_login();
        assert_eq!(watch.current(), None);
    }

    #[test]
    fn a_point_tick_updates_the_reading_without_a_new_export() {
        fn with_point(level: u64, unlock: u64, point: u64) -> Vec<u8> {
            let mut out = Vec::new();
            let layout = LAYOUTS[1];
            put_bytes(layout.product, &product_ids(), &mut out);
            put_varint(layout.level, level, &mut out);
            put_varint(layout.begin, 1_796_000_000, &mut out);
            put_varint(layout.end, 1_799_600_000, &mut out);
            put_varint(layout.point, point, &mut out);
            put_varint(layout.unlock, unlock, &mut out);
            put_varint(layout.schedule_id, 7200, &mut out);
            out
        }
        let mut watch = BattlePassWatch::default();
        assert!(watch.observe(&[command(false, &with_point(17, 2, 40))]));
        assert!(!watch.observe(&[command(false, &with_point(17, 2, 55))]));
        assert_eq!(watch.current().expect("kept").point, 55);
        assert!(watch.observe(&[command(false, &with_point(18, 2, 55))]));
    }

    #[test]
    fn rejects_messages_that_do_not_agree() {
        assert!(parse_command(&[0x08, 0x01]).is_none());
        // Wrong schedule id.
        let mut rebuilt = Vec::new();
        put_bytes(4, &product_ids(), &mut rebuilt);
        put_varint(5, 17, &mut rebuilt);
        put_varint(9, 1_796_000_000, &mut rebuilt);
        put_varint(10, 1_799_600_000, &mut rebuilt);
        put_varint(13, 2, &mut rebuilt);
        put_varint(15, 1234, &mut rebuilt);
        let bad = rebuilt;
        assert!(parse_command(&wrapper(&bad)).is_none());
        // End before begin.
        let mut bad = Vec::new();
        put_bytes(4, &product_ids(), &mut bad);
        put_varint(5, 17, &mut bad);
        put_varint(9, 1_799_600_000, &mut bad);
        put_varint(10, 1_796_000_000, &mut bad);
        put_varint(13, 2, &mut bad);
        put_varint(15, 7200, &mut bad);
        assert!(parse_command(&wrapper(&bad)).is_none());
    }
}
