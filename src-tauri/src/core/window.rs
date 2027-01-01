use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, Wry};
use windows::Win32::Foundation::HWND;

use super::{native, theme};

/// The first three features are the defaults of Tauri's webview layer and have
/// to be repeated here. The two OneAuth ones stop WebView2 from fetching the
/// Windows account's name and picture; it only stops with both of them off.
/// The next switches stop its other background requests, and the last one lets
/// the timer ring although nobody has clicked on it.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,\
     msOneAuthWAM,msForceOneAuthWAM \
     --disable-background-networking --disable-component-update \
     --disable-domain-reliability --disable-variations-seed-fetch --no-pings \
     --autoplay-policy=no-user-gesture-required";

/// What all windows share. They have no title bar of their own: the pages draw
/// one that looks like the rest. The page decides what to show from the label.
/// Windows must be built off the main thread, or WebView2 can lock up.
pub fn builder<'a>(app: &'a AppHandle, label: &str) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    let theme = theme::current(app).of_window();
    let shown = theme.unwrap_or_else(native::apps_theme);
    WebviewWindowBuilder::new(app, label, WebviewUrl::default())
        .title(app.package_info().name.as_str())
        .theme(theme)
        .background_color(theme::background(shown))
        .decorations(false)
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
