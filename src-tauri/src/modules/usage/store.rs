use std::collections::HashMap;

use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;

use super::{
    group::Group,
    tracker::{Kind, Session},
};
use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MINUTE: i64 = 60 * 1000;
/// The day is drawn in pieces of this size, each with its most used app.
const SLOT: i64 = 5 * MINUTE;
const OTHER: &str = "Other";

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "usage",
    migrations: &[
        Migration {
            version: 1,
            name: "create_apps_and_sessions",
            // Milliseconds since 1970 in UTC, because these are added up.
            sql: "CREATE TABLE apps (
                  id   INTEGER PRIMARY KEY,
                  path TEXT    NOT NULL UNIQUE,
                  name TEXT    NOT NULL
              ) STRICT;
              CREATE TABLE usage_sessions (
                  id         INTEGER PRIMARY KEY,
                  app_id     INTEGER NOT NULL REFERENCES apps (id),
                  kind       TEXT    NOT NULL CHECK (kind IN ('active', 'idle')),
                  started_at INTEGER NOT NULL,
                  ended_at   INTEGER NOT NULL CHECK (ended_at >= started_at)
              ) STRICT;
              CREATE INDEX usage_sessions_by_end ON usage_sessions (ended_at);",
        },
        Migration {
            version: 2,
            name: "add_app_group",
            // Empty until the user chooses one.
            sql: "ALTER TABLE apps ADD COLUMN app_group TEXT
                  CHECK (app_group IN ('create', 'code', 'browse', 'chat', 'other'));",
        },
    ],
};

#[derive(Serialize, Debug, PartialEq)]
pub struct AppTime {
    /// Missing for the apps that are shown together.
    pub id: Option<i64>,
    pub name: String,
    pub group: Group,
    pub minutes: i64,
}

/// A part of the day that mostly went to one app.
#[derive(Serialize, Debug, PartialEq)]
pub struct Stretch {
    pub name: String,
    pub group: Group,
    pub start: i64,
    pub end: i64,
}

/// Milliseconds since 1970.
#[derive(Serialize, Debug)]
pub struct Timeline {
    /// The first and the last use, if there was any.
    pub first: Option<i64>,
    pub last: Option<i64>,
    pub stretches: Vec<Stretch>,
}

/// Whole minutes. Those of the apps add up to exactly `active`.
#[derive(Serialize, Debug)]
pub struct DayUsage {
    pub active: i64,
    pub idle: i64,
    pub apps: Vec<AppTime>,
}

pub fn app_id(conn: &Connection, path: &str, name: &str) -> rusqlite::Result<i64> {
    let known = conn
        .query_row("SELECT id FROM apps WHERE path = ?1", [path], |row| {
            row.get(0)
        })
        .optional()?;
    if let Some(id) = known {
        return Ok(id);
    }
    // Store apps move to a new folder with every update and keep their group.
    conn.execute(
        "INSERT INTO apps (path, name, app_group)
         VALUES (?1, ?2, (SELECT app_group FROM apps
                          WHERE name = ?2 AND app_group IS NOT NULL LIMIT 1))",
        params![path, name],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn app_path(conn: &Connection, id: i64) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT path FROM apps WHERE id = ?1", [id], |row| {
        row.get(0)
    })
    .optional()
}

pub fn set_group(conn: &Connection, name: &str, group: Group) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE apps SET app_group = ?2 WHERE name = ?1",
        params![name, group.key()],
    )?;
    Ok(())
}

/// The newest version and the group of every app, by its name.
fn known_apps(conn: &Connection) -> rusqlite::Result<HashMap<String, (i64, Group)>> {
    conn.prepare("SELECT name, id, path, app_group FROM apps ORDER BY id")?
        .query_map([], |row| {
            let path: String = row.get(2)?;
            let chosen: Option<String> = row.get(3)?;
            let group = chosen.and_then(|key| key.parse().ok());
            let group = group.unwrap_or_else(|| Group::guess(&path));
            Ok((row.get(0)?, (row.get(1)?, group)))
        })?
        .collect()
}

pub fn first_day(conn: &Connection) -> rusqlite::Result<Option<i64>> {
    conn.query_row("SELECT MIN(started_at) FROM usage_sessions", [], |row| {
        row.get(0)
    })
}

/// Returns the ids of all `sessions`, in the same order.
pub fn save(conn: &mut Connection, sessions: &[Session]) -> rusqlite::Result<Vec<i64>> {
    let tx = conn.transaction()?;
    let mut ids = Vec::with_capacity(sessions.len());
    for session in sessions {
        let kind = match session.kind {
            Kind::Active => "active",
            Kind::Idle => "idle",
        };
        let id = match session.id {
            Some(id) => {
                if session.changed {
                    tx.execute(
                        "UPDATE usage_sessions SET kind = ?2, ended_at = ?3 WHERE id = ?1",
                        params![id, kind, session.end],
                    )?;
                }
                id
            }
            None => {
                tx.execute(
                    "INSERT INTO usage_sessions (app_id, kind, started_at, ended_at)
                     VALUES (?1, ?2, ?3, ?4)",
                    params![session.app, kind, session.start, session.end],
                )?;
                tx.last_insert_rowid()
            }
        };
        ids.push(id);
    }
    tx.commit()?;
    Ok(ids)
}

