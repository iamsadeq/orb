mod store;

use tauri::{AppHandle, State};

pub use store::MIGRATIONS;
use store::Task;

use crate::core::{clock, db::Db, events};

#[tauri::command]
pub fn tasks_today(db: State<'_, Db>) -> Result<Vec<Task>, String> {
    db.with(|conn| store::today(conn, &clock::today(conn)?))
}

#[tauri::command]
pub fn tasks_add(app: AppHandle, db: State<'_, Db>, text: String) -> Result<(), String> {
    db.with(|conn| store::add_today(conn, &text))?;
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
