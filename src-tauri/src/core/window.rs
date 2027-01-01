use tauri::{
    AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent, Wry,
    window::Color,
};

pub const MAIN: &str = "main";

/// The first switch is the default of Tauri's webview layer and has to be
/// repeated here. The others stop WebView2's own background requests.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
     --disable-background-networking --disable-component-update \
     --disable-domain-reliability --no-pings";

pub fn create_main(app: &AppHandle<Wry>, visible: bool) -> tauri::Result<()> {
    let window = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::default())
        .title("Orb")
        .theme(Some(Theme::Dark))
        .background_color(Color(0, 0, 0, 255))
        .inner_size(640.0, 420.0)
        .center()
        .visible(visible)
        .additional_browser_args(BROWSER_ARGS)
        .on_navigation(is_local)
        .build()?;

    // Closing hides the window; the app keeps running in the tray.
    let handle = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = handle.hide();
        }
    });
    Ok(())
}

pub fn show_main(app: &AppHandle<Wry>) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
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
