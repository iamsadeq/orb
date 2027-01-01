use chrono::{NaiveDate, NaiveDateTime, Utc};
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

use crate::core::{
    clock,
    migrations::{Migration, ModuleMigrations},
    settings,
};

const MAIN: &str = "calendar.main";
const WEEK_START: &str = "calendar.week_start";
const SETS: &str = "calendar.sets";
const HIJRI_SHIFT: &str = "calendar.hijri_shift";
const REMIND: &str = "calendar.remind";
/// Until when every plan was told, by the clock on the wall.
const SETTLED: &str = "calendar.settled";
const SETTLED_FORMAT: &str = "%Y-%m-%dT%H:%M:%S";

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "calendar",
    migrations: &[Migration {
        version: 1,
        name: "create_plans",
        // `day` is always written in the Gregorian calendar. A plan that comes
        // back every month or year counts them in the one in `calendar`.
        sql: "CREATE TABLE plans (
                  id         INTEGER PRIMARY KEY,
                  day        TEXT    NOT NULL,
                  time       INTEGER CHECK (time BETWEEN 0 AND 1439),
                  text       TEXT    NOT NULL,
                  repeat     TEXT    NOT NULL DEFAULT 'never'
                             CHECK (repeat IN ('never', 'week', 'month', 'year')),
                  calendar   TEXT    NOT NULL DEFAULT 'gregory'
                             CHECK (calendar IN ('gregory', 'persian', 'islamic-umalqura')),
                  created_at TEXT    NOT NULL,
                  deleted_at TEXT
              ) STRICT;",
    }],
};

/// A choice that is stored under the name the page uses for it.
macro_rules! named {
    ($name:ident { $($value:ident = $key:literal),+ }) => {
        #[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
        pub enum $name {
            $(#[serde(rename = $key)] $value),+
        }

        impl $name {
            fn key(self) -> &'static str {
                match self { $(Self::$value => $key),+ }
            }

            fn of(key: &str) -> Option<Self> {
                match key { $($key => Some(Self::$value),)+ _ => None }
            }
        }
    };
}

named!(Calendar {
    Gregorian = "gregory",
    Persian = "persian",
    Hijri = "islamic-umalqura"
});
named!(Repeat {
    Never = "never",
    Week = "week",
    Month = "month",
    Year = "year"
});
named!(Set {
    World = "world",
    Islamic = "islamic",
    Turkey = "turkey",
    Persian = "persian"
});

#[derive(Serialize, Debug, PartialEq)]
pub struct Plan {
    id: i64,
    /// The first day, for one that is repeated.
    day: String,
    /// Minutes after midnight.
    time: Option<i64>,
    text: String,
    repeat: Repeat,
    calendar: Calendar,
}

#[derive(Deserialize, Debug)]
pub struct NewPlan {
    day: String,
    time: Option<i64>,
    text: String,
    repeat: Repeat,
    calendar: Calendar,
}

impl NewPlan {
    pub fn is_valid(&self) -> bool {
        !self.text.trim().is_empty()
            && self.day.len() == 10
            && self.day.parse::<NaiveDate>().is_ok()
            && self.time.is_none_or(|time| (0..24 * 60).contains(&time))
    }
}

pub fn all(conn: &Connection) -> rusqlite::Result<Vec<Plan>> {
    conn.prepare(
        "SELECT id, day, time, text, repeat, calendar FROM plans
         WHERE deleted_at IS NULL ORDER BY time IS NOT NULL, time, id",
    )?
    .query_map([], |row| {
        let repeat: String = row.get(4)?;
        let calendar: String = row.get(5)?;
        Ok(Plan {
            id: row.get(0)?,
            day: row.get(1)?,
            time: row.get(2)?,
            text: row.get(3)?,
            repeat: Repeat::of(&repeat).unwrap_or(Repeat::Never),
            calendar: Calendar::of(&calendar).unwrap_or(Calendar::Gregorian),
        })
    })?
    .collect()
}

pub fn save(conn: &Connection, id: Option<i64>, plan: &NewPlan) -> rusqlite::Result<()> {
    let NewPlan {
        day,
        time,
        text,
        repeat,
        calendar,
    } = plan;
    let text = text.trim();
    match id {
        Some(id) => conn.execute(
            "UPDATE plans SET day = ?2, time = ?3, text = ?4, repeat = ?5, calendar = ?6
             WHERE id = ?1",
            params![id, day, time, text, repeat.key(), calendar.key()],
        )?,
        None => conn.execute(
            "INSERT INTO plans (day, time, text, repeat, calendar, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                day,
                time,
                text,
                repeat.key(),
                calendar.key(),
                clock::utc_text(Utc::now())
            ],
        )?,
    };
    Ok(())
}

/// A deleted plan stays in the database, so that it can be brought back.
pub fn set_deleted(conn: &Connection, id: i64, deleted: bool) -> rusqlite::Result<()> {
    let now = clock::utc_text(Utc::now());
    conn.execute(
        "UPDATE plans SET deleted_at = ?2 WHERE id = ?1",
        params![id, deleted.then_some(now)],
    )?;
    Ok(())
}

