// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Where the player's character is, from the moves the client reports. The command and the
//! messages around a move are renumbered in every game version (7.2 command 24007, 7.3 command
//! 4746), so a move is told by its own shape, which stayed the same: `{1: entity, 2: motion}`,
//! the motion `{1: position, 2: rotation, 3: speed, 4: state}`.

use std::ops::Range;

use teyvatme_protocol::GameCommand;

use super::anecdotes::{Field, Value, parse};

/// The entity ids of characters: the top bits are the kind (1; 2 is a monster, 4 a gadget).
const CHARACTERS: Range<u64> = 1 << 27..2 << 27;

/// How many messages deep a move can be: it comes in a list of combat entries, itself sometimes
/// in a bundle of small commands.
const DEPTH: u32 = 5;

/// A move the client sends within this long after a scene was entered is left out, in milliseconds:
/// for a moment after the server tells of the scene the client goes on reporting the place it left,
/// after a teleport within one scene too (then in more than half of the cases recorded, for up to
/// 1.8 s). Taken as of the new scene, that is a place the character is not at.
const ARRIVING_MS: u64 = 3_000;

/// The scene the character is in, as the server tells of each one entered.
#[derive(Default)]
pub struct InScene {
    /// With when it was entered.
    entered: Option<(u32, u64)>,
}

impl InScene {
    pub fn entered(&mut self, scene: u32, at_ms: u64) {
        self.entered = Some((scene, at_ms));
    }

    /// The scene a move sent at `at_ms` is in: none before the first scene, and none while the
    /// move may still be of the place before.
    pub fn of_move(&self, at_ms: u64) -> Option<u32> {
        let (scene, entered_ms) = self.entered?;
        (at_ms >= entered_ms + ARRIVING_MS).then_some(scene)
    }
}

/// The UID of the player in whose world `scene` was entered, from the server's message of it. That
/// holds a text of four numbers, `<scene>-<UID>-<time>-<count>`. That the UID is the owner's shows
/// in the client's requests about a world's scenes, which name the owner and do not come with every
/// scene entered: in the recordings they always named the same one, in one visit to another
/// player's world too.
pub fn world_owner(message: &[u8], scene: u32) -> Option<u32> {
    parse(message)?.iter().find_map(|field| {
        let Value::Bytes(text) = field.value else {
            return None;
        };
        let numbers = std::str::from_utf8(text).ok()?.split('-');
        let numbers: Vec<u64> = numbers
            .map(|part| part.parse().ok())
            .collect::<Option<_>>()?;
        match numbers[..] {
            [named, owner, _, _] if named == u64::from(scene) => owner.try_into().ok(),
            _ => None,
        }
    })
}

/// The character's place in the scene last entered, in game units (meters).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub scene: u32,
    /// North, height, west.
    pub position: [f32; 3],
}

/// The position in the last move of `commands`, sent by the client.
pub fn moved(commands: &[GameCommand]) -> Option<[f32; 3]> {
    commands
        .iter()
        .rev()
        .filter(|command| command.sent)
        .find_map(|command| last_move(&command.proto_data, DEPTH))
}

fn last_move(bytes: &[u8], depth: u32) -> Option<[f32; 3]> {
    let fields = parse(bytes)?;
    if let Some(found) = character_move(&fields) {
        return Some(found);
    }
    let depth = depth.checked_sub(1)?;
    fields.iter().rev().find_map(|field| match field.value {
        Value::Bytes(body) => last_move(body, depth),
        _ => None,
    })
}

fn character_move(fields: &[Field]) -> Option<[f32; 3]> {
    let entity = fields.iter().find_map(|field| match field.value {
        Value::Varint(id) if field.number == 1 => Some(id),
        _ => None,
    })?;
    if !CHARACTERS.contains(&entity) {
        return None;
    }
    let motion = parse(message(fields, 2)?)?;
    let (position, present) = vector(message(&motion, 1)?)?;
    vector(message(&motion, 2)?)?;
    // A coordinate of exactly 0 is left out; a whole position has none. Keeps out other messages
    // of this outline.
    (present == 3).then_some(position)
}

fn message<'a>(fields: &[Field<'a>], number: u64) -> Option<&'a [u8]> {
    fields.iter().find_map(|field| match field.value {
        Value::Bytes(body) if field.number == number => Some(body),
        _ => None,
    })
}

/// A message of floats numbered 1 to 3, and how many it holds.
fn vector(bytes: &[u8]) -> Option<([f32; 3], usize)> {
    let mut vector = [0.0; 3];
    let fields = parse(bytes)?;
    for field in &fields {
        let Value::Fixed(&[a, b, c, d]) = field.value else {
            return None;
        };
        let at = usize::try_from(field.number).ok()?.checked_sub(1)?;
        let value = f32::from_le_bytes([a, b, c, d]);
        if !value.is_finite() {
            return None;
        }
        *vector.get_mut(at)? = value;
    }
    Some((vector, fields.len()))
}

