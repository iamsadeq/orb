use chrono::Utc;
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

use crate::{
    core::{
        clock,
        migrations::{Migration, ModuleMigrations},
    },
    modules::signals::store as signals,
};

/// Nobody plans a longer task for one day.
pub const MAX_MINUTES: i64 = 12 * 60;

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
        Migration {
            version: 3,
            name: "add_minutes",
            // How long the user expects it to take. Empty is fine.
            sql: "ALTER TABLE tasks ADD COLUMN minutes INTEGER CHECK (minutes > 0);",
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
    pub minutes: Option<i64>,
}

/// Open tasks of a list, and the ones finished during `day`.
pub fn of_list(conn: &Connection, list: List, day: &str) -> rusqlite::Result<Vec<Task>> {
    conn.prepare(
        "SELECT id, text, done_at IS NOT NULL, minutes FROM tasks
         WHERE list = ?1 AND deleted_at IS NULL AND (done_day IS NULL OR done_day = ?2)
         ORDER BY position, id",
    )?
    .query_map([list.key(), day], |row| {
        Ok(Task {
            id: row.get(0)?,
            text: row.get(1)?,
            done: row.get(2)?,
            minutes: row.get(3)?,
        })
    })?
    .collect()
}

/// A time at the end of the text, like "30m", is taken as how long it takes.
pub fn add(conn: &Connection, list: List, text: &str) -> rusqlite::Result<()> {
    let (text, minutes) = split_minutes(text.trim());
    if text.is_empty() {
        return Ok(());
    }
    conn.execute(
        "INSERT INTO tasks (text, list, position, created_at, minutes)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(position), 0) + 1 FROM tasks WHERE list = ?2), ?3, ?4)",
        params![text, list.key(), clock::utc_text(Utc::now()), minutes],
    )?;
    Ok(())
}

pub fn set_minutes(conn: &Connection, id: i64, minutes: Option<i64>) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE tasks SET minutes = ?2 WHERE id = ?1",
        params![id, minutes],
    )?;
    Ok(())
}

/// Nothing changes if the day has no room for another signal.
pub fn to_signal(conn: &mut Connection, day: &str, id: i64) -> rusqlite::Result<Option<i64>> {
    let tx = conn.transaction()?;
    let text: String = tx.query_row(
        "SELECT text FROM tasks WHERE id = ?1 AND deleted_at IS NULL",
        [id],
        |row| row.get(0),
    )?;
    let Some(signal) = signals::add(&tx, day, &text)? else {
        return Ok(None);
    };
    set_deleted(&tx, id, true)?;
    tx.commit()?;
    Ok(Some(signal))
}

pub fn from_signal(
    conn: &mut Connection,
    day: &str,
    signal: i64,
    task: Option<i64>,
) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    let text = signals::remove(&tx, day, signal)?;
    match task {
        Some(id) => set_deleted(&tx, id, false)?,
        None => add(&tx, List::Today, &text)?,
    }
    tx.commit()
}

/// "Edit photos 1h 30m" becomes "Edit photos" and 90. Also understands "45 min"
/// and the other languages of the app.
fn split_minutes(text: &str) -> (&str, Option<i64>) {
    let plain = (text, None);
    let Some((rest, last)) = last_word(text) else {
        return plain;
    };
    // The unit may be a word of its own.
    let (rest, number, unit) = if last.starts_with(|c: char| digit(c).is_some()) {
        let end = last.find(|c: char| digit(c).is_none());
        let (number, unit) = last.split_at(end.unwrap_or(last.len()));
        (rest, number, unit)
    } else {
        match last_word(rest) {
            Some((before, number)) => (before, number, last),
            None => return plain,
        }
    };
    let number: Option<String> = number.chars().map(digit).collect();
    let number = number.and_then(|number| number.parse::<i64>().ok());
    let (Some(number), false) = (number, rest.is_empty()) else {
        return plain;
    };
    let minutes = match unit.to_lowercase().as_str() {
        // More than that is rather "Swim 400m".
        "m" | "min" | "mins" | "minutes" | "dk" | "dakika" | "د" | "دقيقة" | "دقائق" | "دقیقه"
            if number <= 240 =>
        {
            number
        }
        "h" | "hr" | "hour" | "hours" | "sa" | "saat" | "س" | "ساعة" | "ساعات" | "ساعت" => {
            number.saturating_mul(60)
        }
        _ => return plain,
    };
    if !(1..=MAX_MINUTES).contains(&minutes) {
        return plain;
    }
    // "1h" may stand in front of the minutes.
    match split_minutes(rest) {
        (text, Some(hours))
            if minutes < 60 && hours % 60 == 0 && hours + minutes <= MAX_MINUTES =>
        {
            (text, Some(hours + minutes))
        }
        _ => (rest, Some(minutes)),
    }
}

