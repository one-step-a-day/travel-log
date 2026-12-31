// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use teyvatme_protocol::{EntityAppear, ItemHint};

use super::*;

pub const ME: Option<u32> = Some(100_000_001);
const TEYVAT: u32 = 3;
const ENKANOMIYA: u32 = 5;
const CHEST: u32 = 1;
const PLANT: u32 = 2;
const OCULUS: u32 = 70_590_004;
const OCULUS_ITEM: u32 = 107_001;
/// Of the regional collectibles, one gadget gives two items and two give the same.
const AGATE: u32 = 70_590_031;
const AGATE_ITEM: u32 = 107_010;
const CLUSTER: u32 = 73_077_130;
const CLUSTER_ITEM: u32 = 107_033;
const MEMORY_FACTOR: u32 = 107_034;
const PLUME: u32 = 70_590_076;
const PLUME_ITEM: u32 = 107_022;
const WINGDROP: u32 = 73_168_009;
const MOVING_WINGDROP: u32 = 73_168_017;
const WINGDROP_ITEM: u32 = 107_036;
/// The gadgets and what each gives, by kind.
const COLLECTIBLES: [(u32, &[u32]); 14] = [
    (OCULUS, &[OCULUS_ITEM]),
    (AGATE, &[AGATE_ITEM]),
    // Key Sigils.
    (70_590_049, &[100_934]),
    (70_590_050, &[100_935]),
    (70_590_051, &[100_936]),
    (70_590_052, &[100_937]),
    (70_590_053, &[100_938]),
    // Lumenspar, Lumenstone Ore, Plume of Purifying Light, Spirit Carp.
    (70_590_057, &[107_016]),
    (70_290_305, &[101_644]),
    (PLUME, &[PLUME_ITEM]),
    (70_590_084, &[107_026]),
    (CLUSTER, &[CLUSTER_ITEM, MEMORY_FACTOR]),
    // Shadow Wingdrops.
    (WINGDROP, &[WINGDROP_ITEM]),
    (MOVING_WINGDROP, &[WINGDROP_ITEM]),
];
const LOCKED: u32 = 101;
/// Long enough after the scene was entered.
pub const T: u64 = 100_000;
const AT: [f32; 3] = [1000.0, 200.0, 1000.0];

fn place(north: f32, height: f32, west: f32) -> Place {
    Place {
        scene: TEYVAT,
        position: [north, height, west],
    }
}

fn appear(gadget: u32, position: [f32; 3]) -> CommandMatch {
    appear_in(0, gadget, position)
}

fn appear_in(state: u32, gadget: u32, position: [f32; 3]) -> CommandMatch {
    appear_all(&[(state, gadget, position)])
}

/// Things that come at once, each in its state, with configs from 1 up.
fn appear_all(things: &[(u32, u32, [f32; 3])]) -> CommandMatch {
    let gadgets = (1..)
        .zip(things)
        .map(|(config, &(state, gadget, position))| GadgetSighting {
            entity: config,
            gadget,
            group: 133_000_001,
            config,
            state,
            position,
        });
    CommandMatch::Gadgets(EntityAppear {
        gadgets: gadgets.collect(),
        ..EntityAppear::default()
    })
}

fn note(explorer: &mut Explorer, found: &CommandMatch, at_ms: u64) {
    explorer.note(found, at_ms, &ids());
}

fn ids() -> Ids {
    Ids {
        chests: HashSet::from([CHEST]),
        items: COLLECTIBLES
            .map(|(gadget, items)| (gadget, items.to_vec()))
            .into(),
    }
}

/// The state the thing came in, and whether it appeared beside the character.
fn came(explorer: &Explorer) -> (u32, bool) {
    let came = explorer.login.came.get(&(133_000_001, 1));
    came.map_or((0, false), |came| (came.state, came.appeared))
}

fn opened(scene: u32, config: u32) -> CommandMatch {
    CommandMatch::ChestOpening(ChestOpening {
        group: 133_000_001,
        others: [(1, scene.min(config)), (2, scene.max(config))],
        sent_ms: None,
    })
}

fn gave(item: u32) -> CommandMatch {
    gave_for(GATHERED, &[item])
}

