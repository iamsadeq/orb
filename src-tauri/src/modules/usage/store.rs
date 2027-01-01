use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;

use super::tracker::{Kind, Session};
use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

const MINUTE: i64 = 60 * 1000;
const OTHER: &str = "Other";

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "usage",
    migrations: &[Migration {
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
    }],
};

#[derive(Serialize, Debug, PartialEq)]
pub struct AppTime {
    pub name: String,
    pub minutes: i64,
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
    conn.execute(
        "INSERT INTO apps (path, name) VALUES (?1, ?2)",
        params![path, name],
    )?;
    Ok(conn.last_insert_rowid())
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
    Ok(DayUsage {
        active: times.iter().map(|time| time.1).sum::<i64>() / MINUTE,
        idle: idle.iter().map(|row| row.2).sum::<i64>() / MINUTE,
        apps: whole_minutes(times),
    })
}

/// Rounding every app by itself would not add up to the total, so the minutes
/// left over go to the apps that are closest to their next one.
fn whole_minutes(times: Vec<(String, i64)>) -> Vec<AppTime> {
    let total = times.iter().map(|time| time.1).sum::<i64>() / MINUTE;
    let (mut times, short): (Vec<_>, Vec<_>) = times.into_iter().partition(|time| time.1 >= MINUTE);
    times.push((OTHER.to_owned(), short.iter().map(|time| time.1).sum()));

    times.sort_by_key(|time| -(time.1 % MINUTE));
    let left = total - times.iter().map(|time| time.1 / MINUTE).sum::<i64>();
    let mut apps: Vec<AppTime> = (0..)
        .zip(times)
        .map(|(place, (name, time))| AppTime {
            name,
            minutes: time / MINUTE + i64::from(place < left),
        })
        .filter(|app| app.minutes > 0)
        .collect();
    apps.sort_by_key(|app| (app.name == OTHER, -app.minutes));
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
        assert_eq!(apps.iter().map(|app| app.minutes).sum::<i64>(), 7);
        assert_eq!(apps.last().unwrap().name, OTHER);
        assert!(apps.iter().all(|app| app.name != "D" && app.name != "E"));
    }
}
