//! Start with Windows through the current user's Run key. An entry the user
//! turns off in Task Manager stays off: Windows keeps that choice elsewhere.

use std::path::Path;

use windows::{
    Win32::System::Registry::{
        HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ, RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW,
    },
    core::{HSTRING, PCWSTR, w},
};

/// Passed by Windows at sign-in, so the app starts in the tray without a window.
pub const ARG: &str = "--autostart";

const RUN_KEY: PCWSTR = w!(r"Software\Microsoft\Windows\CurrentVersion\Run");
const VALUE_NAME: PCWSTR = w!("Orb");

/// The path is quoted because it may contain spaces.
fn command_line(exe: &Path) -> String {
    format!("\"{}\" {ARG}", exe.display())
}

/// Writes the entry, or corrects it if the app has moved.
pub fn enable(exe: &Path) -> windows::core::Result<()> {
    let command = command_line(exe);
    if read().as_deref() == Some(command.as_str()) {
        return Ok(());
    }
    let wide: Vec<u16> = command.encode_utf16().chain([0]).collect();
    unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            RUN_KEY,
            VALUE_NAME,
            REG_SZ.0,
            Some(wide.as_ptr().cast()),
            (wide.len() * size_of::<u16>()) as u32,
        )
        .ok()
    }
}

pub fn disable() -> windows::core::Result<()> {
    if read().is_none() {
        return Ok(());
    }
    unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, RUN_KEY, VALUE_NAME) }.ok()
}

pub fn is_enabled(exe: &Path) -> bool {
    read().is_some_and(|value| value == command_line(exe))
}

fn read() -> Option<String> {
    let mut buffer = [0u16; 1024];
    let mut bytes = size_of_val(&buffer) as u32;
    unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            RUN_KEY,
            VALUE_NAME,
            RRF_RT_REG_SZ,
            None,
            Some(buffer.as_mut_ptr().cast()),
            Some(&mut bytes),
        )
        .ok()
        .ok()?;
    }
    let chars = (bytes as usize / size_of::<u16>()).saturating_sub(1);
    Some(HSTRING::from_wide(&buffer[..chars]).to_string_lossy())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn path_with_spaces_is_quoted() {
        assert_eq!(
            command_line(Path::new(r"C:\a b -2\orb.exe")),
            r#""C:\a b -2\orb.exe" --autostart"#
        );
    }
}