fn gave_for(reason: u32, items: &[u32]) -> CommandMatch {
    CommandMatch::ItemHint(ItemHint {
        reason,
        items: items.iter().map(|item| (*item, 1)).collect(),
        sent_ms: None,
    })
}

/// The configs of what is told as taken by `at_ms`, in order.
fn taken(explorer: &mut Explorer, at_ms: u64) -> Vec<u32> {
    let things = told(explorer, at_ms).collectibles.into_iter();
    things
        .filter(|thing| thing.taken_at.is_some())
        .map(|thing| thing.config)
        .collect()
}

/// Enters Teyvat, where something far from [`AT`] comes at once.
fn enter(explorer: &mut Explorer, at_ms: u64) {
    explorer.entered(Some(TEYVAT));
    note(explorer, &appear(PLANT, [0.0; 3]), at_ms);
}

/// In the player's own world.
fn explorer() -> Explorer {
    let mut explorer = Explorer::default();
    explorer.new_login(1);
    enter(&mut explorer, 1);
    explorer.login.ground_news.clear();
    explorer
}

/// In the player's own world at [`T`], having walked a cube.
pub fn underway() -> Explorer {
    let mut explorer = explorer();
    explorer.moved(place(1040.0, 200.0, 1000.0), T);
    explorer
}

/// Whether a chest that comes and is opened at `at_ms` is told as opened.
pub fn opens_a_chest(explorer: &mut Explorer, at_ms: u64) -> bool {
    opens(explorer, &ids(), CHEST, at_ms)
}

/// As [`opens_a_chest`], for the gadget `chest` where chests are told by `ids`.
pub fn opens(explorer: &mut Explorer, ids: &Ids, chest: u32, at_ms: u64) -> bool {
    for message in [appear(chest, AT), opened(TEYVAT, 1)] {
        explorer.note(&message, at_ms, ids);
    }
    let news = explorer.take(at_ms).collectibles;
    news.iter().any(|thing| thing.taken_at.is_some())
}

/// What is told by `at_ms`, the server having gone on until then.
fn told(explorer: &mut Explorer, at_ms: u64) -> WorldNews {
    explorer.received(at_ms);
    explorer.take(at_ms)
}

/// The cubes walked told by `at_ms`, the server having gone on until then.
fn cubes(explorer: &mut Explorer, at_ms: u64) -> Vec<Cube> {
    let walked = told(explorer, at_ms).walked.into_iter();
    walked.map(|(cube, _)| cube).collect()
}

fn cube(north: f32, height: f32, west: f32) -> Cube {
    Cube::of(TEYVAT, [north, height, west])
}

#[test]
fn a_cube_walked_is_told_once_a_login_after_all_around_had_the_time_to_come() {
    let mut explorer = explorer();
    explorer.moved(place(-1.0, 205.0, 250.0), T);
    assert!(cubes(&mut explorer, T + WAIT_MS - 1).is_empty());
    let news = told(&mut explorer, T + WAIT_MS);
    let cube = Cube {
        scene: TEYVAT,
        north: -1,
        west: 25,
        height: 20,
    };
    assert_eq!(news.walked, [(cube, 1)]);
    explorer.moved(place(-9.0, 209.0, 259.0), T + 20_000);
    assert!(cubes(&mut explorer, T + 60_000).is_empty());
    // The next login walks it again.
    explorer.new_login(T + 70_000);
    enter(&mut explorer, T + 70_000);
    explorer.moved(place(-1.0, 205.0, 250.0), T + 80_000);
    let news = told(&mut explorer, T + 100_000);
    assert_eq!(news.walked, [(cube, T as i64 + 70_000)]);
}

#[test]
fn not_before_anything_more_came_from_the_server() {
    let mut explorer = underway();
    explorer.received(T + 1_000);
    assert!(explorer.take(T + 60_000).is_empty());
}

#[test]
fn a_login_begins_with_its_first_message_where_none_came_before() {
    let mut explorer = Explorer::default();
    explorer.received(500);
    enter(&mut explorer, 1_000);
    explorer.moved(place(0.0, 0.0, 0.0), T);
    assert_eq!(told(&mut explorer, T + WAIT_MS).walked[0].1, 500);
}

