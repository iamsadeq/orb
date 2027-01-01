use chrono::Utc;
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "tasks",
    migrations: &[
        Migration {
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
        },
        Migration {
            version: 2,
            name: "add_deleted_at",
            sql: "ALTER TABLE tasks ADD COLUMN deleted_at TEXT;",
        },
    ],
};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum List {
    Today,
    Week,
    Later,
}

impl List {
    fn key(self) -> &'static str {
        match self {
            Self::Today => "today",
            Self::Week => "week",
            Self::Later => "later",
        }
    }
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Task {
    pub id: i64,
    pub text: String,
    pub done: bool,
}

/// Open tasks of a list, and the ones finished during `day`.
pub fn of_list(conn: &Connection, list: List, day: &str) -> rusqlite::Result<Vec<Task>> {
    conn.prepare(
        "SELECT id, text, done_at IS NOT NULL FROM tasks
         WHERE list = ?1 AND deleted_at IS NULL AND (done_day IS NULL OR done_day = ?2)
         ORDER BY position, id",
    )?
    .query_map([list.key(), day], |row| {
        Ok(Task {
            id: row.get(0)?,
            text: row.get(1)?,
            done: row.get(2)?,
        })
    })?
    .collect()
}

pub fn add(conn: &Connection, list: List, text: &str) -> rusqlite::Result<()> {
    let text = text.trim();
    if text.is_empty() {
        return Ok(());
    }
    conn.execute(
        "INSERT INTO tasks (text, list, position, created_at)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(position), 0) + 1 FROM tasks WHERE list = ?2), ?3)",
        params![text, list.key(), clock::utc_text(Utc::now())],
    )?;
    Ok(())
}

/// Empty text changes nothing.
pub fn edit(conn: &Connection, id: i64, text: &str) -> rusqlite::Result<()> {
    let text = text.trim();
    if !text.is_empty() {
        conn.execute(
            "UPDATE tasks SET text = ?2 WHERE id = ?1",
            params![id, text],
        )?;
    }
    Ok(())
}

/// A deleted task stays in the database, so that it can be brought back.
pub fn set_deleted(conn: &Connection, id: i64, deleted: bool) -> rusqlite::Result<()> {
    let now = clock::utc_text(Utc::now());
    conn.execute(
        "UPDATE tasks SET deleted_at = ?2 WHERE id = ?1",
        params![id, deleted.then_some(now)],
    )?;
    Ok(())
}

/// Puts a task in front of another one, or at the end of the list.
pub fn move_to(
    conn: &mut Connection,
    id: i64,
    list: List,
    before: Option<i64>,
) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    let mut ids = tx
        .prepare("SELECT id FROM tasks WHERE list = ?1 AND id <> ?2 ORDER BY position, id")?
        .query_map(params![list.key(), id], |row| row.get(0))?
        .collect::<rusqlite::Result<Vec<i64>>>()?;
    let place = ids.iter().position(|other| Some(*other) == before);
    ids.insert(place.unwrap_or(ids.len()), id);
    for (position, id) in (1i64..).zip(ids) {
        tx.execute(
            "UPDATE tasks SET list = ?2, position = ?3 WHERE id = ?1",
            params![id, list.key(), position],
        )?;
    }
    tx.commit()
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

    fn texts(conn: &Connection, list: List) -> Vec<String> {
        let tasks = of_list(conn, list, "2027-01-01").unwrap();
        tasks.into_iter().map(|task| task.text).collect()
    }

    #[test]
    fn tasks_are_moved_edited_and_brought_back() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        for text in ["a", "b", "c"] {
            add(&conn, List::Today, text).unwrap();
        }
        add(&conn, List::Week, "w").unwrap();

        move_to(&mut conn, 3, List::Today, Some(1)).unwrap();
        assert_eq!(texts(&conn, List::Today), ["c", "a", "b"]);
        move_to(&mut conn, 1, List::Week, Some(4)).unwrap();
        move_to(&mut conn, 2, List::Week, None).unwrap();
        assert_eq!(texts(&conn, List::Week), ["a", "w", "b"]);

        edit(&conn, 4, " week ").unwrap();
        edit(&conn, 4, "  ").unwrap();
        set_deleted(&conn, 1, true).unwrap();
        assert_eq!(texts(&conn, List::Week), ["week", "b"]);
        set_deleted(&conn, 1, false).unwrap();
        assert_eq!(texts(&conn, List::Week), ["a", "week", "b"]);
    }

    #[test]
    fn done_tasks_leave_the_next_day_and_open_ones_stay() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        for text in ["first", "  second ", "   "] {
            add(&conn, List::Today, text).unwrap();
        }
        let list = of_list(&conn, List::Today, "2027-01-01").unwrap();
        assert_eq!(
            list.iter().map(|t| t.text.as_str()).collect::<Vec<_>>(),
            ["first", "second"]
        );

        set_done(&conn, "2027-01-01", list[0].id, true).unwrap();
        assert!(of_list(&conn, List::Today, "2027-01-01").unwrap()[0].done);
        assert_eq!(of_list(&conn, List::Today, "2027-01-02").unwrap().len(), 1);

        set_done(&conn, "2027-01-01", list[0].id, false).unwrap();
        assert_eq!(of_list(&conn, List::Today, "2027-01-02").unwrap().len(), 2);
    }
}
