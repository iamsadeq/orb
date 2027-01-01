use chrono::{DateTime, Duration, Utc};
use rusqlite::{Connection, OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
};

pub const MAX_PER_DAY: usize = 3;
/// After "Later" the question comes back once, this much later.
const ASK_AGAIN_MINUTES: i64 = 60;

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "signals",
    migrations: &[Migration {
        version: 1,
        name: "create_days_and_signals",
        sql: "CREATE TABLE days (
                  day                 TEXT PRIMARY KEY NOT NULL,
                  signals_entered_at  TEXT,
                  closed_at           TEXT,
                  prompt_dismissals   INTEGER NOT NULL DEFAULT 0,
                  prompt_dismissed_at TEXT
              ) STRICT;
              CREATE TABLE signals (
                  id           INTEGER PRIMARY KEY,
                  day          TEXT    NOT NULL REFERENCES days (day),
                  position     INTEGER NOT NULL CHECK (position BETWEEN 1 AND 3),
                  text         TEXT    NOT NULL,
                  status       TEXT    NOT NULL DEFAULT 'open'
                               CHECK (status IN ('open', 'done', 'tomorrow', 'deleted')),
                  carried_from INTEGER REFERENCES signals (id),
                  created_at   TEXT    NOT NULL
              ) STRICT;
              CREATE INDEX signals_by_day ON signals (day);",
    }],
};

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Signal {
    pub id: i64,
    pub text: String,
    pub done: bool,
}

/// An earlier day whose signals were left open.
#[derive(Serialize, Debug, PartialEq)]
pub struct Review {
    pub day: String,
    pub signals: Vec<Signal>,
}

#[derive(Serialize, Debug)]
pub struct DayState {
    pub day: String,
    pub entered: bool,
    pub closed: bool,
    pub signals: Vec<Signal>,
    /// Signals moved here from an earlier day, offered as a starting point.
    pub carried: Vec<Signal>,
    pub review: Option<Review>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    /// Set when editing a signal that is already saved.
    pub id: Option<i64>,
    pub carried_from: Option<i64>,
    pub text: String,
}

#[derive(Deserialize, Debug, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Decision {
    Done,
    Today,
    Delete,
}

#[derive(Deserialize, Debug, Clone, Copy)]
pub struct Reviewed {
    pub id: i64,
    pub decision: Decision,
}

#[derive(Deserialize, Debug, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Outcome {
    Done,
    Tomorrow,
    Delete,
}

/// What became of a signal when its day was ended.
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct Closing {
    pub id: i64,
    pub outcome: Outcome,
}

fn read_signal(row: &Row<'_>) -> rusqlite::Result<Signal> {
    Ok(Signal {
        id: row.get(0)?,
        text: row.get(1)?,
        done: row.get(2)?,
    })
}

pub fn load(conn: &Connection, day: &str) -> rusqlite::Result<DayState> {
    Ok(DayState {
        day: day.to_owned(),
        entered: day_has(conn, day, "signals_entered_at")?,
        closed: day_has(conn, day, "closed_at")?,
        signals: signals_of(conn, day)?,
        carried: carried_to(conn, day)?,
        review: review_before(conn, day)?,
    })
}

fn day_has(conn: &Connection, day: &str, column: &'static str) -> rusqlite::Result<bool> {
    conn.query_row(
        &format!("SELECT EXISTS (SELECT 1 FROM days WHERE day = ?1 AND {column} IS NOT NULL)"),
        [day],
        |row| row.get(0),
    )
}

/// Signals were entered, but the day has not been ended yet.
pub fn is_open(conn: &Connection, day: &str) -> rusqlite::Result<bool> {
    Ok(day_has(conn, day, "signals_entered_at")? && !day_has(conn, day, "closed_at")?)
}