#[test]
fn a_cube_something_lies_in_is_told_once_a_login() {
    let mut explorer = explorer();
    let mut ground = |height, at_ms| {
        let plant = appear(PLANT, [1005.0, height, -3.0]);
        note(&mut explorer, &plant, at_ms);
        told(&mut explorer, at_ms).ground
    };
    let cube = Cube {
        scene: TEYVAT,
        north: 100,
        west: -1,
        height: 20,
    };
    assert_eq!(ground(200.5, T), [cube]);
    assert!(ground(209.0, T + 1_000).is_empty());
    let below = Cube { height: 18, ..cube };
    assert_eq!(ground(180.0, T + 2_000), [below]);
}

#[test]
fn how_a_chest_came_shows_in_its_state_and_in_where_the_character_was() {
    // The character is `away` from the chest from T on; the chest comes `after`.
    let coming = |away: f32, after: u64, state| {
        let mut explorer = explorer();
        explorer.moved(place(1000.0 + away, 200.0, 1000.0), T);
        note(&mut explorer, &appear_in(state, CHEST, AT), T + after);
        came(&explorer)
    };
    assert_eq!(coming(20.0, 1_000, 0), (0, false));
    assert_eq!(coming(70.0, 9_000, 0), (0, false));
    assert_eq!(coming(70.0, 9_000, LOCKED), (LOCKED, false));
    assert_eq!(coming(20.0, 9_000, 0), (0, true));
    assert_eq!(coming(20.0, 9_000, LOCKED), (LOCKED, true));
    // Opened: it did not come as a closed one.
    assert_eq!(coming(20.0, 9_000, OPENED), (0, false));
}

#[test]
fn a_chest_neared_or_met_on_arrival_was_there_before() {
    let mut neared = explorer();
    for (after, away) in [(0, 90.0), (3_000, 50.0), (6_000, 40.0)] {
        neared.moved(place(1000.0 + away, 200.0, 1000.0), T + after);
    }
    let mut arrived = explorer();
    arrived.moved(place(1000.0, 200.0, 1000.0), T);
    arrived.entered(Some(TEYVAT));
    arrived.moved(place(1000.0, 200.0, 1000.0), T + 6_000);
    for mut explorer in [neared, arrived] {
        note(&mut explorer, &appear(CHEST, AT), T + 7_000);
        assert!(!came(&explorer).1);
    }
}

#[test]
fn a_chest_late_to_come_where_the_character_arrived_was_there_before() {
    let coming = |after: u64| {
        let mut explorer = explorer();
        enter(&mut explorer, T);
        explorer.moved(place(1000.0, 200.0, 1000.0), T + 3_000);
        note(&mut explorer, &appear(CHEST, AT), T + after);
        came(&explorer).1
    };
    assert!(!coming(9_400));
    assert!(!coming(SETTLE_MS - 1));
    assert!(coming(SETTLE_MS));
}

#[test]
fn how_a_chest_came_first_stays_when_it_is_met_again() {
    let mut explorer = explorer();
    explorer.moved(place(1000.0, 200.0, 1000.0), T);
    note(&mut explorer, &appear_in(LOCKED, CHEST, AT), T + 9_000);
    explorer.entered(Some(TEYVAT));
    note(&mut explorer, &appear(CHEST, AT), T + 10_000);
    assert_eq!(came(&explorer), (LOCKED, true));
}

#[test]
fn where_no_scene_is_known_nothing_is_kept_until_the_next_is_entered() {
    let mut explorer = explorer();
    // A cube all around which had the time to come, and one it had not.
    explorer.moved(place(50.0, 210.0, 50.0), T);
    explorer.moved(place(1050.0, 210.0, 1000.0), T + 5_000);
    explorer.received(T + WAIT_MS);
    explorer.entered(None);
    explorer.moved(place(1250.0, 210.0, 1000.0), T + 12_000);
    note(&mut explorer, &appear(PLANT, AT), T + 12_000);
    let news = told(&mut explorer, T + 60_000);
    assert_eq!(news.walked, [(cube(50.0, 210.0, 50.0), 1)]);
    assert!(news.ground.is_empty());
    // In the next scene the character counts again.
    explorer.entered(Some(TEYVAT));
    note(&mut explorer, &appear(PLANT, AT), T + 62_000);
    explorer.moved(place(1050.0, 210.0, 1000.0), T + 80_000);
    let there = cube(1050.0, 210.0, 1000.0);
    assert_eq!(cubes(&mut explorer, T + 100_000), [there]);
}

