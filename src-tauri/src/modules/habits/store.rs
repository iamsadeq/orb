use chrono::Utc;
use rusqlite::{Connection, params};
use serde::Serialize;

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "habits",
    migrations: &[
        Migration {
            version: 1,
            name: "create_habits",
            sql: "CREATE TABLE habits (
                  id          INTEGER PRIMARY KEY,
                  name        TEXT    NOT NULL,
                  position    INTEGER NOT NULL,
                  created_at  TEXT    NOT NULL,
                  archived_at TEXT
              ) STRICT;
              CREATE TABLE habit_logs (
                  habit_id   INTEGER NOT NULL REFERENCES habits (id),
                  day        TEXT    NOT NULL,
                  created_at TEXT    NOT NULL,
                  PRIMARY KEY (habit_id, day)
              ) STRICT, WITHOUT ROWID;",
        },
        Migration {
            version: 2,
            name: "add_icon",
            // Empty until the user chooses one; the page then guesses.
            sql: "ALTER TABLE habits ADD COLUMN icon TEXT;",
        },
    ],
};

#[derive(Serialize, Debug, PartialEq)]
pub struct Habit {
    pub id: i64,
    pub name: String,
    pub icon: Option<String>,
    pub done: bool,
}

pub fn of_day(conn: &Connection, day: &str) -> rusqlite::Result<Vec<Habit>> {
    conn.prepare(
        "SELECT id, name, icon,
                EXISTS (SELECT 1 FROM habit_logs WHERE habit_id = habits.id AND day = ?1)
         FROM habits WHERE archived_at IS NULL ORDER BY position, id",
    )?
    .query_map([day], |row| {
        Ok(Habit {
            id: row.get(0)?,
            name: row.get(1)?,
            icon: row.get(2)?,
            done: row.get(3)?,
        })
    })?
    .collect()
}

#[derive(Serialize, Debug)]
pub struct History {
    pub id: i64,
    pub name: String,
    pub icon: Option<String>,
    /// Every day it was done, the earliest first.
    pub days: Vec<String>,
}

pub fn history(conn: &Connection) -> rusqlite::Result<Vec<History>> {
    let mut logged = conn.prepare("SELECT day FROM habit_logs WHERE habit_id = ?1 ORDER BY day")?;
    conn.prepare(
        "SELECT id, name, icon FROM habits WHERE archived_at IS NULL ORDER BY position, id",
    )?
    .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
    .map(|row| {
        let (id, name, icon): (i64, _, _) = row?;
        let days = logged
            .query_map([id], |row| row.get(0))?
            .collect::<rusqlite::Result<_>>()?;
        Ok(History {
            id,
            name,
            icon,
            days,
        })
    })
    .collect()
}

pub fn archived(conn: &Connection) -> rusqlite::Result<Vec<(i64, String)>> {
    conn.prepare("SELECT id, name FROM habits WHERE archived_at IS NOT NULL ORDER BY position, id")?
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect()
}

/// An empty name changes nothing.
pub fn rename(conn: &Connection, id: i64, name: &str) -> rusqlite::Result<()> {
    let name = name.trim();
    if !name.is_empty() {
        conn.execute(
            "UPDATE habits SET name = ?2 WHERE id = ?1",
            params![id, name],
        )?;
    }
    Ok(())
}

pub fn set_icon(conn: &Connection, id: i64, icon: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE habits SET icon = ?2 WHERE id = ?1",
        params![id, icon],
    )?;
    Ok(())
}

/// An archived habit keeps its history and is no longer asked about.
pub fn set_archived(conn: &Connection, id: i64, archived: bool) -> rusqlite::Result<()> {
    let now = clock::utc_text(Utc::now());
    conn.execute(
        "UPDATE habits SET archived_at = ?2 WHERE id = ?1",
        params![id, archived.then_some(now)],
    )?;
    Ok(())
}

pub fn add(conn: &Connection, name: &str) -> rusqlite::Result<()> {
    let name = name.trim();
    if name.is_empty() {
        return Ok(());
    }
    conn.execute(
        "INSERT INTO habits (name, position, created_at)
         VALUES (?1, (SELECT COALESCE(MAX(position), 0) + 1 FROM habits), ?2)",
        params![name, clock::utc_text(Utc::now())],
    )?;
    Ok(())
}

pub fn set_done(conn: &Connection, day: &str, id: i64, done: bool) -> rusqlite::Result<()> {
    if done {
        conn.execute(
            "INSERT INTO habit_logs (habit_id, day, created_at) VALUES (?1, ?2, ?3)
             ON CONFLICT DO NOTHING",
            params![id, day, clock::utc_text(Utc::now())],
        )?;
    } else {
        conn.execute(
            "DELETE FROM habit_logs WHERE habit_id = ?1 AND day = ?2",
            params![id, day],
        )?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    #[test]
    fn an_archived_habit_comes_back_with_its_history() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        add(&conn, "Read").unwrap();
        set_done(&conn, "2027-01-01", 1, true).unwrap();
        rename(&conn, 1, "Read a book").unwrap();
        set_icon(&conn, 1, "book-open").unwrap();
        set_archived(&conn, 1, true).unwrap();
        assert!(history(&conn).unwrap().is_empty());
        assert!(of_day(&conn, "2027-01-01").unwrap().is_empty());
        assert_eq!(archived(&conn).unwrap().len(), 1);

        set_archived(&conn, 1, false).unwrap();
        set_done(&conn, "2026-12-31", 1, true).unwrap();
        let habits = history(&conn).unwrap();
        assert_eq!(habits[0].name, "Read a book");
        assert_eq!(habits[0].icon.as_deref(), Some("book-open"));
        assert_eq!(habits[0].days, ["2026-12-31", "2027-01-01"]);
    }

    #[test]
    fn a_habit_is_logged_once_per_day_and_can_be_undone() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        add(&conn, " Read ").unwrap();
        add(&conn, "  ").unwrap();
        let id = of_day(&conn, "2027-01-01").unwrap()[0].id;

        set_done(&conn, "2027-01-01", id, true).unwrap();
        set_done(&conn, "2027-01-01", id, true).unwrap();
        let today = of_day(&conn, "2027-01-01").unwrap();
        assert_eq!(
            today,
            [Habit {
                id,
                name: "Read".to_owned(),
                icon: None,
                done: true
            }]
        );
        assert!(!of_day(&conn, "2027-01-02").unwrap()[0].done);

        set_done(&conn, "2027-01-01", id, false).unwrap();
        assert!(!of_day(&conn, "2027-01-01").unwrap()[0].done);
    }
}
