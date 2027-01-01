//! Ending the day: what happened to the signals, which habits were done, and
//! then shutting down, sleeping or carrying on.

pub mod guard;

use std::thread;

use rusqlite::Connection;
use serde::Deserialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};

use super::{
    habits,
    signals::store::{self as signals, Closing},
};
use crate::core::{clock, db::Db, events, log, power, window};

pub const LABEL: &str = "evening";

#[derive(Deserialize, Clone, Copy)]
pub struct HabitMark {
    id: i64,
    done: bool,
}

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Then {
    Nothing,
    Shutdown,
    Sleep,
}

pub fn is_open(app: &AppHandle) -> bool {
    app.get_webview_window(LABEL).is_some()
}

pub fn open(app: &AppHandle) {
    if window::focus(app, LABEL) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        let built = window::builder(&app, LABEL)
            .inner_size(1040.0, 640.0)
            .min_inner_size(820.0, 560.0)
            .center()
            .build();
        if let Err(error) = built {
            log::error("evening window", error);
        }
    });
}

// Async commands run off the main thread, where windows may be built.
#[tauri::command]
pub async fn day_end_open(app: AppHandle) {
    open(&app);
}

/// `day` is the day the form was opened for. It may have ended meanwhile.
#[tauri::command]
pub fn day_end_save(
    app: AppHandle,
    db: State<'_, Db>,
    window: WebviewWindow,
    day: String,
    signals: Vec<Closing>,
    habits: Vec<HabitMark>,
    then: Then,
) -> Result<(), String> {
    db.with(|conn| save(conn, &day, &signals, &habits))
        .map_err(|e| format!("Your day was not saved, so nothing else was done: {e}"))?;
    events::data_changed(&app);

    // Only reached once everything is safely on the disk.
    if matches!(then, Then::Shutdown) {
        power::shut_down().map_err(|e| {
            format!(
                "Your day is saved, but Windows did not shut down: {}",
                e.message()
            )
        })?;
    }
    window.destroy().map_err(|e| e.to_string())?;
    if matches!(then, Then::Sleep) {
        power::sleep(&app);
    }
    Ok(())
}

fn save(
    conn: &mut Connection,
    day: &str,
    closings: &[Closing],
    marks: &[HabitMark],
) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    signals::close(&tx, day, closings, &clock::today(&tx)?)?;
    for mark in marks {
        habits::store::set_done(&tx, day, mark.id, mark.done)?;
    }
    tx.commit()
}
