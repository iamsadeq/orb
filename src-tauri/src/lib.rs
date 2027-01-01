mod core;
mod modules;

use std::{env, error::Error};

use serde::Serialize;
use tauri::{AppHandle, Manager, RunEvent, State};

use crate::{
    core::{
        autostart, db::Db, dialog, migrations, migrations::ModuleMigrations, settings, ticker,
        tray, window,
    },
    modules::{day_end, habits, signals, tasks, widget, widget::Widget},
};

/// Development builds get their own identity: a separate data folder and a
/// separate single-instance lock. They never touch the real data.
const DEV_IDENTIFIER: &str = "local.sinyal.dev";
const DEV_NAME: &str = "Orb Test";

/// Every section of the app adds its migrations here.
const MODULES: &[ModuleMigrations] = &[
    settings::MIGRATIONS,
    signals::MIGRATIONS,
    tasks::MIGRATIONS,
    habits::MIGRATIONS,
];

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
    Ok(AppStatus {
        version: app.package_info().version.to_string(),
        is_dev: cfg!(debug_assertions),
        data_dir: data_dir.display().to_string(),
        migration_count: db.with(|conn| migrations::applied_count(conn))?,
        autostart: env::current_exe().is_ok_and(|exe| autostart::is_enabled(&exe)),
    })
}

fn setup(app: &AppHandle) -> Result<(), Box<dyn Error>> {
    let db = Db::open(&app.path().app_data_dir()?, MODULES)?;

    // Windows must only start the real app.
    let autostart = db.with(|conn| settings::get(conn, settings::AUTOSTART))?;
    if !cfg!(debug_assertions) && autostart.as_deref() == Some("on") {
        // Not being able to register is no reason to refuse to start; the
        // status window shows the real state.
        let _ = autostart::enable(&env::current_exe()?);
    }

    app.manage(Widget::load(&db)?);
    app.manage(db);
    widget::create(app);
    tray::create(app)?;
    ticker::start(app.clone());
    Ok(())
}

pub fn run() {
    let mut context = tauri::generate_context!();
    if cfg!(debug_assertions) {
        // Automated checks use a profile of their own, next to a running copy.
        context.config_mut().identifier = match env::var("ORB_PROFILE") {
            Ok(profile) => format!("{DEV_IDENTIFIER}.{profile}"),
            Err(_) => DEV_IDENTIFIER.to_owned(),
        };
        context.package_info_mut().name = DEV_NAME.to_owned();
    }

    let app = tauri::Builder::default()
        // Has to be the first plugin: a second copy exits here.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_status(app);
        }))
        .invoke_handler(tauri::generate_handler![
            app_status,
            signals::signals_today,
            signals::signals_set_done,
            signals::signals_review,
            signals::signals_save,
            signals::signals_later,
            signals::signals_open,
            habits::habits_today,
            habits::habits_add,
            day_end::day_end_open,
            day_end::day_end_save,
            tasks::tasks_today,
            tasks::tasks_add,
            tasks::tasks_set_done,
            widget::widget_config,
            widget::widget_set_collapsed,
            widget::widget_resize,
        ])
        .setup(|app| {
            if let Err(error) = setup(app.handle()) {
                fail(&error);
            }
            Ok(())
        })
        .build(context);

    match app {
        Ok(app) => app.run(|_app, event| {
            // Without a code it only means that the last window is gone. The
            // app lives in the tray and ends with "Quit".
            if let RunEvent::ExitRequested {
                code: None, api, ..
            } = event
            {
                api.prevent_exit();
            }
        }),
        Err(error) => fail(&error),
    }
}

fn fail(error: &dyn std::fmt::Display) -> ! {
    dialog::fatal(&format!("Orb could not start.\n\n{error}"));
    std::process::exit(1);
}
