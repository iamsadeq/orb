//! The app's own idea of "today": local time, with the day starting at 04:00
//! by default. Times are stored in UTC.

use chrono::{
    DateTime, Duration, Local, NaiveDate, NaiveDateTime, NaiveTime, SecondsFormat, TimeZone,
    Timelike, Utc,
};
use rusqlite::Connection;

use super::settings;

const DEFAULT_DAY_START_MINUTES: i64 = 4 * 60;
/// Development builds only: how many days "today" is moved ahead.
const DEV_OFFSET: &str = "dev.day_offset";

pub fn today(conn: &Connection) -> rusqlite::Result<String> {
    Ok(current_day(conn)?.to_string())
}

fn current_day(conn: &Connection) -> rusqlite::Result<NaiveDate> {
    Ok(logical_day(now(conn)?, day_start(conn)?))
}

/// What the clock on the wall shows.
pub fn now(conn: &Connection) -> rusqlite::Result<NaiveDateTime> {
    Ok(Local::now().naive_local() + Duration::days(dev_offset(conn)?))
}

/// The last `count` days, today last.
pub fn last_days(conn: &Connection, count: i64) -> rusqlite::Result<Vec<String>> {
    let today = current_day(conn)?;
    let days = (0..count).rev().map(|back| today - Duration::days(back));
    Ok(days.map(|day| day.to_string()).collect())
}

/// The app's day that a moment, in milliseconds since 1970, belongs to.
pub fn day_of(conn: &Connection, time: i64) -> rusqlite::Result<String> {
    let time = DateTime::from_timestamp_millis(time).ok_or(rusqlite::Error::InvalidQuery)?;
    let local = time.with_timezone(&Local).naive_local();
    Ok(logical_day(local, day_start(conn)?).to_string())
}

/// Minutes after midnight.
pub fn day_start(conn: &Connection) -> rusqlite::Result<i64> {
    Ok(number(conn, settings::DAY_START)?.unwrap_or(DEFAULT_DAY_START_MINUTES))
}

/// When `day` starts and ends, in milliseconds since 1970.
pub fn bounds(conn: &Connection, day: &str) -> rusqlite::Result<(i64, i64)> {
    let day: NaiveDate = day.parse().map_err(|_| rusqlite::Error::InvalidQuery)?;
    let day_start = Duration::minutes(day_start(conn)?);
    let start_of = |day: NaiveDate| {
        let local = day.and_time(NaiveTime::MIN) + day_start;
        // A time skipped by the change to summer time does not exist.
        let utc = Local.from_local_datetime(&local).earliest();
        utc.map_or(local.and_utc().timestamp_millis(), |t| t.timestamp_millis())
    };
    Ok((start_of(day), start_of(day + Duration::days(1))))
}

/// Whether the clock has passed `minutes` after midnight within the app's day:
/// one in the night still comes after five in the afternoon.
pub fn is_past(conn: &Connection, minutes: i64) -> rusqlite::Result<bool> {
    let day_start = day_start(conn)?;
    let now = i64::from(Local::now().num_seconds_from_midnight() / 60);
    Ok(is_past_within_day(now, minutes, day_start))
}

fn is_past_within_day(now: i64, minutes: i64, day_start: i64) -> bool {
    let into_day = |time: i64| (time - day_start).rem_euclid(24 * 60);
    into_day(now) >= into_day(minutes)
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

pub fn number(conn: &Connection, key: &str) -> rusqlite::Result<Option<i64>> {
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

    #[test]
    fn the_evening_lasts_until_the_day_ends() {
        let past_five = |hour: i64| is_past_within_day(hour * 60, 17 * 60, 4 * 60);
        assert!(!past_five(4) && !past_five(9) && !past_five(16));
        assert!(past_five(17) && past_five(23) && past_five(0) && past_five(3));
    }
}
