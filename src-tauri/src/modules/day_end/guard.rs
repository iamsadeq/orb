//! Reminds of an open day when Windows is about to shut down. Windows shows
//! the reason with "Shut down anyway", so this never stops anyone for good.

use std::sync::atomic::{AtomicBool, Ordering::SeqCst};

use rusqlite::Connection;
use tauri::{AppHandle, Manager};
use windows::{
    Win32::{
        Foundation::{HWND, LPARAM, WPARAM},
        System::Shutdown::{ShutdownBlockReasonCreate, ShutdownBlockReasonDestroy},
    },
    core::w,
};

use crate::core::{clock, db::Db, settings};
use crate::modules::signals::store as signals;

const ENABLED: &str = "day_end.guard";
/// Minutes after midnight from which on the reminder is useful.
const FROM: &str = "day_end.guard_from";
const DEFAULT_FROM: i64 = 17 * 60;

static BLOCKED: AtomicBool = AtomicBool::new(false);

pub fn is_enabled(app: &AppHandle) -> bool {
    app.state::<Db>().with(|conn| enabled(conn)).unwrap_or(true)
}

pub fn set_enabled(app: &AppHandle, on: bool) {
    let _ = app
        .state::<Db>()
        .with(|conn| settings::set(conn, ENABLED, if on { "on" } else { "off" }));
}

fn enabled(conn: &Connection) -> rusqlite::Result<bool> {
    Ok(settings::get(conn, ENABLED)?.as_deref() != Some("off"))
}

/// WM_QUERYENDSESSION, on the thread that owns `hwnd`. True asks Windows to
/// wait.
pub fn query(hwnd: HWND, app: &AppHandle, lparam: LPARAM) -> bool {
    // Anything else is a sign-out, an update or an emergency.
    let is_shutdown = lparam.0 == 0;
    let block = is_shutdown && app.state::<Db>().with(|conn| is_due(conn)) == Ok(true);
    if block {
        let reason = w!("Your day is still open in Orb. Cancel to end it first.");
        let _ = unsafe { ShutdownBlockReasonCreate(hwnd, reason) };
        BLOCKED.store(true, SeqCst);
    }
    block
}

/// WM_ENDSESSION: zero means the shutdown was cancelled.
pub fn ended(hwnd: HWND, app: &AppHandle, wparam: WPARAM) {
    if BLOCKED.swap(false, SeqCst) {
        let _ = unsafe { ShutdownBlockReasonDestroy(hwnd) };
        if wparam.0 == 0 {
            super::open(app);
        }
    }
}

fn is_due(conn: &Connection) -> rusqlite::Result<bool> {
    let from = clock::number(conn, FROM)?.unwrap_or(DEFAULT_FROM);
    Ok(enabled(conn)?
        && signals::is_open(conn, &clock::today(conn)?)?
        && clock::is_past(conn, from)?)
}
