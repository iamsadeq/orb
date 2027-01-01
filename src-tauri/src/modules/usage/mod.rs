//! Screen time: which program was in front for how long.

mod group;
mod icon;
mod store;
mod tracker;
mod watch;

use std::{
    collections::HashMap,
    sync::{Mutex, MutexGuard, PoisonError},
    thread,
    time::{Duration, Instant},
};

use chrono::Utc;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State, ipc::Response};

use group::Group;
pub use store::MIGRATIONS;
use store::{DayUsage, Timeline};
use tracker::Tracker;
use watch::{Program, Watcher};

use crate::core::{clock, db::Db, events, log};

/// A crash loses at most this much.
const SAVE_EVERY: Duration = Duration::from_secs(30);

/// Lock this before the database, never the other way round.
#[derive(Default)]
pub struct Usage(Mutex<Recorder>);

#[derive(Default)]
struct Recorder {
    tracker: Tracker,
    /// The program in front and its row in the database.
    front: Option<(String, i64)>,
}

impl Usage {
    fn lock(&self) -> MutexGuard<'_, Recorder> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Runs `work`, which replaces the whole database, and starts afresh: the
    /// rows known from before may be gone.
    pub fn during_restore<T>(&self, work: impl FnOnce() -> T) -> T {
        let mut recorder = self.lock();
        let result = work();
        *recorder = Recorder::default();
        result
    }
}

impl Recorder {
    fn observe(&mut self, db: &Db, now: i64, front: Option<Program>, activity: i64) {
        let app = front.and_then(|program| self.app_id(db, &program));
        self.tracker.observe(now, app, activity);
    }

    fn app_id(&mut self, db: &Db, program: &Program) -> Option<i64> {
        if let Some((path, id)) = &self.front
            && *path == program.path
        {
            return Some(*id);
        }
        let id = db
            .with(|conn| store::app_id(conn, &program.path, &program.name))
            .inspect_err(|e| log::error("screen time", e))
            .ok()?;
        self.front = Some((program.path.clone(), id));
        Some(id)
    }

    /// Returns whether there was anything new.
    fn save(&mut self, db: &Db) -> Result<bool, String> {
        let sessions = self.tracker.sessions();
        if sessions.iter().all(|session| !session.changed) {
            return Ok(false);
        }
        let ids = db.with(|conn| store::save(conn, sessions))?;
        self.tracker.saved(&ids);
        Ok(true)
    }
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        let mut watcher = Watcher::new();
        let mut saved = Instant::now();
        let mut was_away = true;
        loop {
            let now = Utc::now().timestamp_millis();
            let (front, activity) = watcher.look(now);
            let away = front.is_none();
            let db = app.state::<Db>();
            app.state::<Usage>()
                .lock()
                .observe(&db, now, front, activity);

            // Before a sleep there is no second chance.
            if saved.elapsed() >= SAVE_EVERY || (away && !was_away) {
                saved = Instant::now();
                if save(&app) {
                    let _ = app.emit("usage-changed", ());
                }
            }
            was_away = away;
            thread::sleep(Duration::from_secs(1));
        }
    });
}

/// Returns whether there was anything new.
pub fn save(app: &AppHandle) -> bool {
    let saved = app.state::<Usage>().lock().save(&app.state::<Db>());
    saved
        .inspect_err(|e| log::error("screen time", e))
        .unwrap_or(false)
}

#[derive(Serialize)]
pub struct DayTotal {
    day: String,
    active: i64,
    /// Whole minutes that add up to `active`.
    groups: HashMap<Group, i64>,
}

#[tauri::command(async)]
pub fn usage_today(app: AppHandle, db: State<'_, Db>) -> Result<DayUsage, String> {
    save(&app);
    db.with(|conn| store::of_day(conn, &clock::today(conn)?))
}

#[tauri::command(async)]
pub fn usage_day(app: AppHandle, db: State<'_, Db>, day: String) -> Result<DayUsage, String> {
    save(&app);
    db.with(|conn| store::of_day(conn, &day))
}

#[tauri::command(async)]
pub fn usage_timeline(app: AppHandle, db: State<'_, Db>, day: String) -> Result<Timeline, String> {
    save(&app);
    db.with(|conn| store::timeline(conn, &day))
}

/// The last seven days, today last.
#[tauri::command(async)]
pub fn usage_week(app: AppHandle, db: State<'_, Db>) -> Result<Vec<DayTotal>, String> {
    save(&app);
    db.with(|conn| {
        clock::last_days(conn, 7)?
            .into_iter()
            .map(|day| {
                let usage = store::of_day(conn, &day)?;
                let mut groups = HashMap::new();
                for app in &usage.apps {
                    *groups.entry(app.group).or_default() += app.minutes;
                }
                Ok(DayTotal {
                    day,
                    active: usage.active,
                    groups,
                })
            })
            .collect()
    })
}

/// How long the computer was used a week ago until this time of day, if it was
/// used that day at all.
#[tauri::command(async)]
pub fn usage_week_ago(db: State<'_, Db>) -> Result<Option<i64>, String> {
    db.with(|conn| {
        let days = clock::last_days(conn, 8)?;
        let (from, to) = clock::bounds(conn, &days[0])?;
        let (today, _) = clock::bounds(conn, &days[7])?;
        let now = (from + Utc::now().timestamp_millis() - today).clamp(from, to);
        if store::active_between(conn, from, to)? == 0 {
            return Ok(None);
        }
        store::active_between(conn, from, now).map(Some)
    })
}

/// The first day with anything on record.
#[tauri::command(async)]
pub fn usage_first_day(db: State<'_, Db>) -> Result<Option<String>, String> {
    db.with(|conn| {
        let first = store::first_day(conn)?;
        first.map(|time| clock::day_of(conn, time)).transpose()
    })
}

#[tauri::command(async)]
pub fn usage_set_group(
    app: AppHandle,
    db: State<'_, Db>,
    name: String,
    group: Group,
) -> Result<(), String> {
    db.with(|conn| store::set_group(conn, &name, group))?;
    events::data_changed(&app);
    Ok(())
}

/// The app's own icon: `icon::SIDE` rows of as many pixels in RGBA, or nothing
/// at all if there is none.
#[tauri::command(async)]
pub fn usage_icon(db: State<'_, Db>, id: i64) -> Result<Response, String> {
    let path = db.with(|conn| store::app_path(conn, id))?;
    Ok(Response::new(
        path.and_then(|path| icon::of(&path)).unwrap_or_default(),
    ))
}