/// Whatever the user has not chosen follows the language.
#[derive(Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Options {
    main: Option<Calendar>,
    /// Sunday is 0.
    week_start: Option<u8>,
    /// The special days to show.
    sets: Option<Vec<Set>>,
    /// The new moon is seen a day earlier or later in some countries.
    hijri_shift: i64,
    /// Whether Windows says when the time of a plan has come.
    remind: bool,
}

pub fn options(conn: &Connection) -> rusqlite::Result<Options> {
    let week_start = clock::number(conn, WEEK_START)?;
    Ok(Options {
        main: settings::get(conn, MAIN)?.and_then(|key| Calendar::of(&key)),
        week_start: week_start.and_then(|day| u8::try_from(day).ok().filter(|day| *day < 7)),
        sets: settings::get(conn, SETS)?.map(|sets| sets.split(',').filter_map(Set::of).collect()),
        hijri_shift: clock::number(conn, HIJRI_SHIFT)?.unwrap_or(0).clamp(-1, 1),
        remind: reminds(conn)?,
    })
}

pub fn set_options(conn: &mut Connection, options: &Options) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    if let Some(main) = options.main {
        settings::set(&tx, MAIN, main.key())?;
    }
    if let Some(day) = options.week_start {
        settings::set(&tx, WEEK_START, &day.to_string())?;
    }
    if let Some(sets) = &options.sets {
        let keys: Vec<&str> = sets.iter().map(|set| set.key()).collect();
        settings::set(&tx, SETS, &keys.join(","))?;
    }
    settings::set(&tx, HIJRI_SHIFT, &options.hijri_shift.to_string())?;
    settings::set(&tx, REMIND, if options.remind { "on" } else { "off" })?;
    tx.commit()
}

pub fn reminds(conn: &Connection) -> rusqlite::Result<bool> {
    Ok(settings::get(conn, REMIND)?.as_deref() != Some("off"))
}

pub fn settled(conn: &Connection) -> rusqlite::Result<Option<NaiveDateTime>> {
    let saved = settings::get(conn, SETTLED)?;
    Ok(saved.and_then(|text| NaiveDateTime::parse_from_str(&text, SETTLED_FORMAT).ok()))
}

pub fn set_settled(conn: &Connection, time: NaiveDateTime) -> rusqlite::Result<()> {
    settings::set(conn, SETTLED, &time.format(SETTLED_FORMAT).to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn, &[settings::MIGRATIONS, MIGRATIONS]).unwrap();
        conn
    }

    fn plan(time: Option<i64>, text: &str) -> NewPlan {
        NewPlan {
            day: "2027-01-08".to_owned(),
            time,
            text: text.to_owned(),
            repeat: Repeat::Year,
            calendar: Calendar::Persian,
        }
    }

    fn texts(conn: &Connection) -> Vec<String> {
        let plans = all(conn).unwrap();
        plans.into_iter().map(|plan| plan.text).collect()
    }

    #[test]
    fn plans_are_saved_changed_and_brought_back() {
        let conn = db();
        save(&conn, None, &plan(Some(840), " Dentist ")).unwrap();
        save(&conn, None, &plan(Some(540), "Exam")).unwrap();
        save(&conn, None, &plan(None, "Birthday")).unwrap();
        assert_eq!(texts(&conn), ["Birthday", "Exam", "Dentist"]);
        let first = &all(&conn).unwrap()[1];
        assert_eq!(
            (first.repeat, first.calendar, first.time),
            (Repeat::Year, Calendar::Persian, Some(540))
        );

        save(&conn, Some(1), &plan(None, "Doctor")).unwrap();
        set_deleted(&conn, 2, true).unwrap();
        assert_eq!(texts(&conn), ["Doctor", "Birthday"]);
        set_deleted(&conn, 2, false).unwrap();
        assert_eq!(texts(&conn), ["Doctor", "Birthday", "Exam"]);
    }

    #[test]
    fn a_plan_needs_a_text_a_day_and_a_real_time() {
        assert!(plan(Some(1439), "a").is_valid());
        assert!(!plan(Some(1440), "a").is_valid());
        assert!(!plan(None, "  ").is_valid());
        let mut wrong = plan(None, "a");
        wrong.day = "2027-02-30".to_owned();
        assert!(!wrong.is_valid());
    }

    #[test]
    fn the_choices_stay_empty_until_they_are_made() {
        let mut conn = db();
        let none = options(&conn).unwrap();
        assert_eq!(
            (none.main, none.week_start, none.sets.as_ref(), none.remind),
            (None, None, None, true)
        );
        let chosen = Options {
            main: Some(Calendar::Hijri),
            week_start: Some(6),
            sets: Some(vec![Set::Islamic, Set::Turkey]),
            hijri_shift: -1,
            remind: false,
        };
        set_options(&mut conn, &chosen).unwrap();
        assert_eq!(options(&conn).unwrap(), chosen);
        let empty = Options {
            sets: Some(Vec::new()),
            ..chosen
        };
        set_options(&mut conn, &empty).unwrap();
        assert_eq!(options(&conn).unwrap().sets, Some(Vec::new()));
    }

    #[test]
    fn the_last_look_is_kept_to_the_second() {
        let conn = db();
        assert_eq!(settled(&conn).unwrap(), None);
        let time = "2027-01-02T09:00:07".parse().unwrap();
        set_settled(&conn, time).unwrap();
        assert_eq!(settled(&conn).unwrap(), Some(time));
    }
}
