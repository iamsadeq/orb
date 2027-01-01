//! The app's own idea of "today": local time, with the day starting at 04:00
//! by default. Times are stored in UTC.

use chrono::{DateTime, Duration, Local, NaiveDate, NaiveDateTime, SecondsFormat, Timelike, Utc};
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

/// Whether the clock has passed `minutes` after midnight within the app's day:
/// one in the night still comes after five in the afternoon.
pub fn is_past(conn: &Connection, minutes: i64) -> rusqlite::Result<bool> {
    let day_start = number(conn, settings::DAY_START)?.unwrap_or(DEFAULT_DAY_START_MINUTES);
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
