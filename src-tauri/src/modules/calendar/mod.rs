//! What the user plans for a day, and how the calendar looks. The page knows
//! the three calendars and the special days; here are only the user's choices.

mod reminder;
mod store;

use tauri::{AppHandle, State};

pub use reminder::{Reminders, tick};
pub use store::MIGRATIONS;

use reminder::Coming;
use store::{NewPlan, Options, Plan};

use crate::core::{db::Db, events};

/// Every plan. The page works out on which days the repeated ones fall.
#[tauri::command]
pub fn calendar_plans(db: State<'_, Db>) -> Result<Vec<Plan>, String> {
    db.with(|conn| store::all(conn))
}

/// Without an id it is a new plan.
#[tauri::command]
pub fn calendar_save(
    app: AppHandle,
    db: State<'_, Db>,
    id: Option<i64>,
    plan: NewPlan,
) -> Result<(), String> {
    if !plan.is_valid() {
        return Err("plan_incomplete".to_owned());
    }
    db.with(|conn| store::save(conn, id, &plan))?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn calendar_set_deleted(
    app: AppHandle,
    db: State<'_, Db>,
    id: i64,
    deleted: bool,
) -> Result<(), String> {
    db.with(|conn| store::set_deleted(conn, id, deleted))?;
    events::data_changed(&app);
    Ok(())
}

/// The plans with a time of the next days, from the widget.
#[tauri::command]
pub fn calendar_expect(reminders: State<'_, Reminders>, coming: Vec<Coming>) {
    reminders.expect(coming);
}

#[tauri::command]
pub fn calendar_options(db: State<'_, Db>) -> Result<Options, String> {
    db.with(|conn| store::options(conn))
}

#[tauri::command]
pub fn calendar_set_options(
    app: AppHandle,
    db: State<'_, Db>,
    options: Options,
) -> Result<(), String> {
    db.with(|conn| store::set_options(conn, &options))?;
    events::data_changed(&app);
    Ok(())
}
