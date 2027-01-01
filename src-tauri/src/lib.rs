mod core;

use std::{env, error::Error, sync::Mutex};

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::core::{
    autostart,
    db::{self, Db},
    dialog, migrations, settings, tray, window,
};

/// Development builds get their own identity: a separate data folder and a
/// separate single-instance lock. They never touch the real data.
const DEV_IDENTIFIER: &str = "local.sinyal.dev";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppStatus {
    version: String,
    is_dev: bool,
    data_dir: String,
    migration_count: u32,
    autostart: bool,
}

#[tauri::command]
fn app_status(app: AppHandle, db: State<'_, Db>) -> Result<AppStatus, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    Ok(AppStatus {
        version: app.package_info().version.to_string(),
        is_dev: cfg!(debug_assertions),
        data_dir: data_dir.display().to_string(),
        migration_count: migrations::applied_count(&conn).map_err(|e| e.to_string())?,
        autostart: env::current_exe().is_ok_and(|exe| autostart::is_enabled(&exe)),
    })
}

fn setup(app: &AppHandle) -> Result<(), Box<dyn Error>> {
    let conn = db::open(&app.path().app_data_dir()?)?;

    // A development build only works next to its dev server, so Windows must
    // not start it.
    if !cfg!(debug_assertions)
        && settings::get(&conn, settings::AUTOSTART)?.as_deref() == Some("on")
    {
        // Not being able to register is no reason to refuse to start; the
        // status window shows the real state.
        let _ = autostart::enable(&env::current_exe()?);
    }

    app.manage(Db(Mutex::new(conn)));
    let started_by_windows = env::args().any(|arg| arg == autostart::ARG);
    window::create_main(app, !started_by_windows)?;
    tray::create(app)?;
    Ok(())
}

pub fn run() {
    let mut context = tauri::generate_context!();
    if cfg!(debug_assertions) {
        context.config_mut().identifier = DEV_IDENTIFIER.to_owned();
    }

    let result = tauri::Builder::default()
        // Has to be the first plugin: a second copy exits here.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_main(app);
        }))
        .invoke_handler(tauri::generate_handler![app_status])
        .setup(|app| {
            if let Err(error) = setup(app.handle()) {
                dialog::fatal(&format!("Uygulama başlatılamadı.\n\n{error}"));
                std::process::exit(1);
            }
            Ok(())
        })
        .run(context);

    if let Err(error) = result {
        dialog::fatal(&format!("Uygulama başlatılamadı.\n\n{error}"));
    }
}
