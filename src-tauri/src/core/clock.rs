//! The app's own idea of "today": local time, with the day starting at 04:00
//! by default. Times are stored in UTC.

use chrono::{DateTime, Duration, Local, NaiveDate, NaiveDateTime, SecondsFormat, Utc};
use rusqlite::Connection;

use super::settings;

const DEFAULT_DAY_START_MINUTES: i64 = 4 * 60;
/// Development builds only: how many days "today" is moved ahead.
const DEV_OFFSET: &str = "dev.day_offset";

pub fn today(conn: &Connection) -> rusqlite::Result<String> {
    let day_start = number(conn, settings::DAY_START)?.unwrap_or(DEFAULT_DAY_START_MINUTES);
    let day = logical_day(Local::now().naive_local(), day_start);
    Ok((day + Duration::days(dev_offset(conn)?)).to_string())
}

pub fn utc_text(time: DateTime<Utc>) -> String {
    time.to_rfc3339_opts(SecondsFormat::Millis, true)
}

pub fn dev_next_day(conn: &Connection) -> rusqlite::Result<()> {
    settings::set(conn, DEV_OFFSET, &(dev_offset(conn)? + 1).to_string())
}

fn dev_offset(conn: &Connection) -> rusqlite::Result<i64> {
    if cfg!(debug_assertions) {
        Ok(number(conn, DEV_OFFSET)?.unwrap_or(0))
    } else {
        Ok(0)
    }
}

fn number(conn: &Connection, key: &str) -> rusqlite::Result<Option<i64>> {
    Ok(settings::get(conn, key)?.and_then(|value| value.parse().ok()))
}

fn logical_day(local: NaiveDateTime, day_start_minutes: i64) -> NaiveDate {
    (local - Duration::minutes(day_start_minutes)).date()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day_at(local: &str) -> String {
        let local = NaiveDateTime::parse_from_str(local, "%Y-%m-%d %H:%M:%S").unwrap();
        logical_day(local, DEFAULT_DAY_START_MINUTES).to_string()
    }

    #[test]
    fn night_belongs_to_the_previous_day() {
        assert_eq!(day_at("2027-01-02 01:00:00"), "2027-01-01");
        assert_eq!(day_at("2027-01-02 03:59:59"), "2027-01-01");
        assert_eq!(day_at("2027-01-02 04:00:00"), "2027-01-02");
        assert_eq!(day_at("2027-01-01 02:00:00"), "2026-12-31");
    }
}