#[cfg(test)]
mod tests {
    use super::*;

    const CHARACTER: u64 = (1 << 27) + 7;
    const MONSTER: u64 = (2 << 27) + 7;

    fn varint(mut value: u64, out: &mut Vec<u8>) {
        while value > 0x7f {
            out.push((value & 0x7f) as u8 | 0x80);
            value >>= 7;
        }
        out.push(value as u8);
    }

    fn number(field: u64, value: u64) -> Vec<u8> {
        let mut out = Vec::new();
        varint(field << 3, &mut out);
        varint(value, &mut out);
        out
    }

    fn body(field: u64, parts: &[Vec<u8>]) -> Vec<u8> {
        let inner = parts.concat();
        let mut out = Vec::new();
        varint(field << 3 | 2, &mut out);
        varint(inner.len() as u64, &mut out);
        out.extend(inner);
        out
    }

    fn floats(field: u64, values: &[(u64, f32)]) -> Vec<u8> {
        let parts: Vec<Vec<u8>> = values
            .iter()
            .map(|&(field, value)| {
                let mut out = Vec::new();
                varint(field << 3 | 5, &mut out);
                out.extend(value.to_le_bytes());
                out
            })
            .collect();
        body(field, &parts)
    }

    fn motion(position: &[(u64, f32)], facing: f32) -> Vec<u8> {
        body(
            2,
            &[
                floats(1, position),
                floats(2, &[(2, facing)]),
                floats(3, &[]),
                number(4, 5),
            ],
        )
    }

    const HERE: [(u64, f32); 3] = [(1, 10.5), (2, 200.0), (3, -30.25)];

    fn command(sent: bool, proto_data: Vec<u8>) -> GameCommand {
        GameCommand {
            command_id: 999,
            header_len: 0,
            data_len: 0,
            proto_header: Vec::new(),
            proto_data,
            sent,
        }
    }

    #[test]
    fn a_move_right_after_a_scene_is_entered_is_in_no_scene() {
        let mut scene = InScene::default();
        assert_eq!(scene.of_move(5_000), None);
        scene.entered(6, 10_000);
        assert_eq!(scene.of_move(60_000), Some(6));
        // Another one, and the same once more: a teleport within it.
        for (entered, at_ms) in [(11, 60_500), (6, 70_000), (6, 80_000)] {
            scene.entered(entered, at_ms);
            // The place the client had before, reported once more.
            assert_eq!(scene.of_move(at_ms), None);
            assert_eq!(scene.of_move(at_ms + 1_800), None);
            assert_eq!(scene.of_move(at_ms + 3_000), Some(entered));
        }
    }

    #[test]
    fn a_scene_entered_names_the_worlds_owner() {
        let text = |text: &str| body(9, &[text.as_bytes().to_vec()]);
        let entered = |named: &str| [number(1, 100_000_002), text("a-b"), text(named)].concat();
        let named = |named: &str| world_owner(&entered(named), 3);
        assert_eq!(named("3-100000001-1790000000-12"), Some(100_000_001));
        // Of another scene, and texts of another form.
        assert_eq!(named("5-100000001-1790000000-12"), None);
        assert_eq!(named("3-100000001-1790000000"), None);
        assert_eq!(named("3-100000001-now-12"), None);
    }

    #[test]
    fn a_move_is_found_whatever_numbers_the_messages_around_it_have() {
        let moving = [
            number(1, CHARACTER),
            motion(&HERE, -90.0),
            number(3, 123_456),
        ]
        .concat();
        let entry = body(9, &[number(4, 2), body(13, std::slice::from_ref(&moving))]);
        let bundle = body(3, &[number(1, 77), body(2, &[entry])]);
        for wrapped in [moving, bundle] {
            assert_eq!(
                moved(&[command(true, wrapped)]),
                Some([10.5, 200.0, -30.25])
            );
        }
    }

    #[test]
    fn the_last_move_of_a_packet_is_taken() {
        let entry = |entity: u64, east: f32| {
            let place = [(1, east), (2, 1.0), (3, 2.0)];
            body(5, &[number(1, entity), motion(&place, 0.0)])
        };
        let list = [
            entry(CHARACTER, 1.0),
            entry(CHARACTER, 2.0),
            entry(MONSTER, 3.0),
        ]
        .concat();
        assert_eq!(
            moved(&[command(true, list)]).map(|position| position[0]),
            Some(2.0)
        );
    }

    #[test]
    fn other_entities_the_servers_messages_and_part_positions_are_no_move() {
        let at =
            |entity: u64, place: &[(u64, f32)]| [number(1, entity), motion(place, 0.0)].concat();
        assert_eq!(moved(&[command(true, at(MONSTER, &HERE))]), None);
        assert_eq!(moved(&[command(false, at(CHARACTER, &HERE))]), None);
        assert_eq!(moved(&[command(true, at(CHARACTER, &HERE[..2]))]), None);
        assert_eq!(moved(&[command(true, vec![0xff; 40])]), None);
    }
}
