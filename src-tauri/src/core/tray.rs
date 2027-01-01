use tauri::{
    AppHandle, Manager,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use super::{clock, db::Db};
use crate::modules::{dashboard, day_end, signals};

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Orb", true, None::<&str>)?;
    let edit = MenuItem::with_id(app, "signals", "Today's signals", true, None::<&str>)?;
    let end = MenuItem::with_id(app, "end-day", "End day", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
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

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip(app.package_info().name.as_str())
        .menu(&menu)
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
