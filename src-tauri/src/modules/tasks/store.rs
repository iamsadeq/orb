use chrono::Utc;
use rusqlite::{Connection, params};
use serde::Serialize;

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "tasks",
    migrations: &[Migration {
        version: 1,
        name: "create_tasks",
        // done_day is the app's own day, which does not always match done_at.
        sql: "CREATE TABLE tasks (
                  id         INTEGER PRIMARY KEY,
                  text       TEXT    NOT NULL,
                  list       TEXT    NOT NULL CHECK (list IN ('today', 'week', 'later')),
                  position   INTEGER NOT NULL,
                  created_at TEXT    NOT NULL,
                  done_at    TEXT,
                  done_day   TEXT,
                  CHECK ((done_at IS NULL) = (done_day IS NULL))
              ) STRICT;",
    }],
};

#[derive(Serialize, Debug, PartialEq)]
pub struct Task {
    pub id: i64,
    pub text: String,
    pub done: bool,
}

/// Open tasks of the Today list, and the ones finished during `day`.
pub fn today(conn: &Connection, day: &str) -> rusqlite::Result<Vec<Task>> {
    conn.prepare(
        "SELECT id, text, done_at IS NOT NULL FROM tasks
         WHERE list = 'today' AND (done_day IS NULL OR done_day = ?1)
         ORDER BY position, id",
    )?
    .query_map([day], |row| {
        Ok(Task {
            id: row.get(0)?,
            text: row.get(1)?,
            done: row.get(2)?,
        })
    })?
    .collect()
}

pub fn add_today(conn: &Connection, text: &str) -> rusqlite::Result<()> {
    let text = text.trim();
    if text.is_empty() {
        return Ok(());
    }
    conn.execute(
        "INSERT INTO tasks (text, list, position, created_at)
         VALUES (?1, 'today',
                 (SELECT COALESCE(MAX(position), 0) + 1 FROM tasks WHERE list = 'today'), ?2)",
        params![text, clock::utc_text(Utc::now())],
    )?;
    Ok(())
}

pub fn set_done(conn: &Connection, day: &str, id: i64, done: bool) -> rusqlite::Result<()> {
    let now = clock::utc_text(Utc::now());
    conn.execute(
        "UPDATE tasks SET done_at = ?2, done_day = ?3 WHERE id = ?1",
        params![id, done.then_some(now), done.then_some(day)],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    #[test]
    fn done_tasks_leave_the_next_day_and_open_ones_stay() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        for text in ["first", "  second ", "   "] {
            add_today(&conn, text).unwrap();
        }
        let list = today(&conn, "2027-01-01").unwrap();
        assert_eq!(
            list.iter().map(|t| t.text.as_str()).collect::<Vec<_>>(),
            ["first", "second"]
        );

        set_done(&conn, "2027-01-01", list[0].id, true).unwrap();
        assert!(today(&conn, "2027-01-01").unwrap()[0].done);
        assert_eq!(today(&conn, "2027-01-02").unwrap().len(), 1);

        set_done(&conn, "2027-01-01", list[0].id, false).unwrap();
        assert_eq!(today(&conn, "2027-01-02").unwrap().len(), 2);
    }
}