#[test]
fn a_chest_that_comes_once_more_beside_the_character_was_there() {
    let mut explorer = explorer();
    explorer.moved(place(1000.0, 200.0, 1000.0), T);
    note(&mut explorer, &appear(CHEST, AT), T + 1_000);
    note(&mut explorer, &appear(CHEST, AT), T + 9_000);
    assert!(!came(&explorer).1);
}

#[test]
fn a_chest_here_is_opened_by_a_message_that_names_it_and_the_scene() {
    let mut explorer = explorer();
    note(&mut explorer, &opened(TEYVAT, 1), T);
    note(&mut explorer, &appear(CHEST, AT), T + 1_000);
    note(&mut explorer, &opened(ENKANOMIYA, 1), T + 2_000);
    note(&mut explorer, &opened(TEYVAT, 2), T + 2_000);
    let taken = |news: WorldNews| -> Vec<_> {
        let things = news.collectibles.into_iter();
        things
            .map(|thing| (thing.seen_at, thing.taken_at))
            .collect()
    };
    let seen_at = T as i64 + 1_000;
    assert_eq!(taken(told(&mut explorer, T + 2_000)), [(seen_at, None)]);
    for _ in 0..2 {
        note(&mut explorer, &opened(TEYVAT, 1), T + 3_000);
    }
    let opening = (seen_at, Some(T as i64 + 3_000));
    assert_eq!(taken(told(&mut explorer, T + 3_000)), [opening]);
    // An oculus is not opened.
    note(&mut explorer, &appear(OCULUS, AT), T + 4_000);
    note(&mut explorer, &opened(TEYVAT, 1), T + 5_000);
    let oculus = (T as i64 + 4_000, None);
    assert_eq!(taken(told(&mut explorer, T + 5_000)), [oculus]);
}

#[test]
fn a_chest_is_told_once_each_time_its_scene_is_entered_and_when_it_comes_another_way() {
    let mut explorer = explorer();
    let mut told_states = |found: &CommandMatch, at_ms| -> Vec<u32> {
        note(&mut explorer, found, at_ms);
        let news = told(&mut explorer, at_ms).collectibles.into_iter();
        news.map(|thing| thing.state).collect()
    };
    let (free, locked) = (appear(CHEST, AT), appear_in(LOCKED, CHEST, AT));
    assert_eq!(told_states(&free, T), [0]);
    assert!(told_states(&free, T + 1_000).is_empty());
    assert_eq!(told_states(&locked, T + 2_000), [LOCKED]);
    assert!(told_states(&free, T + 3_000).is_empty());
    assert!(told_states(&appear_in(OPENED, CHEST, AT), T + 4_000).is_empty());
    explorer.entered(Some(TEYVAT));
    note(&mut explorer, &free, T + 6_000);
    let news = told(&mut explorer, T + 60_000).collectibles;
    assert_eq!((news.len(), news[0].state), (1, LOCKED));
}

#[test]
fn where_not_all_can_be_read_only_the_things_from_before_are_told() {
    let mut explorer = underway();
    assert!(opens_a_chest(&mut explorer, T + 1_000));
    note(&mut explorer, &appear(CHEST, AT), T + 2_000);
    // All around the cube walked had the time to come.
    explorer.received(T + WAIT_MS);
    explorer.unreadable();
    note(&mut explorer, &opened(TEYVAT, 1), T + 3_000);
    let news = told(&mut explorer, T + 60_000);
    assert_eq!((news.collectibles.len(), news.walked.len()), (1, 0));
    assert_eq!(news.collectibles[0].taken_at, None);
}

