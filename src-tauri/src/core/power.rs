use std::{thread, time::Duration};

use tauri::AppHandle;
use windows::{
    Win32::{
        Foundation::{CloseHandle, ERROR_NOT_ALL_ASSIGNED, GetLastError, HANDLE, LPARAM, WPARAM},
        Security::{
            AdjustTokenPrivileges, LUID_AND_ATTRIBUTES, LookupPrivilegeValueW,
            SE_PRIVILEGE_ENABLED, SE_SHUTDOWN_NAME, TOKEN_ADJUST_PRIVILEGES, TOKEN_PRIVILEGES,
            TOKEN_QUERY,
        },
        System::{
            Shutdown::{
                EWX_HYBRID_SHUTDOWN, EWX_POWEROFF, EWX_SHUTDOWN, ExitWindowsEx,
                SHTDN_REASON_FLAG_PLANNED,
            },
            Threading::{GetCurrentProcess, OpenProcessToken},
        },
        UI::WindowsAndMessaging::{SC_MONITORPOWER, SendMessageW, WM_SYSCOMMAND},
    },
    core::{Error, Result},
};

use super::window;

const TURN_OFF: isize = 2;

/// The same as "Shut down" in the Start menu. No program is forced to close:
/// one with unsaved work makes Windows ask first.
pub fn shut_down() -> Result<()> {
    allow_shutdown()?;
    unsafe {
        ExitWindowsEx(
            EWX_SHUTDOWN | EWX_POWEROFF | EWX_HYBRID_SHUTDOWN,
            SHTDN_REASON_FLAG_PLANNED,
        )
    }
}

/// This computer only knows Modern Standby, which begins when the screen turns
/// off. SetSuspendState hibernates here instead, even when asked not to.
pub fn sleep(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || {
        // The hand is still on the mouse, and any movement wakes the screen.
        thread::sleep(Duration::from_secs(2));
        window::on_any_window(&app, |hwnd| unsafe {
            SendMessageW(
                hwnd,
                WM_SYSCOMMAND,
                Some(WPARAM(SC_MONITORPOWER as usize)),
                Some(LPARAM(TURN_OFF)),
            );
        });
    });
}

fn allow_shutdown() -> Result<()> {
    unsafe {
        let mut token = HANDLE::default();
        OpenProcessToken(
            GetCurrentProcess(),
            TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY,
            &mut token,
        )?;
        let mut privileges = TOKEN_PRIVILEGES {
            PrivilegeCount: 1,
            Privileges: [LUID_AND_ATTRIBUTES {
                Attributes: SE_PRIVILEGE_ENABLED,
                ..Default::default()
            }],
        };
        let result =
            LookupPrivilegeValueW(None, SE_SHUTDOWN_NAME, &mut privileges.Privileges[0].Luid)
                .and_then(|()| {
                    AdjustTokenPrivileges(token, false, Some(&privileges), 0, None, None)
                })
                // It also "succeeds" when the privilege was not granted.
                .and_then(|()| match GetLastError() {
                    ERROR_NOT_ALL_ASSIGNED => Err(Error::from(ERROR_NOT_ALL_ASSIGNED)),
                    _ => Ok(()),
                });
        let _ = CloseHandle(token);
        result
    }
}
