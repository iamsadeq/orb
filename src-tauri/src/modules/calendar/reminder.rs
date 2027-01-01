//! Windows says when the time of a plan has come. Only the pages know on which
//! days a repeated plan falls, as they know the calendars. So the widget, which
//! is always there, names the plans of the next days.

use std::sync::{Mutex, MutexGuard, PoisonError};

use chrono::{Duration, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use serde::Deserialize;
use tauri::{AppHandle, Manager};

use super::store;
use crate::{
    core::{
        clock,
        db::Db,
        language, log,
        notify::{self, Message},
    },
    modules::{dashboard, profile},
};

#[derive(Deserialize, Debug, PartialEq)]
pub struct Coming {
    day: String,
    /// Minutes after midnight.
    time: i64,
    text: String,
}

#[derive(Default)]
pub struct Reminders(Mutex<Agenda>);

#[derive(Default)]
struct Agenda {
    /// Nothing until the widget has named them.
    coming: Option<Vec<Coming>>,
    /// The minute of the last look, since 1970.
    looked: Option<i64>,
    /// Whatever came up until then is settled.
    settled: Option<NaiveDateTime>,
}

impl Reminders {
    fn lock(&self) -> MutexGuard<'_, Agenda> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn expect(&self, coming: Vec<Coming>) {
        self.lock().coming = Some(coming);
    }
}

pub fn tick(app: &AppHandle) {
    let reminders = app.state::<Reminders>();
    if let Err(error) = look(app, &mut reminders.lock()) {
        log::error("reminder", error);
    }
}

/// Once a minute. A message that Windows does not take is tried again then:
/// right after signing in it may not be ready yet.
fn look(app: &AppHandle, agenda: &mut Agenda) -> Result<(), String> {
    let Some(coming) = &agenda.coming else {
        return Ok(());
    };
    let minute = Utc::now().timestamp() / 60;
    if agenda.looked == Some(minute) {
        return Ok(());
    }
    agenda.looked = Some(minute);

    let db = app.state::<Db>();
    let (now, today, saved, wanted) = db.with(|conn| {
        Ok((
            clock::now(conn)?,
            clock::today(conn)?,
            store::settled(conn)?,
            store::reminds(conn)?,
        ))
    })?;
    // A clock that was set back must not keep everything quiet.
    let settled = agenda.settled.or(saved).unwrap_or(now).min(now);
    agenda.settled = Some(settled);
    if wanted {
        for (at, plan) in due(coming, &today, settled, now) {
            remind(app, plan)?;
            agenda.settled = Some(at);
        }
    }
    agenda.settled = Some(now);
    if !coming.is_empty() {
        db.with(|conn| store::set_settled(conn, now))?;
    }
    Ok(())
}

/// What came up since the last time, in order. If the computer was off or
/// asleep it comes late, as long as the app's day lasts.
fn due<'a>(
    coming: &'a [Coming],
    today: &str,
    settled: NaiveDateTime,
    now: NaiveDateTime,
) -> Vec<(NaiveDateTime, &'a Coming)> {
    let mut due: Vec<_> = coming
        .iter()
        .filter(|plan| plan.day.as_str() >= today)
        .filter_map(|plan| {
            let day: NaiveDate = plan.day.parse().ok()?;
            Some((
                day.and_time(NaiveTime::MIN) + Duration::minutes(plan.time),
                plan,
            ))
        })
        .filter(|(at, _)| *at > settled && *at <= now)
        .collect();
    due.sort_by_key(|(at, _)| *at);
    due
}

fn remind(app: &AppHandle, plan: &Coming) -> Result<(), String> {
    let language = language::of(app);
    let sounds = app.state::<Db>().with(|conn| profile::has_sounds(conn))?;
    let message = Message {
        title: &plan.text,
        text: &language.clock(plan.time),
        answer: language.texts().got_it,
        silent: !sounds,
    };
    let handle = app.clone();
    let day = plan.day.clone();
    notify::show(app, &message, move || {
        dashboard::open_calendar(&handle, &day);
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(text: &str) -> NaiveDateTime {
        NaiveDateTime::parse_from_str(text, "%Y-%m-%d %H:%M:%S").unwrap()
    }

    fn told(today: &str, settled: &str, now: &str) -> Vec<String> {
        let plan = |day: &str, time, text: &str| Coming {
            day: day.to_owned(),
            time,
            text: text.to_owned(),
        };
        let coming = [
            plan("2027-01-01", 23 * 60 + 50, "late call"),
            plan("2027-01-02", 30, "night train"),
            plan("2027-01-02", 14 * 60, "dentist"),
            plan("2027-01-02", 9 * 60, "exam"),
        ];
        let due = due(&coming, today, at(settled), at(now));
        due.iter().map(|(_, plan)| plan.text.clone()).collect()
    }

    #[test]
    fn a_plan_is_told_once_when_its_minute_begins() {
        let today = "2027-01-02";
        let told = |settled, now| told(today, settled, now);
        assert!(told("2027-01-02 08:58:00", "2027-01-02 08:59:59").is_empty());
        assert_eq!(told("2027-01-02 08:59:59", "2027-01-02 09:00:00"), ["exam"]);
        assert!(told("2027-01-02 09:00:00", "2027-01-02 09:01:00").is_empty());
    }

    #[test]
    fn after_a_sleep_everything_of_the_day_comes_in_order() {
        assert_eq!(
            told("2027-01-02", "2027-01-01 20:00:00", "2027-01-02 15:00:00"),
            ["night train", "exam", "dentist"]
        );
        // The app's day lasts until four in the morning.
        assert_eq!(
            told("2027-01-01", "2027-01-01 20:00:00", "2027-01-02 01:00:00"),
            ["late call", "night train"]
        );
    }
}
