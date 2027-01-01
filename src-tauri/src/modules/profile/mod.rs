//! What Orb knows about its user: a name to say, a language to speak, and how it
//! should look and sound. All of it stays in the settings on this computer.

use rusqlite::Connection;
use serde::Serialize;
use tauri::{AppHandle, State};

use crate::core::{
    db::Db,
    events,
    language::{self, Language},
    settings,
    theme::{self, Theme},
    tray,
};

const NAME: &str = "profile.name";
const SOUNDS: &str = "profile.sounds";
const MAX_NAME: usize = 40;

#[derive(Serialize)]
pub struct Profile {
    /// Missing until the user was asked, and empty if they gave none.
    name: Option<String>,
    language: Language,
    theme: Theme,
    sounds: bool,
}

#[tauri::command]
pub fn profile(app: AppHandle, db: State<'_, Db>) -> Result<Profile, String> {
    let (name, language, sounds) = db.with(|conn| {
        Ok((
            settings::get(conn, NAME)?,
            language::current(conn)?,
            has_sounds(conn)?,
        ))
    })?;
    Ok(Profile {
        name,
        language,
        theme: theme::current(&app),
        sounds,
    })
}

pub fn has_sounds(conn: &Connection) -> rusqlite::Result<bool> {
    Ok(settings::get(conn, SOUNDS)?.as_deref() != Some("off"))
}

#[tauri::command]
pub fn profile_set_name(app: AppHandle, db: State<'_, Db>, name: String) -> Result<(), String> {
    let name = tidy(&name);
    db.with(|conn| settings::set(conn, NAME, &name))?;
    events::data_changed(&app);
    Ok(())
}

fn tidy(name: &str) -> String {
    let words: Vec<&str> = name.split_whitespace().collect();
    words.join(" ").chars().take(MAX_NAME).collect()
}

#[tauri::command(async)]
pub fn profile_set_language(
    app: AppHandle,
    db: State<'_, Db>,
    language: Language,
) -> Result<(), String> {
    db.with(|conn| language::set(conn, language))?;
    tray::translate(&app);
    events::data_changed(&app);
    Ok(())
}

#[tauri::command(async)]
pub fn profile_set_theme(app: AppHandle, theme: Theme) -> Result<(), String> {
    theme::set(&app, theme)?;
    events::data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn profile_set_sounds(app: AppHandle, db: State<'_, Db>, enabled: bool) -> Result<(), String> {
    db.with(|conn| settings::set(conn, SOUNDS, if enabled { "on" } else { "off" }))?;
    events::data_changed(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_is_kept_short_and_without_extra_spaces() {
        assert_eq!(tidy("  Ada   Lovelace "), "Ada Lovelace");
        assert_eq!(tidy("   "), "");
        assert_eq!(tidy(&"ş".repeat(50)).chars().count(), MAX_NAME);
    }
}
