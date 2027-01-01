use tauri::{
    AppHandle, Manager, Wry,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use super::{clock, db::Db, language, log};
use crate::modules::{dashboard, day_end, signals};

const ID: &str = "main";

fn menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let texts = language::texts(app);
    let open = MenuItem::with_id(app, "open", texts.open, true, None::<&str>)?;
    let edit = MenuItem::with_id(app, "signals", texts.signals, true, None::<&str>)?;
    let end = MenuItem::with_id(app, "end-day", texts.end_day, true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", texts.quit, true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &edit, &end])?;
    if cfg!(debug_assertions) {
        menu.append(&MenuItem::with_id(
            app,
            "next-day",
            "Next day (test)",
            true,
            None::<&str>,
        )?)?;
    }
    menu.append_items(&[&separator, &quit])?;
    Ok(menu)
}

/// After the language was changed.
pub fn translate(app: &AppHandle) {
    let Some(tray) = app.tray_by_id(ID) else {
        return;
    };
    if let Err(error) = menu(app).and_then(|menu| tray.set_menu(Some(menu))) {
        log::error("tray menu", error);
    }
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let mut tray = TrayIconBuilder::with_id(ID)
        .tooltip(app.package_info().name.as_str())
        .menu(&menu(app)?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => dashboard::open(app),
            "signals" => signals::open(app),
            "end-day" => day_end::open(app),
            // The ticker notices the new day within a second.
            "next-day" => {
                let _ = app.state::<Db>().with(|conn| clock::dev_next_day(conn));
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                dashboard::open(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
