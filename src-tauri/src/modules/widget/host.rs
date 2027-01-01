//! The Windows side of the widget. Tauri's own setters for "always on top" and
//! friends rewrite the window styles, so after creation everything here talks
//! to Windows directly, and only on the thread that owns the window.

use std::{
    sync::atomic::{AtomicBool, Ordering::SeqCst},
    thread,
};

use tauri::{AppHandle, Manager, WindowEvent, window::Color};
use windows::{
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, WPARAM},
        Graphics::{
            Dwm::{DWMWA_CLOAKED, DwmGetWindowAttribute},
            Gdi::{
                HMONITOR, IntersectRect, MONITOR_DEFAULTTONEAREST, MONITOR_DEFAULTTOPRIMARY,
                MonitorFromPoint, MonitorFromWindow,
            },
        },
        UI::{
            HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI},
            Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
            WindowsAndMessaging::{
                FindWindowExW, GW_HWNDNEXT, GW_OWNER, GWL_EXSTYLE, GWLP_HWNDPARENT, GetTopWindow,
                GetWindow, GetWindowLongPtrW, GetWindowThreadProcessId, HWND_BOTTOM, HWND_TOPMOST,
                IsIconic, IsWindowVisible, MINMAXINFO, SPI_SETWORKAREA, SW_HIDE, SW_SHOWNA,
                SWP_NOACTIVATE, SWP_NOZORDER, SWP_SHOWWINDOW, SetWindowLongPtrW, SetWindowPos,
                ShowWindow, WINDOWPOS, WM_DISPLAYCHANGE, WM_ENDSESSION, WM_EXITSIZEMOVE,
                WM_GETMINMAXINFO, WM_NCDESTROY, WM_QUERYENDSESSION, WM_SETTINGCHANGE,
                WM_WINDOWPOSCHANGING, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
            },
        },
    },
    core::w,
};

use super::{
    Layout, Mode, Widget,
    place::{self, Area},
    save_position,
};
use crate::{
    core::{log, native, window},
    modules::{day_end::guard, usage},
};

const LABEL: &str = "widget";
const SUBCLASS_ID: usize = 1;
/// Distance from the corner until the user moves the widget, in logical pixels.
const DEFAULT_MARGIN: f64 = 24.0;

static CREATING: AtomicBool = AtomicBool::new(false);
/// Read while Windows is moving the window, when no lock may be taken.
static KEEP_AT_BOTTOM: AtomicBool = AtomicBool::new(false);
/// Screens or the taskbar changed.
static SCREENS_CHANGED: AtomicBool = AtomicBool::new(false);
static HIDDEN_FOR_FULLSCREEN: AtomicBool = AtomicBool::new(false);

pub fn create(app: &AppHandle) {
    if CREATING.swap(true, SeqCst) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        if let Err(error) = build(&app) {
            log::error("widget", error);
        }
        CREATING.store(false, SeqCst);
    });
}

fn build(app: &AppHandle) -> tauri::Result<()> {
    HIDDEN_FOR_FULLSCREEN.store(false, SeqCst);
    // Stays hidden until the page reports its size.
    let window = window::builder(app, LABEL)
        .inner_size(320.0, 400.0)
        .visible(false)
        .focused(false)
        .decorations(false)
        .transparent(true)
        .background_color(Color(0, 0, 0, 0))
        .shadow(false)
        .resizable(false)
        // Without these buttons Windows cannot minimize it with the others.
        .minimizable(false)
        .maximizable(false)
        .skip_taskbar(true)
        .build()?;
    window.on_window_event(|event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
        }
    });
    let handle = app.clone();
    app.run_on_main_thread(move || {
        if let Some(hwnd) = hwnd(&handle) {
            prepare(hwnd, handle);
        }
    })
}

fn hwnd(app: &AppHandle) -> Option<HWND> {
    app.get_webview_window(LABEL)?.hwnd().ok()
}

fn prepare(hwnd: HWND, app: AppHandle) {
    unsafe {
        // Tool windows are left out of the taskbar and Alt+Tab.
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let style = (style | WS_EX_TOOLWINDOW.0) & !WS_EX_APPWINDOW.0;
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style as isize);
        // Freed in WM_NCDESTROY.
        let data = Box::into_raw(Box::new(app));
        let _ = SetWindowSubclass(hwnd, Some(window_proc), SUBCLASS_ID, data as usize);
    }
}

