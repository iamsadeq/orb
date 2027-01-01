//! The week as a picture. The page draws it, this only writes the file. It goes
//! nowhere by itself.

use std::{fs, path::PathBuf};

use tauri::{
    AppHandle, Manager, State,
    ipc::{InvokeBody, Request},
};

use crate::core::{clock, db::Db, native};

const PNG: &[u8] = b"\x89PNG\r\n\x1a\n";

fn image_file(app: &AppHandle, db: &Db) -> Result<PathBuf, String> {
    let today = db.with(|conn| clock::today(conn))?;
    let pictures = app.path().picture_dir().map_err(|e| e.to_string())?;
    Ok(pictures.join(format!("Orb week {today}.png")))
}

/// Returns the name of the file in the Pictures folder. The picture of a day
/// replaces the one made earlier that day.
#[tauri::command(async)]
pub fn insights_save_image(
    app: AppHandle,
    db: State<'_, Db>,
    request: Request<'_>,
) -> Result<String, String> {
    let InvokeBody::Raw(image) = request.body() else {
        return Err("The picture did not arrive.".to_owned());
    };
    if !image.starts_with(PNG) {
        return Err("This is not a picture.".to_owned());
    }
    let file = image_file(&app, &db)?;
    fs::write(&file, image).map_err(|e| format!("Could not write {}: {e}", file.display()))?;
    Ok(file
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned())
}

#[tauri::command(async)]
pub fn insights_show_image(app: AppHandle, db: State<'_, Db>) -> Result<(), String> {
    native::show_file(&image_file(&app, &db)?);
    Ok(())
}
