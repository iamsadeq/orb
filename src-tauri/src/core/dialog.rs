use windows::{
    Win32::UI::WindowsAndMessaging::{MB_ICONERROR, MB_OK, MessageBoxW},
    core::{HSTRING, w},
};

/// Shown when the app cannot start, since there is no window to show it in.
pub fn fatal(message: &str) {
    unsafe {
        MessageBoxW(
            None,
            &HSTRING::from(message),
            w!("Sinyal"),
            MB_OK | MB_ICONERROR,
        );
    }
}