#[test]
fn another_players_world_leaves_nothing() {
    let mut explorer = explorer();
    let things = appear_all(&[(0, CHEST, AT), (0, OCULUS, AT)]);
    explorer.entered(None);
    explorer.moved(place(1000.0, 200.0, 1000.0), T);
    note(&mut explorer, &things, T);
    for taking in [opened(TEYVAT, 1), gave(OCULUS_ITEM)] {
        note(&mut explorer, &taking, T + 1_000);
    }
    assert!(told(&mut explorer, T + 60_000).is_empty());
    explorer.entered(Some(TEYVAT));
    note(&mut explorer, &things, T + 61_000);
    let news = told(&mut explorer, T + 120_000);
    assert_eq!((news.collectibles.len(), news.ground.len()), (2, 1));
    assert!(news.walked.is_empty());
}

#[test]
fn what_was_learned_before_another_players_world_was_entered_is_told() {
    let mut explorer = underway();
    note(&mut explorer, &appear(CHEST, AT), T);
    explorer.received(T + WAIT_MS);
    explorer.entered(None);
    let news = told(&mut explorer, T + WAIT_MS);
    assert_eq!((news.collectibles.len(), news.walked.len()), (1, 1));
}

#[test]
fn a_cube_left_before_all_around_had_the_time_to_come_is_let_go() {
    let mut explorer = underway();
    explorer.received(T + WAIT_MS - 1);
    explorer.entered(Some(TEYVAT));
    assert!(cubes(&mut explorer, T + 60_000).is_empty());
    // It counts once walked again.
    explorer.moved(place(1040.0, 200.0, 1000.0), T + 60_000);
    let there = cube(1040.0, 200.0, 1000.0);
    assert_eq!(cubes(&mut explorer, T + 60_000 + WAIT_MS), [there]);
}

#[test]
fn an_oculus_that_came_is_there_and_once_picked_up_where_the_character_stands_is_taken() {
    let mut explorer = explorer();
    let oculus = appear(OCULUS, [1003.0, 230.0, 1004.0]);
    note(&mut explorer, &oculus, T);
    note(&mut explorer, &oculus, T + 1_000);
    explorer.moved(place(1040.0, 230.0, 1000.0), T + 2_000);
    // Too far off to be the one picked up, and not an oculus's item.
    note(&mut explorer, &gave(OCULUS_ITEM), T + 2_000);
    explorer.moved(place(1002.0, 229.0, 1003.0), T + 3_000);
    note(&mut explorer, &gave(OCULUS_ITEM + 1), T + 3_000);
    let there = Collectible {
        group: 133_000_001,
        config: 1,
        scene: TEYVAT,
        gadget: OCULUS,
        north: 1003.0,
        west: 1004.0,
        height: 230.0,
        state: 0,
        appeared: false,
        seen_at: T as i64,
        taken_at: None,
    };
    let news = told(&mut explorer, T + 3_000).collectibles;
    assert_eq!(news, [there]);
    note(&mut explorer, &gave(OCULUS_ITEM), T + 4_000);
    note(&mut explorer, &gave(OCULUS_ITEM), T + 4_000);
    let news = told(&mut explorer, T + 5_000).collectibles;
    assert_eq!(news.len(), 1);
    assert_eq!(news[0].taken_at, Some(T as i64 + 4_000));
}

#[test]
fn each_kind_that_came_is_there_and_is_picked_up_by_an_item_it_gives_and_no_other() {
    let every: Vec<u32> = COLLECTIBLES
        .iter()
        .flat_map(|(_, items)| *items)
        .copied()
        .collect();
    for (gadget, items) in COLLECTIBLES {
        for item in &every {
            let mut explorer = explorer();
            note(&mut explorer, &appear(gadget, AT), T);
            let news = told(&mut explorer, T).collectibles;
            assert_eq!((news.len(), news[0].gadget), (1, gadget));
            explorer.moved(place(1002.0, 201.0, 1003.0), T + 1_000);
            note(&mut explorer, &gave(*item), T + 1_000);
            let found = !taken(&mut explorer, T + 2_000).is_empty();
            assert_eq!(found, items.contains(item), "{gadget} and {item}");
        }
    }
}