unsafe extern "system" fn window_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    data: usize,
) -> LRESULT {
    unsafe {
        match message {
            WM_WINDOWPOSCHANGING if KEEP_AT_BOTTOM.load(SeqCst) => {
                let position = &mut *(lparam.0 as *mut WINDOWPOS);
                if !position.flags.contains(SWP_NOZORDER) {
                    position.hwndInsertAfter = HWND_BOTTOM;
                }
            }
            WM_EXITSIZEMOVE => dropped(hwnd, &*(data as *const AppHandle)),
            WM_DISPLAYCHANGE => SCREENS_CHANGED.store(true, SeqCst),
            WM_SETTINGCHANGE if wparam.0 == SPI_SETWORKAREA.0 as usize => {
                SCREENS_CHANGED.store(true, SeqCst);
            }
            WM_QUERYENDSESSION => {
                if guard::query(hwnd, &*(data as *const AppHandle), lparam) {
                    return LRESULT(0);
                }
            }
            WM_ENDSESSION => {
                let app = &*(data as *const AppHandle);
                guard::ended(hwnd, app, wparam);
                if wparam.0 != 0 {
                    usage::save(app);
                }
            }
            WM_GETMINMAXINFO => {
                // Windows would not let the strip be this narrow otherwise.
                let result = DefSubclassProc(hwnd, message, wparam, lparam);
                (*(lparam.0 as *mut MINMAXINFO)).ptMinTrackSize = POINT { x: 1, y: 1 };
                return result;
            }
            WM_NCDESTROY => {
                let _ = RemoveWindowSubclass(hwnd, Some(window_proc), SUBCLASS_ID);
                drop(Box::from_raw(data as *mut AppHandle));
            }
            _ => {}
        }
        DefSubclassProc(hwnd, message, wparam, lparam)
    }
}

/// The user let go of the widget after dragging it.
fn dropped(hwnd: HWND, app: &AppHandle) {
    let Some(rect) = native::window_rect(hwnd) else {
        return;
    };
    let position = if app.state::<Widget>().layout().mode == Mode::Strip {
        let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
        let Some(work) = work_area(monitor) else {
            return;
        };
        (work.right - 1, rect.top)
    } else {
        (rect.left, rect.top)
    };
    save_position(app, position);
    apply(app);
}

/// Brings the window in line with the current layout.
pub fn apply(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(hwnd) = hwnd(&handle) {
            apply_now(hwnd, handle.state::<Widget>().layout());
        }
    });
}

fn apply_now(hwnd: HWND, layout: Layout) {
    let Some(size) = layout.size else { return };
    let on_desktop = layout.mode == Mode::Desktop;
    KEEP_AT_BOTTOM.store(on_desktop, SeqCst);
    if on_desktop {
        HIDDEN_FOR_FULLSCREEN.store(false, SeqCst);
    }

    // A window owned by the desktop stays in front of it after Win+D.
    let owner = if on_desktop {
        desktop_window()
    } else {
        HWND::default()
    };
    if owner_of(hwnd) != owner {
        unsafe { SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, owner.0 as isize) };
    }

    let mut flags = SWP_NOACTIVATE;
    if !HIDDEN_FOR_FULLSCREEN.load(SeqCst) {
        flags |= SWP_SHOWWINDOW;
    }
    let after = if on_desktop {
        HWND_BOTTOM
    } else {
        HWND_TOPMOST
    };
    // Twice: moving to a screen with another scale makes Windows resize the
    // window in between.
    for _ in 0..2 {
        if let Some(target) = target(layout, size) {
            let (x, y, width, height) = target;
            let _ = unsafe { SetWindowPos(hwnd, Some(after), x, y, width, height, flags) };
        }
    }
}

