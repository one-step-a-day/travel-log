// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! What auto sync records of the world an account plays in, as the game told
//! it: the chests, oculi and regional collectibles it saw and those opened or
//! picked up, where the character went, and how high things lie there. No map
//! is needed for it, and none is named: which of a map's points a chest is, and
//! which points were passed without theirs, can be told from this later.

use anyhow::Result;
use rusqlite::{Transaction, params};

use super::Db;

pub(super) fn create_world(tx: &Transaction<'_>) -> Result<()> {
    tx.execute_batch(
        "
        -- Chests, oculi and regional collectibles.
        CREATE TABLE collectibles (
            uid INTEGER NOT NULL,
            -- The game's ids, together the thing's own.
            group_id INTEGER NOT NULL,
            config_id INTEGER NOT NULL,
            -- The game's scene it is in.
            scene INTEGER NOT NULL,
            -- The game's gadget it is, which tells what kind of thing it is and a
            -- chest's quality.
            gadget INTEGER NOT NULL,
            -- Meters from the game's origin.
            north REAL NOT NULL,
            west REAL NOT NULL,
            height REAL NOT NULL,
            -- The highest state it came in, by the game's number: 0 is free to
            -- open, others are kinds of locks.
            state INTEGER NOT NULL,
            -- Whether it ever came though the character was beside it already: it
            -- was not there until something was done.
            appeared INTEGER NOT NULL,
            -- When it last came, told once each time its scene is entered; unix
            -- milliseconds.
            seen_at INTEGER NOT NULL,
            -- When it was last opened or picked up; NULL until that is seen, and
            -- earlier than `seen_at` where it came again since.
            taken_at INTEGER,
            PRIMARY KEY (uid, group_id, config_id)
        ) WITHOUT ROWID;
        -- Where the character was long enough ago for all around to have come.
        CREATE TABLE walked (
            uid INTEGER NOT NULL,
            scene INTEGER NOT NULL,
            -- The edges of a cube of 10 m, in its sides from the game's origin.
            north INTEGER NOT NULL,
            west INTEGER NOT NULL,
            height INTEGER NOT NULL,
            -- When the last login it was walked in began, unix milliseconds: what
            -- was last seen before that did not come any more.
            login_at INTEGER NOT NULL,
            PRIMARY KEY (uid, scene, north, west, height)
        ) WITHOUT ROWID;
        -- The cubes any of the game's things was seen in, which tell how high the
        -- ground lies: a map's points have no height of their own.
        CREATE TABLE ground (
            uid INTEGER NOT NULL,
            scene INTEGER NOT NULL,
            north INTEGER NOT NULL,
            west INTEGER NOT NULL,
            height INTEGER NOT NULL,
            PRIMARY KEY (uid, scene, north, west, height)
        ) WITHOUT ROWID;
        ",
    )?;
    Ok(())
}

/// A chest, an oculus or a regional collectible, as it came or was opened or picked up.
#[derive(Clone, Debug, PartialEq)]
pub struct Collectible {
    pub group: u32,
    pub config: u32,
    pub scene: u32,
    pub gadget: u32,
    pub north: f64,
    pub west: f64,
    pub height: f64,
    /// The highest state it came in this login, and whether it ever came though the character was
    /// beside it already.
    pub state: u32,
    pub appeared: bool,
    pub seen_at: i64,
    pub taken_at: Option<i64>,
}

/// The side of a [`Cube`], in meters.
const CUBE: f32 = 10.0;

/// A cube of 10 m in a scene, by its edges in its sides from the game's origin.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Cube {
    pub scene: u32,
    pub north: i32,
    pub west: i32,
    pub height: i32,
}

impl Cube {
    /// The one a place, north, height and west, is in.
    pub fn of(scene: u32, place: [f32; 3]) -> Self {
        let [north, height, west] = place.map(|meters| (meters / CUBE).floor() as i32);
        Self {
            scene,
            north,
            west,
            height,
        }
    }
}

/// What auto sync learned of the world since it last told.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct WorldNews {
    pub collectibles: Vec<Collectible>,
    /// The cubes the character was in, and when the login began.
    pub walked: Vec<(Cube, i64)>,
    /// The cubes something was seen in.
    pub ground: Vec<Cube>,
}

impl WorldNews {
    pub fn is_empty(&self) -> bool {
        self.collectibles.is_empty() && self.walked.is_empty() && self.ground.is_empty()
    }

    /// Adds what was learned later.
    pub fn extend(&mut self, later: Self) {
        self.collectibles.extend(later.collectibles);
        self.walked.extend(later.walked);
        self.ground.extend(later.ground);
    }
}