pub fn signals_of(conn: &Connection, day: &str) -> rusqlite::Result<Vec<Signal>> {
    conn.prepare(
        "SELECT id, text, status = 'done' FROM signals
         WHERE day = ?1 AND status <> 'deleted' ORDER BY position, id",
    )?
    .query_map([day], read_signal)?
    .collect()
}

fn carried_to(conn: &Connection, day: &str) -> rusqlite::Result<Vec<Signal>> {
    conn.prepare(
        "SELECT id, text, 0 FROM signals AS s
         WHERE day < ?1 AND status = 'tomorrow'
           AND NOT EXISTS (SELECT 1 FROM signals WHERE carried_from = s.id)
         ORDER BY day DESC, position LIMIT ?2",
    )?
    .query_map(params![day, MAX_PER_DAY as i64], read_signal)?
    .collect()
}

fn review_before(conn: &Connection, day: &str) -> rusqlite::Result<Option<Review>> {
    let last: Option<String> = conn
        .query_row(
            "SELECT day FROM signals WHERE day < ?1 AND status = 'open' ORDER BY day DESC LIMIT 1",
            [day],
            |row| row.get(0),
        )
        .optional()?;
    let Some(last) = last else { return Ok(None) };
    let signals = conn
        .prepare(
            "SELECT id, text, 0 FROM signals WHERE day = ?1 AND status = 'open' ORDER BY position",
        )?
        .query_map([&last], read_signal)?
        .collect::<Result<_, _>>()?;
    Ok(Some(Review { day: last, signals }))
}

/// "Today" keeps the signal as carried over until today's signals are saved.
pub fn review(conn: &mut Connection, day: &str, reviewed: &[Reviewed]) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    for item in reviewed {
        let status = match item.decision {
            Decision::Done => "done",
            Decision::Today => "tomorrow",
            Decision::Delete => "deleted",
        };
        tx.execute(
            "UPDATE signals SET status = ?3 WHERE id = ?1 AND day < ?2 AND status = 'open'",
            params![item.id, day, status],
        )?;
    }
    tx.commit()
}

/// Ends `day`. Can be repeated to correct it. Part of a larger transaction.
pub fn close(
    conn: &Connection,
    day: &str,
    closings: &[Closing],
    today: &str,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO days (day, closed_at) VALUES (?1, ?2)
         ON CONFLICT (day) DO UPDATE SET closed_at = excluded.closed_at",
        params![day, clock::utc_text(Utc::now())],
    )?;
    for closing in closings {
        let status = match closing.outcome {
            Outcome::Done => "done",
            Outcome::Tomorrow => "tomorrow",
            Outcome::Delete => "deleted",
        };
        conn.execute(
            "UPDATE signals SET status = ?3 WHERE id = ?1 AND day = ?2 AND day <= ?4",
            params![closing.id, day, status, today],
        )?;
    }
    Ok(())
}

/// Saves today's signals, both the first time and when they are edited.
/// The caller makes sure there are 1 to 3 entries with text.
pub fn enter(conn: &mut Connection, day: &str, entries: &[Entry]) -> rusqlite::Result<()> {
    let now = clock::utc_text(Utc::now());
    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO days (day, signals_entered_at) VALUES (?1, ?2)
         ON CONFLICT (day) DO UPDATE
         SET signals_entered_at = COALESCE(signals_entered_at, excluded.signals_entered_at)",
        params![day, now],
    )?;
    for old in signals_of(&tx, day)? {
        if !entries.iter().any(|entry| entry.id == Some(old.id)) {
            tx.execute(
                "UPDATE signals SET status = 'deleted' WHERE id = ?1",
                [old.id],
            )?;
        }
    }
    for (entry, position) in entries.iter().zip(1i64..) {
        let text = entry.text.trim();
        if let Some(id) = entry.id {
            tx.execute(
                "UPDATE signals SET text = ?3, position = ?4 WHERE id = ?1 AND day = ?2",
                params![id, day, text, position],
            )?;
        } else {
            tx.execute(
                "INSERT INTO signals (day, position, text, carried_from, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![day, position, text, entry.carried_from, now],
            )?;
        }
    }
    // Carried signals the user cleared from the form should not come back.
    tx.execute(
        "UPDATE signals SET status = 'deleted'
         WHERE day < ?1 AND status = 'tomorrow'
           AND id NOT IN (SELECT carried_from FROM signals WHERE carried_from IS NOT NULL)",
        [day],
    )?;
    tx.commit()
}