fn target(layout: Layout, size: (f64, f64)) -> Option<(i32, i32, i32, i32)> {
    let monitor = match layout.position {
        Some((x, y)) => unsafe { MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONEAREST) },
        None => unsafe { MonitorFromPoint(POINT::default(), MONITOR_DEFAULTTOPRIMARY) },
    };
    let work = work_area(monitor)?;
    let scale = scale_of(monitor);
    let width = (size.0 * scale).ceil() as i32;
    let height = (size.1 * scale).ceil() as i32;
    let margin = (DEFAULT_MARGIN * scale) as i32;
    let wanted = layout
        .position
        .unwrap_or((work.right - width - margin, work.top + margin));
    let (x, y) = if layout.mode == Mode::Strip {
        place::strip(wanted.1, (width, height), work)
    } else {
        place::card(wanted, (width, height), work)
    };
    Some((x, y, width, height))
}

fn work_area(monitor: HMONITOR) -> Option<Area> {
    let RECT {
        left,
        top,
        right,
        bottom,
    } = native::monitor_info(monitor)?.rcWork;
    Some(Area {
        left,
        top,
        right,
        bottom,
    })
}

fn scale_of(monitor: HMONITOR) -> f64 {
    let (mut x, mut y) = (96, 96);
    let _ = unsafe { GetDpiForMonitor(monitor, MDT_EFFECTIVE_DPI, &mut x, &mut y) };
    f64::from(x) / 96.0
}

fn owner_of(hwnd: HWND) -> HWND {
    unsafe { GetWindow(hwnd, GW_OWNER) }.unwrap_or_default()
}

/// The window that holds the desktop icons: Progman, or sometimes a WorkerW.
fn desktop_window() -> HWND {
    unsafe {
        let holds_icons =
            |parent: HWND| FindWindowExW(Some(parent), None, w!("SHELLDLL_DefView"), None).is_ok();
        for class in [w!("Progman"), w!("WorkerW")] {
            let mut previous = None;
            while let Ok(found) = FindWindowExW(None, previous, class, None) {
                if holds_icons(found) {
                    return found;
                }
                previous = Some(found);
            }
        }
        HWND::default()
    }
}

/// Runs once a second.
pub fn tick(app: &AppHandle) {
    // When Explorer restarts, Windows destroys the widget with its owner.
    if app.get_webview_window(LABEL).is_none() {
        if !desktop_window().is_invalid() {
            create(app);
        }
        return;
    }
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(hwnd) = hwnd(&handle) else { return };
        let layout = handle.state::<Widget>().layout();
        let detached = layout.mode == Mode::Desktop && owner_of(hwnd) != desktop_window();
        if SCREENS_CHANGED.swap(false, SeqCst) || detached {
            apply_now(hwnd, layout);
        }
        if layout.mode != Mode::Desktop && layout.size.is_some() {
            let hide = window_below(hwnd).is_some_and(native::is_fullscreen);
            if HIDDEN_FOR_FULLSCREEN.swap(hide, SeqCst) != hide {
                let _ = unsafe { ShowWindow(hwnd, if hide { SW_HIDE } else { SW_SHOWNA }) };
            }
        }
    });
}

/// The window of another program that is visible right behind the widget.
fn window_below(widget: HWND) -> Option<HWND> {
    let area = native::window_rect(widget)?;
    let mut next = unsafe { GetTopWindow(None) }.ok();
    while let Some(hwnd) = next {
        if is_real_window(hwnd) && overlaps(hwnd, area) {
            return Some(hwnd);
        }
        next = unsafe { GetWindow(hwnd, GW_HWNDNEXT) }.ok();
    }
    None
}

fn is_real_window(hwnd: HWND) -> bool {
    unsafe {
        let mut process = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut process));
        let mut cloaked = 0u32;
        let _ = DwmGetWindowAttribute(
            hwnd,
            DWMWA_CLOAKED,
            (&raw mut cloaked).cast(),
            size_of::<u32>() as u32,
        );
        // Click-through windows are overlays such as frame rate counters.
        let click_through = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32 & WS_EX_TRANSPARENT.0 != 0;
        process != std::process::id()
            && IsWindowVisible(hwnd).as_bool()
            && !IsIconic(hwnd).as_bool()
            && cloaked == 0
            && !click_through
            && !native::is_shell_surface(hwnd)
    }
}

fn overlaps(hwnd: HWND, area: RECT) -> bool {
    let mut shared = RECT::default();
    native::window_rect(hwnd)
        .is_some_and(|rect| unsafe { IntersectRect(&mut shared, &rect, &area) }.as_bool())
}