/// Arabic and Persian have digits of their own.
fn digit(c: char) -> Option<char> {
    let value = match c {
        '0'..='9' => return Some(c),
        '٠'..='٩' => c as u32 - '٠' as u32,
        '۰'..='۹' => c as u32 - '۰' as u32,
        _ => return None,
    };
    char::from_digit(value, 10)
}

/// Everything before the last word, and that word.
fn last_word(text: &str) -> Option<(&str, &str)> {
    let text = text.trim_end();
    let start = text.rfind(char::is_whitespace).map_or(0, |at| {
        at + text[at..].chars().next().map_or(0, char::len_utf8)
    });
    let (rest, word) = text.split_at(start);
    (!word.is_empty()).then(|| (rest.trim_end(), word))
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
    use crate::core::{migrations, settings};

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
    fn a_task_becomes_a_signal_and_comes_back() {
        const DAY: &str = "2027-01-01";
        let mut conn = Connection::open_in_memory().unwrap();
        let modules = [settings::MIGRATIONS, signals::MIGRATIONS, MIGRATIONS];
        migrations::run(&mut conn, &modules).unwrap();
        for text in ["a", "b 20m", "c", "d"] {
            add(&conn, List::Today, text).unwrap();
        }
        let signals = |conn: &Connection| -> Vec<String> {
            let signals = signals::signals_of(conn, DAY).unwrap();
            signals.into_iter().map(|signal| signal.text).collect()
        };

        let signal = to_signal(&mut conn, DAY, 2).unwrap().unwrap();
        assert_eq!(texts(&conn, List::Today), ["a", "c", "d"]);
        assert_eq!(signals(&conn), ["b"]);
        from_signal(&mut conn, DAY, signal, Some(2)).unwrap();
        assert_eq!(texts(&conn, List::Today), ["a", "b", "c", "d"]);
        assert!(signals(&conn).is_empty());

        for id in [1, 2, 3] {
            assert!(to_signal(&mut conn, DAY, id).unwrap().is_some());
        }
        assert_eq!(to_signal(&mut conn, DAY, 4).unwrap(), None);
        assert_eq!(texts(&conn, List::Today), ["d"]);

        let first = signals::signals_of(&conn, DAY).unwrap()[0].id;
        from_signal(&mut conn, DAY, first, None).unwrap();
        assert_eq!(texts(&conn, List::Today), ["d", "a"]);
        assert_eq!(signals(&conn), ["b", "c"]);
    }

    #[test]
    fn a_time_at_the_end_is_the_length_of_the_task() {
        for (typed, text, minutes) in [
            ("Edit photos 30m", "Edit photos", Some(30)),
            ("Edit photos 45 min", "Edit photos", Some(45)),
            ("Edit photos 2h", "Edit photos", Some(120)),
            ("Edit photos 1h 30m", "Edit photos", Some(90)),
            ("Çekim planı 20 dk", "Çekim planı", Some(20)),
            ("ویرایش عکس ۳۰ دقیقه", "ویرایش عکس", Some(30)),
            ("ویرایش عکس ۱ ساعت ۳۰ دقیقه", "ویرایش عکس", Some(90)),
            ("تعديل الصور ٤٥ د", "تعديل الصور", Some(45)),
            ("تعديل الصور 2 ساعة", "تعديل الصور", Some(120)),
            ("Read chapter 4", "Read chapter 4", None),
            ("Print 3 photos", "Print 3 photos", None),
            ("30m", "30m", None),
            ("min", "min", None),
            ("Swim 400m", "Swim 400m", None),
            ("Nothing 0m", "Nothing 0m", None),
            ("", "", None),
        ] {
            assert_eq!(split_minutes(typed), (text, minutes), "{typed}");
        }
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
