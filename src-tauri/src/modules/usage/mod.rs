//! Screen time: which program was in front for how long.

mod store;
mod tracker;
mod watch;

use std::{
    sync::{Mutex, MutexGuard, PoisonError},
    thread,
    time::{Duration, Instant},
};

use chrono::Utc;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use store::DayUsage;
pub use store::MIGRATIONS;
use tracker::Tracker;
use watch::{Program, Watcher};

use crate::core::{clock, db::Db, log};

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

/// The last seven days, today last.
#[tauri::command(async)]
pub fn usage_week(app: AppHandle, db: State<'_, Db>) -> Result<Vec<DayTotal>, String> {
    save(&app);
    db.with(|conn| {
        clock::last_days(conn, 7)?
            .into_iter()
            .map(|day| {
                let active = store::of_day(conn, &day)?.active;
                Ok(DayTotal { day, active })
            })
            .collect()
    })
}