#[test]
fn what_gives_the_item_is_picked_up_the_nearest_first_and_not_what_lies_nearer() {
    let mut explorer = explorer();
    let things = appear_all(&[
        (0, AGATE, [1006.0, 200.0, 1000.0]),
        (0, AGATE, [1003.0, 200.0, 1000.0]),
        (0, OCULUS, AT),
    ]);
    note(&mut explorer, &things, T);
    explorer.moved(place(1000.0, 200.0, 1000.0), T + 1_000);
    for picked in [vec![2], vec![1], vec![]] {
        note(&mut explorer, &gave(AGATE_ITEM), T + 2_000);
        assert_eq!(taken(&mut explorer, T + 2_000), picked);
    }
}

#[test]
fn what_was_picked_up_from_afar_leaves_the_one_beside_the_character() {
    for (away, beside, item) in [
        (PLUME, PLUME, PLUME_ITEM),
        (WINGDROP, WINGDROP, WINGDROP_ITEM),
        (MOVING_WINGDROP, WINGDROP, WINGDROP_ITEM),
    ] {
        let mut explorer = explorer();
        let things = appear_all(&[(0, away, [1040.0, 200.0, 1000.0]), (0, beside, AT)]);
        note(&mut explorer, &things, T);
        explorer.moved(place(1000.0, 200.0, 1000.0), T + 1_000);
        note(&mut explorer, &gave(item), T + 1_000);
        assert!(
            taken(&mut explorer, T + 1_000).is_empty(),
            "{away} and {beside}"
        );
    }
}

#[test]
fn what_a_chest_gives_picks_nothing_up() {
    let mut explorer = explorer();
    note(
        &mut explorer,
        &appear_all(&[(0, AGATE, AT), (0, CLUSTER, AT)]),
        T,
    );
    explorer.moved(place(1000.0, 200.0, 1000.0), T + 1_000);
    let chest = gave_for(39, &[AGATE_ITEM, MEMORY_FACTOR]);
    note(&mut explorer, &chest, T + 1_000);
    assert!(taken(&mut explorer, T + 1_000).is_empty());
}

#[test]
fn every_item_a_message_names_is_picked_up() {
    let mut explorer = explorer();
    note(
        &mut explorer,
        &appear_all(&[(0, OCULUS, AT), (0, AGATE, AT)]),
        T,
    );
    explorer.moved(place(1000.0, 200.0, 1000.0), T + 1_000);
    let items = gave_for(GATHERED, &[202, AGATE_ITEM, OCULUS_ITEM]);
    note(&mut explorer, &items, T + 1_000);
    assert_eq!(taken(&mut explorer, T + 1_000), [2, 1]);
}

#[test]
fn a_cluster_and_what_it_turned_into_are_one_picked_up_however_they_are_named() {
    let (cluster, turned) = ([CLUSTER_ITEM].as_slice(), [MEMORY_FACTOR].as_slice());
    for messages in [
        vec![cluster],
        vec![turned],
        vec![cluster, turned],
        vec![turned, cluster],
        vec![&[CLUSTER_ITEM, MEMORY_FACTOR]],
    ] {
        let mut explorer = explorer();
        let clusters = appear_all(&[(0, CLUSTER, AT), (0, CLUSTER, [1008.0, 200.0, 1000.0])]);
        note(&mut explorer, &clusters, T);
        explorer.moved(place(1002.0, 200.0, 1000.0), T + 1_000);
        // The other one right after.
        for (picked_ms, config) in [(T + 1_000, 1), (T + 3_000, 2)] {
            for (after, items) in (0..).zip(&messages) {
                note(
                    &mut explorer,
                    &gave_for(GATHERED, items),
                    picked_ms + after * 100,
                );
            }
            assert_eq!(
                taken(&mut explorer, picked_ms + 1_000),
                [config],
                "{messages:?}"
            );
        }
    }
}

#[test]
fn every_scene_is_recorded_as_its_own() {
    let mut explorer = explorer();
    explorer.entered(Some(ENKANOMIYA));
    note(&mut explorer, &appear(OCULUS, AT), T + 3_000);
    let there = Place {
        scene: ENKANOMIYA,
        ..place(1000.0, 200.0, 1000.0)
    };
    explorer.moved(there, T + 3_000);
    let news = told(&mut explorer, T + 60_000);
    let scenes = [
        news.collectibles[0].scene,
        news.walked[0].0.scene,
        news.ground[0].scene,
    ];
    assert_eq!(scenes, [ENKANOMIYA; 3]);
}
