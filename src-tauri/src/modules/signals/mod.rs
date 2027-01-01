pub mod prompt;
pub mod store;

use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};

pub use prompt::{open, prompt_if_due};
pub use store::MIGRATIONS;
use store::{DayState, Entry, MOST, Reviewed, Signal, USUAL};

use crate::core::{clock, db::Db, events};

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
        return Err("no_signal".to_owned());
    }
    let problem = db.with(|conn| {
        let today = clock::today(conn)?;
        if today != day {
            return Ok(Some("new_day"));
        }
        if entries.len() > store::room(conn, &today)? {
            return Ok(Some("signals_full"));
        }
        store::enter(conn, &today, &entries)?;
        Ok(None)
    })?;
    events::data_changed(&app);
    if let Some(problem) = problem {
        return Err(problem.to_owned());
    }
    prompt::answered(&window);
    Ok(())
}

/// How many signals a day may have from now on.
#[tauri::command]
pub fn signals_set_limit(app: AppHandle, db: State<'_, Db>, limit: usize) -> Result<(), String> {
    db.with(|conn| store::set_limit(conn, limit.clamp(USUAL, MOST)))?;
    events::data_changed(&app);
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