pub fn set_done(conn: &Connection, day: &str, id: i64, done: bool) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE signals SET status = ?3
         WHERE id = ?1 AND day = ?2 AND status <> 'deleted'",
        params![id, day, if done { "done" } else { "open" }],
    )?;
    Ok(())
}

pub fn dismiss_prompt(conn: &Connection, day: &str, now: DateTime<Utc>) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO days (day, prompt_dismissals, prompt_dismissed_at) VALUES (?1, 1, ?2)
         ON CONFLICT (day) DO UPDATE
         SET prompt_dismissals = prompt_dismissals + 1,
             prompt_dismissed_at = excluded.prompt_dismissed_at",
        params![day, clock::utc_text(now)],
    )?;
    Ok(())
}

/// Ask until the signals are entered or the day is ended, at most twice a day.
pub fn should_prompt(conn: &Connection, day: &str, now: DateTime<Utc>) -> rusqlite::Result<bool> {
    let row: Option<(bool, u32, Option<String>)> = conn
        .query_row(
            "SELECT COALESCE(signals_entered_at, closed_at) IS NOT NULL, prompt_dismissals, prompt_dismissed_at
             FROM days WHERE day = ?1",
            [day],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()?;
    Ok(match row {
        None | Some((false, 0, _)) => true,
        Some((false, 1, dismissed_at)) => dismissed_at
            .and_then(|text| DateTime::parse_from_rfc3339(&text).ok())
            .is_none_or(|at| now >= at + Duration::minutes(ASK_AGAIN_MINUTES)),
        Some(_) => false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    const MON: &str = "2027-01-04";
    const TUE: &str = "2027-01-05";
    const FRI: &str = "2027-01-08";

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "foreign_keys", true).unwrap();
        migrations::run(&mut conn, &[MIGRATIONS]).unwrap();
        conn
    }

    fn new(text: &str) -> Entry {
        Entry {
            id: None,
            carried_from: None,
            text: text.to_owned(),
        }
    }

    fn texts(signals: &[Signal]) -> Vec<&str> {
        signals.iter().map(|signal| signal.text.as_str()).collect()
    }

    #[test]
    fn asks_once_a_day_after_signals_are_entered() {
        let mut conn = db();
        let now = Utc::now();
        assert!(should_prompt(&conn, MON, now).unwrap());
        enter(&mut conn, MON, &[new("a")]).unwrap();
        assert!(!should_prompt(&conn, MON, now + Duration::hours(10)).unwrap());
        assert!(should_prompt(&conn, TUE, now).unwrap());
    }

    #[test]
    fn later_asks_once_more_after_an_hour_then_stays_quiet() {
        let conn = db();
        let now = Utc::now();
        dismiss_prompt(&conn, MON, now).unwrap();
        assert!(!should_prompt(&conn, MON, now + Duration::minutes(59)).unwrap());
        assert!(should_prompt(&conn, MON, now + Duration::minutes(61)).unwrap());
        dismiss_prompt(&conn, MON, now + Duration::minutes(61)).unwrap();
        assert!(!should_prompt(&conn, MON, now + Duration::hours(20)).unwrap());
        assert!(should_prompt(&conn, TUE, now + Duration::hours(20)).unwrap());
    }

    #[test]
    fn open_signals_are_reviewed_after_a_gap_and_carried_over() {
        let mut conn = db();
        enter(&mut conn, MON, &[new("done"), new("move"), new("drop")]).unwrap();
        let review_day = load(&conn, FRI).unwrap().review.unwrap();
        assert_eq!(review_day.day, MON);
        let ids: Vec<i64> = review_day.signals.iter().map(|signal| signal.id).collect();
        let decisions = [Decision::Done, Decision::Today, Decision::Delete];
        let reviewed: Vec<Reviewed> = ids
            .iter()
            .zip(decisions)
            .map(|(&id, decision)| Reviewed { id, decision })
            .collect();
        review(&mut conn, FRI, &reviewed).unwrap();

        let friday = load(&conn, FRI).unwrap();
        assert!(friday.review.is_none());
        assert!(!friday.entered);
        assert_eq!(texts(&friday.carried), ["move"]);

        let carried = Entry {
            id: None,
            carried_from: Some(ids[1]),
            text: "move".to_owned(),
        };
        enter(&mut conn, FRI, &[carried, new("fresh")]).unwrap();
        let friday = load(&conn, FRI).unwrap();
        assert_eq!(texts(&friday.signals), ["move", "fresh"]);
        assert!(friday.carried.is_empty());
        assert_eq!(texts(&load(&conn, MON).unwrap().signals), ["done", "move"]);
    }

    #[test]
    fn a_cleared_carried_signal_does_not_come_back() {
        let mut conn = db();
        enter(&mut conn, MON, &[new("old")]).unwrap();
        let id = load(&conn, MON).unwrap().signals[0].id;
        review(
            &mut conn,
            TUE,
            &[Reviewed {
                id,
                decision: Decision::Today,
            }],
        )
        .unwrap();
        enter(&mut conn, TUE, &[new("fresh")]).unwrap();
        assert!(load(&conn, FRI).unwrap().carried.is_empty());
    }

    #[test]
    fn ending_the_day_carries_signals_to_the_next_one() {
        let mut conn = db();
        enter(&mut conn, MON, &[new("a"), new("b"), new("c")]).unwrap();
        assert!(is_open(&conn, MON).unwrap());
        let ids: Vec<i64> = load(&conn, MON)
            .unwrap()
            .signals
            .iter()
            .map(|s| s.id)
            .collect();
        let outcomes = [Outcome::Done, Outcome::Tomorrow, Outcome::Delete];
        let closings: Vec<Closing> = ids
            .iter()
            .zip(outcomes)
            .map(|(&id, outcome)| Closing { id, outcome })
            .collect();
        close(&conn, MON, &closings, MON).unwrap();
        assert!(!is_open(&conn, MON).unwrap());
        assert!(load(&conn, MON).unwrap().closed);

        let tuesday = load(&conn, TUE).unwrap();
        assert!(tuesday.review.is_none());
        assert_eq!(texts(&tuesday.carried), ["b"]);

        // Correcting the day afterwards.
        close(
            &conn,
            MON,
            &[Closing {
                id: ids[1],
                outcome: Outcome::Done,
            }],
            MON,
        )
        .unwrap();
        assert!(load(&conn, TUE).unwrap().carried.is_empty());
    }

    #[test]
    fn a_day_ended_without_signals_is_not_asked_about() {
        let conn = db();
        close(&conn, MON, &[], MON).unwrap();
        assert!(!should_prompt(&conn, MON, Utc::now()).unwrap());
    }

    #[test]
    fn editing_keeps_what_was_done() {
        let mut conn = db();
        enter(&mut conn, MON, &[new("a"), new("b")]).unwrap();
        let before = load(&conn, MON).unwrap().signals;
        set_done(&conn, MON, before[1].id, true).unwrap();
        let kept = Entry {
            id: Some(before[1].id),
            carried_from: None,
            text: "b2".to_owned(),
        };
        enter(&mut conn, MON, &[kept, new("c")]).unwrap();
        let after = load(&conn, MON).unwrap().signals;
        assert_eq!(texts(&after), ["b2", "c"]);
        assert_eq!(
            after.iter().map(|signal| signal.done).collect::<Vec<_>>(),
            [true, false]
        );
    }
}
