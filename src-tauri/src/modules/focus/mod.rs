//! Time for one signal. While it runs, a small timer stays in a corner of the
//! screen, in front of every window.

mod host;

use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

pub use host::{LABEL, reopen};

use crate::core::events;

/// Seconds, except `ends_at`.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    signal: i64,
    length: f64,
    /// Only right while paused.
    left: f64,
    /// Milliseconds since 1970, or nothing while paused.
    ends_at: Option<f64>,
    /// Whether it also fills the main window.
    full: bool,
}

/// Kept in memory only: a session ends with the app.
#[derive(Default)]
pub struct Focus(Mutex<Option<Session>>);

impl Focus {
    fn get(&self) -> Option<Session> {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[tauri::command]
pub fn focus_session(focus: State<'_, Focus>) -> Option<Session> {
    focus.get()
}

// Async commands run off the main thread, where windows may be built.
#[tauri::command(async)]
pub fn focus_set(app: AppHandle, focus: State<'_, Focus>, session: Option<Session>) {
    *focus.0.lock().unwrap_or_else(PoisonError::into_inner) = session;
    events::data_changed(&app);
    if session.is_some() {
        host::open(&app);
    } else {
        host::close(&app);
    }
}
