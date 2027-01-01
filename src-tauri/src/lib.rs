mod core;
mod modules;

use std::{env, error::Error};

use tauri::{AppHandle, Manager, RunEvent, WindowEvent};

use crate::{
    core::{
        autostart, db::Db, dialog, language, log, migrations::ModuleMigrations, recovery, settings,
        theme, ticker, tray,
    },
    modules::{
        calendar, calendar::Reminders, dashboard, day_end, focus, focus::Focus, habits, insights,
        preferences, profile, signals, tasks, usage, usage::Usage, widget, widget::Widget,
    },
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
    usage::MIGRATIONS,
    calendar::MIGRATIONS,
];

/// Errors of the pages, so that they end up in the same file.
#[tauri::command]
fn log_page_error(message: String) {
    log::error("page", message);
}

fn setup(app: &AppHandle) -> Result<(), Box<dyn Error>> {
    let dir = app.path().app_data_dir()?;
    let db = Db::open(&dir, MODULES)?;
    log::start(&dir);

    // Windows must only start the real app.
    let autostart = db.with(|conn| settings::get(conn, settings::AUTOSTART))?;
    if !cfg!(debug_assertions) && autostart.as_deref() == Some("on") {
        // Not being able to register is no reason to refuse to start; the
        // settings show the real state.
        let _ = autostart::enable(&env::current_exe()?);
    }

    app.manage(Widget::load(&db)?);
    app.manage(db);
    app.manage(Usage::default());
    app.manage(Focus::default());
    app.manage(Reminders::default());
    widget::create(app);
    tray::create(app)?;
    ticker::start(app.clone());
    usage::start(app.clone());
    Ok(())
}

/// The widget is missing here because it comes back by itself.
fn reopen(app: &AppHandle, label: &str) {
    match label {
        dashboard::LABEL => dashboard::open(app),
        day_end::LABEL => day_end::open(app),
        signals::prompt::LABEL => signals::prompt::reopen(app),
        focus::LABEL => focus::reopen(app),
        _ => {}
    }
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
            dashboard::open(app);
        }))
        .plugin(recovery::plugin(reopen))
        .invoke_handler(tauri::generate_handler![
            log_page_error,
            dashboard::dashboard_open,
            dashboard::dashboard_wanted_day,
            signals::signals_today,
            signals::signals_day,
            signals::signals_two_weeks,
            signals::signals_set_done,
            signals::signals_review,
            signals::signals_save,
            signals::signals_set_limit,
            signals::signals_later,
            signals::signals_open,
            habits::habits_today,
            habits::habits_add,
            habits::habits_all,
            habits::habits_set_done,
            habits::habits_rename,
            habits::habits_set_icon,
            habits::habits_set_archived,
            day_end::day_end_open,
            day_end::day_end_save,
            tasks::tasks_today,
            tasks::tasks_add,
            tasks::tasks_set_done,
            tasks::tasks_board,
            tasks::tasks_edit,
            tasks::tasks_set_minutes,
            tasks::tasks_to_signal,
            tasks::tasks_from_signal,
            tasks::tasks_move,
            tasks::tasks_set_deleted,
            usage::usage_today,
            usage::usage_day,
            usage::usage_timeline,
            usage::usage_week,
            usage::usage_week_ago,
            usage::usage_first_day,
            usage::usage_set_group,
            usage::usage_icon,
            calendar::calendar_plans,
            calendar::calendar_save,
            calendar::calendar_set_deleted,
            calendar::calendar_expect,
            calendar::calendar_options,
            calendar::calendar_set_options,
            focus::focus_session,
            focus::focus_set,
            insights::insights_save_image,
            insights::insights_show_image,
            preferences::preferences,
            preferences::preferences_set_widget,
            preferences::preferences_set_day_start,
            preferences::preferences_set_reminder,
            preferences::preferences_set_autostart,
            preferences::preferences_restore,
            preferences::preferences_open_folder,
            profile::profile,
            profile::profile_set_name,
            profile::profile_set_language,
            profile::profile_set_theme,
            profile::profile_set_sounds,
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
        Ok(app) => app.run(|app, event| match event {
            // Without a code it only means that the last window is gone. The
            // app lives in the tray and ends with "Quit".
            RunEvent::ExitRequested {
                code: None, api, ..
            } => api.prevent_exit(),
            // The widgets are see-through and have no background.
            RunEvent::WindowEvent {
                label,
                event: WindowEvent::ThemeChanged(theme),
                ..
            } if matches!(
                label.as_str(),
                dashboard::LABEL | day_end::LABEL | signals::prompt::LABEL
            ) =>
            {
                if let Some(window) = app.get_webview_window(&label) {
                    let _ = window.set_background_color(Some(theme::background(theme)));
                }
            }
            RunEvent::Exit => {
                usage::save(app);
            }
            _ => {}
        }),
        Err(error) => fail(&error),
    }
}

fn fail(error: &dyn std::fmt::Display) -> ! {
    let cannot_start = language::of_windows().texts().cannot_start;
    dialog::fatal(&format!("{cannot_start}\n\n{error}"));
    std::process::exit(1);
}
