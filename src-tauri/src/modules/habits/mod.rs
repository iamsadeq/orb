pub mod store;

use tauri::{AppHandle, State};

use serde::Serialize;
pub use store::MIGRATIONS;
use store::{Habit, Row};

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
pub struct Week {
    /// Seven days, today last.
    days: Vec<String>,
    habits: Vec<Row>,
    archived: Vec<Archived>,
}

#[tauri::command]
pub fn habits_week(db: State<'_, Db>) -> Result<Week, String> {
    db.with(|conn| {
        let days = clock::last_days(conn, 7)?;
        let habits = store::over(conn, &days)?;
        let archived = store::named(conn, true)?
            .into_iter()
            .map(|(id, name)| Archived { id, name })
            .collect();
        Ok(Week {
            days,
            habits,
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