impl Db {
    /// Adds what auto sync learned of the world `uid` plays in.
    pub fn add_world_news(&mut self, uid: u64, news: &WorldNews) -> Result<()> {
        let tx = self.conn.transaction()?;
        {
            let mut collectible = tx.prepare(
                "INSERT INTO collectibles
                     (uid, group_id, config_id, scene, gadget, north, west, height, state,
                      appeared, seen_at, taken_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                 ON CONFLICT DO UPDATE SET
                     scene = excluded.scene, gadget = excluded.gadget, north = excluded.north,
                     west = excluded.west, height = excluded.height,
                     state = max(state, excluded.state),
                     appeared = max(appeared, excluded.appeared),
                     seen_at = max(seen_at, excluded.seen_at),
                     taken_at = COALESCE(
                         max(taken_at, excluded.taken_at), taken_at, excluded.taken_at)",
            )?;
            for thing in &news.collectibles {
                collectible.execute(params![
                    uid,
                    thing.group,
                    thing.config,
                    thing.scene,
                    thing.gadget,
                    thing.north,
                    thing.west,
                    thing.height,
                    thing.state,
                    thing.appeared,
                    thing.seen_at,
                    thing.taken_at
                ])?;
            }
            let mut walked = tx.prepare(
                "INSERT INTO walked (uid, scene, north, west, height, login_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT DO UPDATE SET login_at = max(login_at, excluded.login_at)",
            )?;
            for (cube, login_at) in &news.walked {
                walked.execute(params![
                    uid,
                    cube.scene,
                    cube.north,
                    cube.west,
                    cube.height,
                    login_at
                ])?;
            }
            let mut ground = tx.prepare(
                "INSERT INTO ground (uid, scene, north, west, height)
                 VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING",
            )?;
            for cube in &news.ground {
                ground.execute(params![uid, cube.scene, cube.north, cube.west, cube.height])?;
            }
        }
        tx.commit()?;
        Ok(())
    }
}

/// Forgets all that is recorded of an account's world.
pub(super) fn delete_world(tx: &Transaction<'_>, uid: Option<u64>) -> Result<()> {
    for table in ["collectibles", "walked", "ground"] {
        tx.execute(
            &format!("DELETE FROM {table} WHERE uid IS ?1"),
            params![uid],
        )?;
    }
    Ok(())
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub fn thing(seen_at: i64) -> Collectible {
        Collectible {
            group: 133_000_001,
            config: 1,
            scene: 3,
            gadget: 7,
            north: 12.5,
            west: -40.0,
            height: 200.5,
            state: 0,
            appeared: false,
            seen_at,
            taken_at: None,
        }
    }

    /// One thing, one cube walked and one with something in it, of a login that began at `at`.
    pub fn news(at: i64) -> WorldNews {
        let cube = Cube::of(3, [-0.5, 205.0, 20.0]);
        WorldNews {
            collectibles: vec![thing(at)],
            walked: vec![(cube, at)],
            ground: vec![cube],
        }
    }

    /// How many rows each table has.
    pub fn rows(db: &Db) -> [i64; 3] {
        ["collectibles", "walked", "ground"].map(|table| {
            let count = format!("SELECT COUNT(*) FROM {table}");
            db.conn.query_row(&count, [], |row| row.get(0)).unwrap()
        })
    }

    #[test]
    fn a_thing_is_kept_once_with_all_that_was_seen_of_it() {
        let mut db = Db::open_in_memory().unwrap();
        let mut add = |thing| {
            let news = WorldNews {
                collectibles: vec![thing],
                ..WorldNews::default()
            };
            db.add_world_news(1, &news).unwrap();
            db.conn
                .query_row(
                    "SELECT north, state, appeared, seen_at, taken_at FROM collectibles",
                    [],
                    |row| {
                        Ok((
                            row.get(0)?,
                            row.get(1)?,
                            row.get(2)?,
                            row.get(3)?,
                            row.get(4)?,
                        ))
                    },
                )
                .unwrap()
        };
        let locked = Collectible {
            state: 101,
            appeared: true,
            ..thing(1000)
        };
        assert_eq!(add(locked), (12.5, 101, true, 1000, None::<i64>));
        let free = Collectible {
            north: 13.0,
            ..thing(3000)
        };
        assert_eq!(add(free), (13.0, 101, true, 3000, None));
        let taken = Collectible {
            taken_at: Some(4000),
            ..thing(3000)
        };
        assert_eq!(add(taken), (12.5, 101, true, 3000, Some(4000)));
        // Seen there again, and taken once more.
        assert_eq!(add(thing(5000)), (12.5, 101, true, 5000, Some(4000)));
        let again = Collectible {
            taken_at: Some(6000),
            ..thing(5000)
        };
        assert_eq!(add(again), (12.5, 101, true, 5000, Some(6000)));
    }

    #[test]
    fn a_cube_is_kept_once_with_the_last_login_it_was_walked_in() {
        let mut db = Db::open_in_memory().unwrap();
        for at in [1000, 3000, 2000] {
            db.add_world_news(1, &news(at)).unwrap();
        }
        let query = "SELECT north, west, height, login_at FROM walked JOIN ground
                     USING (uid, scene, north, west, height)";
        let kept: (i32, i32, i32, i64) = db
            .conn
            .query_row(query, [], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
            })
            .unwrap();
        assert_eq!(kept, (-1, 2, 20, 3000));
        assert_eq!(rows(&db), [1; 3]);
    }

    #[test]
    fn an_accounts_world_goes_with_the_account_and_nobody_elses() {
        let mut db = Db::open_in_memory().unwrap();
        for uid in [1, 2] {
            db.add_world_news(uid, &news(1000)).unwrap();
        }
        db.delete_account(Some(1), &[], &[]).unwrap();
        assert_eq!(rows(&db), [1; 3]);
        let left = "SELECT uid FROM collectibles UNION SELECT uid FROM walked UNION SELECT uid FROM ground";
        let left: i64 = db.conn.query_row(left, [], |row| row.get(0)).unwrap();
        assert_eq!(left, 2);
    }
}