pub fn of_day(conn: &Connection, day: &str) -> rusqlite::Result<DayUsage> {
    let (from, to) = clock::bounds(conn, day)?;
    between(conn, from, to)
}

/// A session that crosses the start of a day is counted in both, each with its
/// own part. Versions of an app in different folders count as one.
fn between(conn: &Connection, from: i64, to: i64) -> rusqlite::Result<DayUsage> {
    let rows = conn
        .prepare(
            "SELECT name, kind, SUM(MIN(ended_at, ?2) - MAX(started_at, ?1))
             FROM usage_sessions JOIN apps ON apps.id = app_id
             WHERE ended_at > ?1 AND started_at < ?2
             GROUP BY name, kind",
        )?
        .query_map([from, to], |row| {
            Ok((row.get(0)?, row.get::<_, String>(1)?, row.get(2)?))
        })?
        .collect::<rusqlite::Result<Vec<(String, String, i64)>>>()?;
    let (active, idle): (Vec<_>, Vec<_>) = rows.into_iter().partition(|row| row.1 == "active");
    let times: Vec<(String, i64)> = active.into_iter().map(|row| (row.0, row.2)).collect();
    let known = known_apps(conn)?;
    Ok(DayUsage {
        active: times.iter().map(|time| time.1).sum::<i64>() / MINUTE,
        idle: idle.iter().map(|row| row.2).sum::<i64>() / MINUTE,
        apps: whole_minutes(times)
            .into_iter()
            .map(|(name, minutes)| {
                let app = known.get(&name);
                AppTime {
                    id: app.map(|app| app.0),
                    group: app.map_or(Group::Other, |app| app.1),
                    name,
                    minutes,
                }
            })
            .collect(),
    })
}

/// How long the computer was used between two moments, in whole minutes.
pub fn active_between(conn: &Connection, from: i64, to: i64) -> rusqlite::Result<i64> {
    let time: i64 = conn.query_row(
        "SELECT COALESCE(SUM(MIN(ended_at, ?2) - MAX(started_at, ?1)), 0)
         FROM usage_sessions WHERE kind = 'active' AND ended_at > ?1 AND started_at < ?2",
        [from, to],
        |row| row.get(0),
    )?;
    Ok(time / MINUTE)
}

pub fn timeline(conn: &Connection, day: &str) -> rusqlite::Result<Timeline> {
    let (from, to) = clock::bounds(conn, day)?;
    timeline_between(conn, from, to)
}

/// Switching between programs makes hundreds of short sessions a day. Drawn
/// one by one they would only be noise.
fn timeline_between(conn: &Connection, from: i64, to: i64) -> rusqlite::Result<Timeline> {
    #[derive(Default)]
    struct Slot {
        start: i64,
        end: i64,
        apps: Vec<(String, i64)>,
    }
    let sessions = conn
        .prepare(
            "SELECT name, MAX(started_at, ?1), MIN(ended_at, ?2)
             FROM usage_sessions JOIN apps ON apps.id = app_id
             WHERE kind = 'active' AND ended_at > ?1 AND started_at < ?2
             ORDER BY started_at",
        )?
        .query_map([from, to], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        })?
        .collect::<rusqlite::Result<Vec<(String, i64, i64)>>>()?;

    let mut slots: Vec<(i64, Slot)> = Vec::new();
    for (name, start, end) in &sessions {
        for place in (start - from) / SLOT..=(end - from - 1).max(0) / SLOT {
            let start = (*start).max(from + place * SLOT);
            let end = (*end).min(from + (place + 1) * SLOT);
            if slots.last().is_none_or(|slot| slot.0 != place) {
                slots.push((
                    place,
                    Slot {
                        start,
                        ..Slot::default()
                    },
                ));
            }
            let slot = &mut slots.last_mut().unwrap().1;
            slot.end = slot.end.max(end);
            match slot.apps.iter_mut().find(|app| app.0 == *name) {
                Some(app) => app.1 += end - start,
                None => slot.apps.push((name.clone(), end - start)),
            }
        }
    }

    let known = known_apps(conn)?;
    let mut stretches: Vec<Stretch> = Vec::new();
    let mut before = None;
    for (place, slot) in slots {
        let used: i64 = slot.apps.iter().map(|app| app.1).sum();
        let Some((name, _)) = slot.apps.into_iter().max_by_key(|app| app.1) else {
            continue;
        };
        if used < MINUTE {
            continue;
        }
        let goes_on = before == Some(place - 1);
        before = Some(place);
        match stretches.last_mut() {
            Some(last) if goes_on && last.name == name => last.end = slot.end,
            _ => stretches.push(Stretch {
                group: known.get(&name).map_or(Group::Other, |app| app.1),
                name,
                start: slot.start,
                end: slot.end,
            }),
        }
    }
    Ok(Timeline {
        first: sessions.iter().map(|session| session.1).min(),
        last: sessions.iter().map(|session| session.2).max(),
        stretches,
    })
}

