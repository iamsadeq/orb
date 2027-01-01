//! The main window: every section of the app in one place.

use std::{
    sync::{Mutex, MutexGuard, PoisonError},
    thread,
};

use tauri::{AppHandle, Emitter};

use crate::core::{log, window};

pub const LABEL: &str = "main";

/// The day to show in the calendar, until the page has asked for it.
static WANTED_DAY: Mutex<Option<String>> = Mutex::new(None);

fn wanted_day() -> MutexGuard<'static, Option<String>> {
    WANTED_DAY.lock().unwrap_or_else(PoisonError::into_inner)
}

pub fn open(app: &AppHandle) {
    if window::focus(app, LABEL) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        let built = window::builder(&app, LABEL)
            .inner_size(1280.0, 860.0)
            .min_inner_size(820.0, 560.0)
            // Windows would otherwise swallow dragging inside the page.
            .disable_drag_drop_handler()
            .center()
            .build()
            // After a click on a message of Windows it would open behind the
            // other windows.
            .and_then(|window| window.set_focus());
        if let Err(error) = built {
            log::error("dashboard", error);
        }
    });
}

pub fn open_calendar(app: &AppHandle, day: &str) {
    *wanted_day() = Some(day.to_owned());
    open(app);
    let _ = app.emit_to(LABEL, "day-wanted", ());
}

#[tauri::command]
pub fn dashboard_wanted_day() -> Option<String> {
    wanted_day().take()
}

// Async commands run off the main thread, where windows may be built.
#[tauri::command]
pub async fn dashboard_open(app: AppHandle) {
    open(&app);
}
