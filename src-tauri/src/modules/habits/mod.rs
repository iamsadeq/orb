pub mod store;

use tauri::{AppHandle, State};

use store::Habit;
pub use store::MIGRATIONS;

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
