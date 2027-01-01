use std::thread;

use tauri::{AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindowBuilder, Wry, window::Color};
use windows::Win32::Foundation::HWND;

const STATUS: &str = "main";

/// The first three features are the defaults of Tauri's webview layer and have
/// to be repeated here. The two OneAuth ones stop WebView2 from fetching the
/// Windows account's name and picture; it only stops with both of them off.
/// The remaining switches stop its other background requests.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,\
     msOneAuthWAM,msForceOneAuthWAM \
     --disable-background-networking --disable-component-update \
     --disable-domain-reliability --disable-variations-seed-fetch --no-pings";

/// What all windows share. The page decides what to show from the label.
/// Windows must be built off the main thread, or WebView2 can lock up.
pub fn builder<'a>(app: &'a AppHandle, label: &str) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    WebviewWindowBuilder::new(app, label, WebviewUrl::default())
        .title(app.package_info().name.as_str())
        .theme(Some(Theme::Dark))
        .background_color(Color(0, 0, 0, 255))
        .additional_browser_args(BROWSER_ARGS)
        .on_navigation(is_local)
}

pub fn focus(app: &AppHandle, label: &str) -> bool {
    let Some(window) = app.get_webview_window(label) else {
        return false;
    };
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
    true
}

/// Runs `work` with one of the app's windows, on the thread that owns them.
pub fn on_any_window(app: &AppHandle, work: impl FnOnce(HWND) + Send + 'static) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let hwnd = handle
            .webview_windows()
            .values()
            .find_map(|window| window.hwnd().ok());
        if let Some(hwnd) = hwnd {
            work(hwnd);
        }
    });
}

pub fn show_status(app: &AppHandle) {
    if focus(app, STATUS) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        builder(&app, STATUS)
            .inner_size(640.0, 420.0)
            .center()
            .build()
    });
}

/// The window may only show the app's own pages.
fn is_local(url: &Url) -> bool {
    match url.host_str() {
        Some("tauri.localhost") => true,
        Some("127.0.0.1") => cfg!(debug_assertions) && url.port() == Some(1420),
        _ => url.scheme() == "about",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn external_pages_are_blocked() {
        assert!(is_local(
            &Url::parse("http://tauri.localhost/index.html").unwrap()
        ));
        assert!(!is_local(&Url::parse("https://example.com/").unwrap()));
        assert!(!is_local(
            &Url::parse("http://tauri.localhost.example.com/").unwrap()
        ));
    }
}
