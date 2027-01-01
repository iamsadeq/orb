//! The user's own part of the registry.

use windows::{
    Win32::System::Registry::{HKEY_CURRENT_USER, REG_SZ, RegSetKeyValueW},
    core::{HSTRING, PCWSTR, Param},
};

/// Makes the key if it is missing.
pub fn write_text(
    key: impl Param<PCWSTR>,
    name: impl Param<PCWSTR>,
    text: &str,
) -> windows::core::Result<()> {
    let text = HSTRING::from(text);
    let with_end = (text.len() + 1) * size_of::<u16>();
    unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            key,
            name,
            REG_SZ.0,
            Some(text.as_ptr().cast()),
            with_end as u32,
        )
        .ok()
    }
}
