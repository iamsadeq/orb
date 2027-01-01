use chrono::Utc;
use rusqlite::{Connection, params};
use serde::Serialize;

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "habits",
    migrations: &[Migration {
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
    }],
};

#[derive(Serialize, Debug, PartialEq)]
pub struct Habit {
    pub id: i64,
    pub name: String,
    pub done: bool,
}

pub fn of_day(conn: &Connection, day: &str) -> rusqlite::Result<Vec<Habit>> {
    conn.prepare(
        "SELECT id, name, EXISTS (SELECT 1 FROM habit_logs WHERE habit_id = habits.id AND day = ?1)
         FROM habits WHERE archived_at IS NULL ORDER BY position, id",
    )?
    .query_map([day], |row| {
        Ok(Habit {
            id: row.get(0)?,
            name: row.get(1)?,
            done: row.get(2)?,
        })
    })?
    .collect()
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
                done: true
            }]
        );
        assert!(!of_day(&conn, "2027-01-02").unwrap()[0].done);

        set_done(&conn, "2027-01-01", id, false).unwrap();
        assert!(!of_day(&conn, "2027-01-01").unwrap()[0].done);
    }
}
