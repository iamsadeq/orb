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
    core::HSTRING,
};

use crate::core::{clock, db::Db, language, settings};
use crate::modules::signals::store as signals;

const ENABLED: &str = "day_end.guard";
/// Minutes after midnight from which on the reminder is useful.
const FROM: &str = "day_end.guard_from";
const DEFAULT_FROM: i64 = 17 * 60;

static BLOCKED: AtomicBool = AtomicBool::new(false);

pub fn is_enabled(conn: &Connection) -> rusqlite::Result<bool> {
    Ok(settings::get(conn, ENABLED)?.as_deref() != Some("off"))
}

pub fn from(conn: &Connection) -> rusqlite::Result<i64> {
    Ok(clock::number(conn, FROM)?.unwrap_or(DEFAULT_FROM))
}

pub fn set(conn: &Connection, enabled: bool, from: i64) -> rusqlite::Result<()> {
    settings::set(conn, ENABLED, if enabled { "on" } else { "off" })?;
    settings::set(conn, FROM, &from.to_string())
}

/// WM_QUERYENDSESSION, on the thread that owns `hwnd`. True asks Windows to
/// wait.
pub fn query(hwnd: HWND, app: &AppHandle, lparam: LPARAM) -> bool {
    // Anything else is a sign-out, an update or an emergency.
    let is_shutdown = lparam.0 == 0;
    let block = is_shutdown && app.state::<Db>().with(|conn| is_due(conn)) == Ok(true);
    if block {
        let reason = HSTRING::from(language::texts(app).day_is_open);
        let _ = unsafe { ShutdownBlockReasonCreate(hwnd, &reason) };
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
    Ok(is_enabled(conn)?
        && signals::is_open(conn, &clock::today(conn)?)?
        && clock::is_past(conn, from(conn)?)?)
}