/// Rounding every app by itself would not add up to the total, so the minutes
/// left over go to the apps that are closest to their next one.
fn whole_minutes(times: Vec<(String, i64)>) -> Vec<(String, i64)> {
    let total = times.iter().map(|time| time.1).sum::<i64>() / MINUTE;
    let (mut times, short): (Vec<_>, Vec<_>) = times.into_iter().partition(|time| time.1 >= MINUTE);
    times.push((OTHER.to_owned(), short.iter().map(|time| time.1).sum()));

    times.sort_by_key(|time| -(time.1 % MINUTE));
    let left = total - times.iter().map(|time| time.1 / MINUTE).sum::<i64>();
    let mut apps: Vec<(String, i64)> = (0..)
        .zip(times)
        .map(|(place, (name, time))| (name, time / MINUTE + i64::from(place < left)))
        .filter(|app| app.1 > 0)
        .collect();
    apps.sort_by_key(|app| (app.0 == OTHER, -app.1));
    apps
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        conn
    }

    fn session(app: i64, kind: Kind, start: i64, end: i64) -> Session {
        Session {
            id: None,
            app,
            kind,
            start,
            end,
            changed: true,
        }
    }

    #[test]
    fn a_session_over_the_start_of_the_day_is_split() {
        let mut conn = db();
        let app = app_id(&conn, r"C:\a.exe", "A").unwrap();
        assert_eq!(app_id(&conn, r"C:\a.exe", "A").unwrap(), app);
        let four = 1000 * MINUTE;
        let over = session(app, Kind::Active, four - 30 * MINUTE, four + 10 * MINUTE);
        save(&mut conn, &[over]).unwrap();
        assert_eq!(between(&conn, 0, four).unwrap().active, 30);
        assert_eq!(between(&conn, four, 2 * four).unwrap().active, 10);
    }

    #[test]
    fn saving_again_updates_the_same_row() {
        let mut conn = db();
        let app = app_id(&conn, "a", "A").unwrap();
        let mut grown = session(app, Kind::Active, 0, 5 * MINUTE);
        grown.id = Some(save(&mut conn, &[grown.clone()]).unwrap()[0]);
        grown.end = 7 * MINUTE;
        grown.kind = Kind::Idle;
        save(&mut conn, &[grown]).unwrap();
        let day = between(&conn, 0, 100 * MINUTE).unwrap();
        assert_eq!((day.active, day.idle), (0, 7));
    }

    #[test]
    fn apps_add_up_to_the_active_time() {
        let times = [("A", 130), ("B", 110), ("C", 95), ("D", 50), ("E", 45)];
        let apps = whole_minutes(
            times
                .iter()
                .map(|(name, seconds)| ((*name).to_owned(), seconds * 1000))
                .collect(),
        );
        // 430 seconds are 7 whole minutes.
        assert_eq!(apps.iter().map(|app| app.1).sum::<i64>(), 7);
        assert_eq!(apps.last().unwrap().0, OTHER);
        assert!(apps.iter().all(|app| app.0 != "D" && app.0 != "E"));
    }

    #[test]
    fn a_chosen_group_stays_when_the_app_moves() {
        let mut conn = db();
        let old = app_id(&conn, r"C:\1\chrome.exe", "Chrome").unwrap();
        save(&mut conn, &[session(old, Kind::Active, 0, 5 * MINUTE)]).unwrap();
        let first = |conn: &Connection| between(conn, 0, MINUTE * 10).unwrap().apps.remove(0);
        assert_eq!(first(&conn).group, Group::Browse);

        set_group(&conn, "Chrome", Group::Create).unwrap();
        let new = app_id(&conn, r"C:\2\chrome.exe", "Chrome").unwrap();
        let app = first(&conn);
        assert_eq!((app.id, app.group), (Some(new), Group::Create));
    }

    #[test]
    fn the_timeline_shows_the_most_used_app_of_every_part() {
        let mut conn = db();
        let work = app_id(&conn, "work", "Work").unwrap();
        let chat = app_id(&conn, "chat", "Chat").unwrap();
        let active = |app, start: i64, end: i64| {
            let second = 1000;
            session(app, Kind::Active, start * second, end * second)
        };
        let sessions = [
            active(work, 60, 400),
            active(chat, 400, 420),
            active(work, 420, 900),
            // A look at the screen of 30 seconds is not worth a mark.
            active(chat, 1810, 1840),
            active(chat, 2400, 2640),
        ];
        save(&mut conn, &sessions).unwrap();
        let day = timeline_between(&conn, 0, 1000 * MINUTE).unwrap();
        assert_eq!((day.first, day.last), (Some(60_000), Some(2_640_000)));
        let drawn: Vec<(&str, i64, i64)> = day
            .stretches
            .iter()
            .map(|part| (part.name.as_str(), part.start / 1000, part.end / 1000))
            .collect();
        assert_eq!(drawn, [("Work", 60, 900), ("Chat", 2400, 2640)]);
        assert_eq!(active_between(&conn, 0, 420 * 1000).unwrap(), 6);
    }
}
