//! The settings screen, backups included.

use std::env;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::{
    MODULES,
    core::{
        autostart, clock,
        db::{Backup, Db},
        events, native, notify, settings, theme, tray,
    },
    modules::{
        day_end::guard,
        usage::{self, Usage},
        widget::{self, Mode},
    },
};

/// A day that started in the afternoon would make "today" meaningless.
const LATEST_DAY_START: i64 = 12 * 60;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preferences {
    widget: Mode,
    /// Minutes after midnight, like `remind_from`.
    day_start: i64,
    remind: bool,
    remind_from: i64,
    autostart: bool,
    /// The test version never starts with Windows.
    can_autostart: bool,
    /// Windows may be set to keep the messages of Orb to itself.
    messages_blocked: bool,
    version: String,
    data_dir: String,
    backups: Vec<Backup>,
}

#[tauri::command]
pub fn preferences(app: AppHandle, db: State<'_, Db>) -> Result<Preferences, String> {
    let (day_start, remind, remind_from) = db.with(|conn| {
        Ok((
            clock::day_start(conn)?,
            guard::is_enabled(conn)?,
            guard::from(conn)?,
        ))
    })?;
    Ok(Preferences {
        widget: widget::mode(&app),
        day_start,
        remind,
        remind_from,
        autostart: env::current_exe().is_ok_and(|exe| autostart::is_enabled(&exe)),
        can_autostart: !cfg!(debug_assertions),
        messages_blocked: notify::is_blocked(&app),
        version: app.package_info().version.to_string(),
        data_dir: db.dir().display().to_string(),
        backups: db.backups()?,
    })
}

#[tauri::command(async)]
pub fn preferences_set_widget(app: AppHandle, mode: Mode) {
    widget::set_mode(&app, mode);
    events::data_changed(&app);
}

#[tauri::command]
pub fn preferences_set_day_start(
    app: AppHandle,
    db: State<'_, Db>,
    minutes: i64,
) -> Result<(), String> {
    if !(0..=LATEST_DAY_START).contains(&minutes) {
        return Err("day_start_range".to_owned());
    }
    db.with(|conn| settings::set(conn, settings::DAY_START, &minutes.to_string()))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn preferences_set_reminder(
    app: AppHandle,
    db: State<'_, Db>,
    enabled: bool,
    from: i64,
) -> Result<(), String> {
    if !(0..24 * 60).contains(&from) {
        return Err("not_a_time".to_owned());
    }
    db.with(|conn| guard::set(conn, enabled, from))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn preferences_set_autostart(
    app: AppHandle,
    db: State<'_, Db>,
    enabled: bool,
) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Err("test_autostart".to_owned());
    }
    if enabled {
        let exe = env::current_exe().map_err(|e| e.to_string())?;
        autostart::enable(&exe).map_err(|e| e.message())?;
    } else {
        autostart::disable().map_err(|e| e.message())?;
    }
    let value = if enabled { "on" } else { "off" };
    db.with(|conn| settings::set(conn, settings::AUTOSTART, value))?;
    events::data_changed(&app);
    Ok(())
}

/// Everything goes back to the day of the backup. The current state is backed
/// up first, so this can be undone the same way.
#[tauri::command(async)]
pub fn preferences_restore(
    app: AppHandle,
    db: State<'_, Db>,
    usage: State<'_, Usage>,
    name: String,
) -> Result<(), String> {
    usage::save(&app);
    usage.during_restore(|| db.restore(&name, MODULES))?;
    widget::reload(&app)?;
    theme::apply(&app);
    tray::translate(&app);
    events::data_changed(&app);
    Ok(())
}

#[tauri::command(async)]
pub fn preferences_open_folder(app: AppHandle) {
    native::open_folder(app.state::<Db>().dir());
}
