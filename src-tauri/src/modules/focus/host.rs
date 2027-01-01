//! The window of the timer. It never takes the keyboard away from the program
//! the user works in, unless they click on it.

use std::{
    sync::atomic::{AtomicBool, Ordering::SeqCst},
    thread,
};

use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, WindowEvent, window::Color,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GWL_EXSTYLE, GetWindowLongPtrW, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOSIZE, SWP_SHOWWINDOW,
    SetWindowLongPtrW, SetWindowPos, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

use super::Focus;
use crate::{
    core::{db::Db, log, settings, window},
    modules::widget::place::{self, Area, parse_position},
};

pub const LABEL: &str = "focus";
const POSITION: &str = "focus.position";
/// In logical pixels, like the distance from the corner of the screen.
const SIZE: (f64, f64) = (292.0, 76.0);
const MARGIN: f64 = 20.0;

static CREATING: AtomicBool = AtomicBool::new(false);

pub fn open(app: &AppHandle) {
    if app.get_webview_window(LABEL).is_some() || CREATING.swap(true, SeqCst) {
        return;
    }
    if let Err(error) = build(app) {
        log::error("focus timer", error);
    }
    CREATING.store(false, SeqCst);
    // It may have ended while the window was being made.
    if app.state::<Focus>().get().is_none() {
        close(app);
    }
}

pub fn close(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(LABEL) {
        let _ = window.destroy();
    }
}

/// After WebView2 has ended.
pub fn reopen(app: &AppHandle) {
    if app.state::<Focus>().get().is_some() {
        let app = app.clone();
        thread::spawn(move || open(&app));
    }
}

fn build(app: &AppHandle) -> tauri::Result<()> {
    let window = window::builder(app, LABEL)
        .inner_size(SIZE.0, SIZE.1)
        .visible(false)
        .focused(false)
        .transparent(true)
        .background_color(Color(0, 0, 0, 0))
        .shadow(false)
        .resizable(false)
        .minimizable(false)
        .maximizable(false)
        .skip_taskbar(true)
        .build()?;
    let saved = app
        .state::<Db>()
        .with(|conn| settings::get(conn, POSITION))
        .ok()
        .flatten()
        .and_then(|text| parse_position(&text));
    let placed = place(&window, saved)?;
    let handle = app.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::CloseRequested { api, .. } => api.prevent_close(),
        WindowEvent::Moved(PhysicalPosition { x, y }) if (*x, *y) != placed => {
            let position = format!("{x},{y}");
            let _ = handle
                .state::<Db>()
                .with(|conn| settings::set(conn, POSITION, &position));
        }
        _ => {}
    });
    let shown = window.clone();
    app.run_on_main_thread(move || show(&shown, placed))
}

/// The bottom right corner, until the user drags it somewhere else.
fn place(window: &WebviewWindow, saved: Option<(i32, i32)>) -> tauri::Result<(i32, i32)> {
    let on_screen = match saved {
        Some((x, y)) => window.monitor_from_point(f64::from(x), f64::from(y))?,
        None => None,
    };
    let Some(monitor) = on_screen.or(window.primary_monitor()?) else {
        return Ok((0, 0));
    };
    let scale = monitor.scale_factor();
    let work = monitor.work_area();
    let area = Area {
        left: work.position.x,
        top: work.position.y,
        right: work.position.x + work.size.width as i32,
        bottom: work.position.y + work.size.height as i32,
    };
    let size = PhysicalSize::new((SIZE.0 * scale) as i32, (SIZE.1 * scale) as i32);
    let margin = (MARGIN * scale) as i32;
    let corner = (
        area.right - size.width - margin,
        area.bottom - size.height - margin,
    );
    Ok(place::card(
        saved.unwrap_or(corner),
        (size.width, size.height),
        area,
    ))
}

fn show(window: &WebviewWindow, (x, y): (i32, i32)) {
    let Ok(hwnd) = window.hwnd() else { return };
    unsafe {
        // Tool windows are left out of the taskbar and Alt+Tab.
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let style = (style | WS_EX_TOOLWINDOW.0) & !WS_EX_APPWINDOW.0;
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style as isize);
        let flags = SWP_NOACTIVATE | SWP_NOSIZE | SWP_SHOWWINDOW;
        let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), x, y, 0, 0, flags);
    }
}
