//! The main window: every section of the app in one place.

use std::thread;

use tauri::AppHandle;

use crate::core::{log, window};

pub const LABEL: &str = "main";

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
            .build();
        if let Err(error) = built {
            log::error("dashboard", error);
        }
    });
}

// Async commands run off the main thread, where windows may be built.
#[tauri::command]
pub async fn dashboard_open(app: AppHandle) {
    open(&app);
}
