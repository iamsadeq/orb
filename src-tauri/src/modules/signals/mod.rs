pub mod prompt;
pub mod store;

use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};

pub use prompt::{open, prompt_if_due};
pub use store::MIGRATIONS;
use store::{DayState, Entry, MAX_PER_DAY, Reviewed, Signal};

use crate::core::{clock, db::Db, events};

const NEW_DAY: &str = "A new day has started. Check your signals and save again.";

#[tauri::command]
pub fn signals_today(db: State<'_, Db>) -> Result<DayState, String> {
    db.with(|conn| store::load(conn, &clock::today(conn)?))
}

#[derive(Serialize)]
pub struct Day {
    day: String,
    signals: Vec<Signal>,
}

#[tauri::command]
pub fn signals_day(db: State<'_, Db>, day: String) -> Result<Vec<Signal>, String> {
    db.with(|conn| store::signals_of(conn, &day))
}

/// The last two weeks, today last.
#[tauri::command]
pub fn signals_two_weeks(db: State<'_, Db>) -> Result<Vec<Day>, String> {
    db.with(|conn| {
        clock::last_days(conn, 14)?
            .into_iter()
            .map(|day| {
                let signals = store::signals_of(conn, &day)?;
                Ok(Day { day, signals })
            })
            .collect()
    })
}

#[tauri::command]
pub fn signals_set_done(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    done: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_done(conn, &clock::today(conn)?, id, done))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn signals_review(
    app: AppHandle,
    db: State<'_, Db>,
    reviewed: Vec<Reviewed>,
) -> Result<(), String> {
    db.with(|conn| {
        let day = clock::today(conn)?;
        store::review(conn, &day, &reviewed)
    })?;
    events::data_changed(&app);
    Ok(())
}

/// `day` is the day the form was filled in for.
#[tauri::command]
pub fn signals_save(
    app: AppHandle,
    db: State<'_, Db>,
    window: WebviewWindow,
    day: String,
    entries: Vec<Entry>,
) -> Result<(), String> {
    let entries: Vec<Entry> = entries
        .into_iter()
        .filter(|entry| !entry.text.trim().is_empty())
        .collect();
    if entries.is_empty() {
        return Err("Write at least one signal.".to_owned());
    }
    if entries.len() > MAX_PER_DAY {
        return Err(format!("A day has at most {MAX_PER_DAY} signals."));
    }
    let saved = db.with(|conn| {
        let today = clock::today(conn)?;
        if today == day {
            store::enter(conn, &today, &entries)?;
        }
        Ok(today == day)
    })?;
    events::data_changed(&app);
    if !saved {
        return Err(NEW_DAY.to_owned());
    }
    prompt::answered(&window);
    Ok(())
}

#[tauri::command]
pub fn signals_later(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

// Async commands run off the main thread, where windows may be built.
#[tauri::command]
pub async fn signals_open(app: AppHandle) {
    open(&app);
}
