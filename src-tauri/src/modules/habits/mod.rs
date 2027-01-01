pub mod store;

use tauri::{AppHandle, State};

use serde::Serialize;
pub use store::MIGRATIONS;
use store::{Habit, History};

use crate::core::{clock, db::Db, events};

#[tauri::command]
pub fn habits_today(db: State<'_, Db>) -> Result<Vec<Habit>, String> {
    db.with(|conn| store::of_day(conn, &clock::today(conn)?))
}

#[tauri::command]
pub fn habits_add(app: AppHandle, db: State<'_, Db>, name: String) -> Result<(), String> {
    db.with(|conn| store::add(conn, &name))?;
    events::data_changed(&app);
    Ok(())
}

#[derive(Serialize)]
pub struct Archived {
    id: i64,
    name: String,
}

#[derive(Serialize)]
pub struct Habits {
    today: String,
    habits: Vec<History>,
    archived: Vec<Archived>,
}

#[tauri::command]
pub fn habits_all(db: State<'_, Db>) -> Result<Habits, String> {
    db.with(|conn| {
        let archived = store::archived(conn)?
            .into_iter()
            .map(|(id, name)| Archived { id, name })
            .collect();
        Ok(Habits {
            today: clock::today(conn)?,
            habits: store::history(conn)?,
            archived,
        })
    })
}

#[tauri::command]
pub fn habits_set_done(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    day: String,
    done: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_done(conn, &day, id, done))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn habits_rename(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    name: String,
) -> Result<(), String> {
    db.with(|conn| store::rename(conn, id, &name))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn habits_set_icon(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    icon: String,
) -> Result<(), String> {
    db.with(|conn| store::set_icon(conn, id, &icon))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn habits_set_archived(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    archived: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_archived(conn, id, archived))?;
    events::data_changed(&app);
    Ok(())
}
