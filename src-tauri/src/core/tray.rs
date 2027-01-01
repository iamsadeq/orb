use tauri::{
    AppHandle, Manager, Wry,
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use super::{clock, db::Db, window};
use crate::modules::{
    day_end::{self, guard},
    signals,
    widget::{self, Mode},
};

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let current = widget::mode(app);
    let modes = Mode::ALL
        .iter()
        .map(|mode| {
            CheckMenuItem::with_id(
                app,
                mode.key(),
                mode.title(),
                true,
                *mode == current,
                None::<&str>,
            )
        })
        .collect::<tauri::Result<Vec<_>>>()?;
    let mode_refs: Vec<&dyn IsMenuItem<Wry>> = modes
        .iter()
        .map(|item| item as &dyn IsMenuItem<Wry>)
        .collect();

    let open = MenuItem::with_id(app, "open", "Open Orb", true, None::<&str>)?;
    let edit = MenuItem::with_id(app, "signals", "Today's signals", true, None::<&str>)?;
    let end = MenuItem::with_id(app, "end-day", "End day", true, None::<&str>)?;
    let remind = CheckMenuItem::with_id(
        app,
        "remind",
        "Remind before shutdown",
        true,
        guard::is_enabled(app),
        None::<&str>,
    )?;
    let widget_menu = Submenu::with_items(app, "Widget", true, &mode_refs)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &edit, &end, &widget_menu, &remind])?;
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
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "open" => window::show_status(app),
            "signals" => signals::open(app),
            "end-day" => day_end::open(app),
            // The click has already switched the check mark.
            "remind" => guard::set_enabled(app, remind.is_checked().unwrap_or(true)),
            // The ticker notices the new day within a second.
            "next-day" => {
                let _ = app.state::<Db>().with(|conn| clock::dev_next_day(conn));
            }
            "quit" => app.exit(0),
            id => {
                if let Some(mode) = Mode::from_key(id) {
                    widget::set_mode(app, mode);
                    for item in &modes {
                        let _ = item.set_checked(item.id().as_ref() == id);
                    }
                }
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::show_status(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
