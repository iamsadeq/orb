mod store;

use tauri::{AppHandle, State};

use serde::Serialize;
pub use store::MIGRATIONS;
use store::{List, Task};

use crate::core::{clock, db::Db, events};

#[tauri::command]
pub fn tasks_today(db: State<'_, Db>) -> Result<Vec<Task>, String> {
    db.with(|conn| store::of_list(conn, List::Today, &clock::today(conn)?))
}

#[derive(Serialize)]
pub struct Board {
    today: Vec<Task>,
    week: Vec<Task>,
    later: Vec<Task>,
}

#[tauri::command]
pub fn tasks_board(db: State<'_, Db>) -> Result<Board, String> {
    db.with(|conn| {
        let day = clock::today(conn)?;
        Ok(Board {
            today: store::of_list(conn, List::Today, &day)?,
            week: store::of_list(conn, List::Week, &day)?,
            later: store::of_list(conn, List::Later, &day)?,
        })
    })
}

#[tauri::command]
pub fn tasks_edit(app: AppHandle, db: State<'_, Db>, id: i64, text: String) -> Result<(), String> {
    db.with(|conn| store::edit(conn, id, &text))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn tasks_move(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    list: List,
    before: Option<i64>,
) -> Result<(), String> {
    db.with(|conn| store::move_to(conn, id, list, before))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn tasks_set_deleted(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    deleted: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_deleted(conn, id, deleted))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn tasks_add(
    app: AppHandle,
    db: State<'_, Db>,
    text: String,
    list: Option<List>,
) -> Result<(), String> {
    db.with(|conn| store::add(conn, list.unwrap_or(List::Today), &text))?;
    events::data_changed(&app);
    Ok(())
}

/// The task becomes one of today's signals. Returns the signal, or nothing if
/// the day already has as many as the settings allow.
#[tauri::command]
pub fn tasks_to_signal(app: AppHandle, db: State<'_, Db>, id: i64) -> Result<Option<i64>, String> {
    let signal = db.with(|conn| {
        let day = clock::today(conn)?;
        store::to_signal(conn, &day, id)
    })?;
    events::data_changed(&app);
    Ok(signal)
}

/// The way back: the signal becomes `task` again, or a new task for today.
#[tauri::command]
pub fn tasks_from_signal(
    app: AppHandle,
    db: State<'_, Db>,
    signal: i64,
    task: Option<i64>,
) -> Result<(), String> {
    db.with(|conn| {
        let day = clock::today(conn)?;
        store::from_signal(conn, &day, signal, task)
    })?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn tasks_set_minutes(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    minutes: Option<i64>,
) -> Result<(), String> {
    if minutes.is_some_and(|minutes| !(1..=store::MAX_MINUTES).contains(&minutes)) {
        return Err("task_minutes".to_owned());
    }
    db.with(|conn| store::set_minutes(conn, id, minutes))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn tasks_set_done(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    done: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_done(conn, &clock::today(conn)?, id, done))?;
    events::data_changed(&app);
    Ok(())
}
