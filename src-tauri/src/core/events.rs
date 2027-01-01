use tauri::{AppHandle, Emitter};

/// Tells every open window to read its data again.
pub fn data_changed(app: &AppHandle) {
    let _ = app.emit("data-changed", ());
}
