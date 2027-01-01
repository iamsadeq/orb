//! Small questions about other windows and the user's input.

use std::path::Path;

use windows::{
    Win32::{
        Foundation::{HWND, RECT},
        Graphics::Gdi::{
            GetMonitorInfoW, HMONITOR, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow,
        },
        System::Registry::{HKEY_CURRENT_USER, RRF_RT_REG_DWORD, RegGetValueW},
        UI::Shell::ShellExecuteW,
        UI::{
            Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO},
            WindowsAndMessaging::{
                GWL_STYLE, GetClassNameW, GetForegroundWindow, GetWindowLongPtrW, GetWindowRect,
                IsZoomed, SW_SHOWNORMAL, WS_CAPTION,
            },
        },
    },
    core::{HSTRING, w},
};

/// What Windows is set to use for apps.
pub fn apps_theme() -> tauri::Theme {
    let mut light = 0u32;
    let mut size = size_of::<u32>() as u32;
    let found = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            w!(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"),
            w!("AppsUseLightTheme"),
            RRF_RT_REG_DWORD,
            None,
            Some((&raw mut light).cast()),
            Some(&mut size),
        )
    };
    if found.is_ok() && light == 0 {
        tauri::Theme::Dark
    } else {
        tauri::Theme::Light
    }
}

pub fn open_folder(folder: &Path) {
    let folder = HSTRING::from(folder);
    unsafe { ShellExecuteW(None, w!("explore"), &folder, None, None, SW_SHOWNORMAL) };
}

/// Opens the folder of a file with the file selected.
pub fn show_file(file: &Path) {
    let arguments = HSTRING::from(format!("/select,\"{}\"", file.display()));
    unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            w!("explorer.exe"),
            &arguments,
            None,
            SW_SHOWNORMAL,
        )
    };
}

/// Changes whenever the keyboard or the mouse is used.
pub fn last_input() -> u32 {
    let mut info = LASTINPUTINFO {
        cbSize: size_of::<LASTINPUTINFO>() as u32,
        ..Default::default()
    };
    unsafe {
        let _ = GetLastInputInfo(&mut info);
    }
    info.dwTime
}

pub fn monitor_info(monitor: HMONITOR) -> Option<MONITORINFO> {
    let mut info = MONITORINFO {
        cbSize: size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };
    unsafe { GetMonitorInfoW(monitor, &mut info) }
        .as_bool()
        .then_some(info)
}

pub fn window_rect(hwnd: HWND) -> Option<RECT> {
    let mut rect = RECT::default();
    unsafe { GetWindowRect(hwnd, &mut rect) }
        .ok()
        .map(|()| rect)
}

pub fn class_name(hwnd: HWND) -> String {
    let mut buffer = [0u16; 64];
    let length = unsafe { GetClassNameW(hwnd, &mut buffer) };
    String::from_utf16_lossy(&buffer[..length as usize])
}

/// The Start menu, search and the like: they cover the screen but are mostly
/// see-through.
pub fn is_shell_surface(hwnd: HWND) -> bool {
    class_name(hwnd) == "Windows.UI.Core.CoreWindow"
}

/// A video, game or slide show that covers its whole screen. A maximized
/// window does not count, and neither does the desktop.
pub fn is_fullscreen(hwnd: HWND) -> bool {
    if matches!(
        class_name(hwnd).as_str(),
        "Progman" | "WorkerW" | "Shell_TrayWnd"
    ) {
        return false;
    }
    let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
    let (Some(window), Some(info)) = (window_rect(hwnd), monitor_info(monitor)) else {
        return false;
    };
    let screen = info.rcMonitor;
    let covers = window.left <= screen.left
        && window.top <= screen.top
        && window.right >= screen.right
        && window.bottom >= screen.bottom;
    if !covers {
        return false;
    }
    let style = unsafe { GetWindowLongPtrW(hwnd, GWL_STYLE) } as u32;
    let has_caption = style & WS_CAPTION.0 == WS_CAPTION.0;
    !has_caption || (window == screen && !unsafe { IsZoomed(hwnd) }.as_bool())
}

pub fn foreground_is_fullscreen() -> bool {
    let hwnd = unsafe { GetForegroundWindow() };
    !hwnd.is_invalid() && is_fullscreen(hwnd)
}
