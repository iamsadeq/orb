//! WebView2 draws the pages in processes of its own, and those can end while
//! Orb goes on: Windows closes them during a shutdown that is then cancelled,
//! for example. Their windows would stay empty for good, so they are replaced.

use std::{thread, time::Duration};

use tauri::{
    AppHandle, Manager, Webview, Wry,
    plugin::{Builder, TauriPlugin},
};
use webview2_com::{
    Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PROCESS_FAILED_KIND, COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED, ICoreWebView2Controller,
    },
    ProcessFailedEventHandler,
};
use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_SHUTTINGDOWN};

use super::log;

const POLL: Duration = Duration::from_millis(250);
/// How often to look again before going on regardless.
const SHUTDOWN_POLLS: usize = 240;
const CLOSING_POLLS: usize = 20;

/// Watches every window. `reopen` gets the label of one that was closed.
pub fn plugin(reopen: fn(&AppHandle, &str)) -> TauriPlugin<Wry> {
    Builder::new("recovery")
        .on_webview_ready(move |webview| {
            let watched = webview.clone();
            let _ = webview.with_webview(move |platform| {
                if let Err(error) = watch(&platform.controller(), watched, reopen) {
                    log::error("recovery", error);
                }
            });
        })
        .build()
}

fn watch(
    controller: &ICoreWebView2Controller,
    webview: Webview,
    reopen: fn(&AppHandle, &str),
) -> windows::core::Result<()> {
    let handler = ProcessFailedEventHandler::create(Box::new(move |page, details| {
        let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
        if let Some(details) = details {
            unsafe { details.ProcessFailedKind(&mut kind)? };
        }
        // WebView2 replaces its other processes by itself.
        if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
            log::error("recovery", format!("{} is opened again", webview.label()));
            let webview = webview.clone();
            thread::spawn(move || replace(&webview, reopen));
        } else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
            log::error("recovery", format!("{} is loaded again", webview.label()));
            if let Some(page) = page {
                unsafe { page.Reload()? };
            }
        }
        Ok(())
    }));
    let mut token = 0;
    unsafe {
        controller
            .CoreWebView2()?
            .add_ProcessFailed(&handler, &mut token)
    }
}

fn replace(webview: &Webview, reopen: fn(&AppHandle, &str)) {
    // A page opened now would be closed just like the last one.
    let shutting_down = || unsafe { GetSystemMetrics(SM_SHUTTINGDOWN) != 0 };
    wait_while(SHUTDOWN_POLLS, shutting_down);
    let app = webview.app_handle();
    let label = webview.label();
    let broken = webview.window().hwnd().ok();
    let current = || app.get_webview_window(label).and_then(|w| w.hwnd().ok());
    // The user may have closed it meanwhile, or opened a working one.
    if broken.is_none() || current() != broken {
        return;
    }
    if let Err(error) = webview.window().destroy() {
        log::error("recovery", error);
    }
    // Its label stays taken for a moment after the window itself is gone.
    wait_while(CLOSING_POLLS, || app.get_webview_window(label).is_some());
    reopen(app, label);
}

fn wait_while(polls: usize, busy: impl Fn() -> bool) {
    for _ in 0..polls {
        if !busy() {
            return;
        }
        thread::sleep(POLL);
    }
}
