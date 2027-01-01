//! The morning window. It opens by itself when the day's signals are missing,
//! and by hand from the widget or the tray.

use std::{
    sync::atomic::{AtomicBool, Ordering::SeqCst},
    thread,
};

use chrono::Utc;
use tauri::{AppHandle, Manager, WebviewWindow, WindowEvent};

use super::store;
use crate::{
    core::{clock, db::Db, log, native, window},
    modules::day_end,
};

pub const LABEL: &str = "morning";

static OPENING: AtomicBool = AtomicBool::new(false);
/// Opened by itself, so closing it without an answer counts as "Later".
static PROMPTED: AtomicBool = AtomicBool::new(false);

pub fn open(app: &AppHandle) {
    if !window::focus(app, LABEL) {
        create(app, false);
    }
}

/// After its page broke down. It stays the kind of window it was.
pub fn reopen(app: &AppHandle) {
    create(app, PROMPTED.load(SeqCst));
}

/// Waits while the screen is locked too: the lock screen counts as full screen.
pub fn prompt_if_due(app: &AppHandle) {
    if app.get_webview_window(LABEL).is_some()
        || day_end::is_open(app)
        || native::foreground_is_fullscreen()
    {
        return;
    }
    let due = app
        .state::<Db>()
        .with(|conn| store::should_prompt(conn, &clock::today(conn)?, Utc::now()));
    if due == Ok(true) {
        create(app, true);
    }
}

pub fn answered(window: &WebviewWindow) {
    PROMPTED.store(false, SeqCst);
    let _ = window.destroy();
}

fn create(app: &AppHandle, prompted: bool) {
    if OPENING.swap(true, SeqCst) {
        return;
    }
    PROMPTED.store(prompted, SeqCst);
    let app = app.clone();
    thread::spawn(move || {
        if let Err(error) = build(&app, prompted) {
            log::error("morning window", error);
        }
        OPENING.store(false, SeqCst);
    });
}

fn build(app: &AppHandle, prompted: bool) -> tauri::Result<()> {
    let window = window::builder(app, LABEL)
        .inner_size(1040.0, 640.0)
        .min_inner_size(760.0, 560.0)
        .center()
        // In front, but without taking the keyboard from what is being typed.
        .always_on_top(true)
        .focused(!prompted)
        .build()?;
    let handle = window.clone();
    window.on_window_event(move |event| match event {
        // Once noticed it behaves like any other window.
        WindowEvent::Focused(true) => {
            let _ = handle.set_always_on_top(false);
        }
        WindowEvent::CloseRequested { .. } if PROMPTED.swap(false, SeqCst) => {
            let db = handle.state::<Db>();
            let _ = db.with(|conn| store::dismiss_prompt(conn, &clock::today(conn)?, Utc::now()));
        }
        _ => {}
    });
    Ok(())
}
