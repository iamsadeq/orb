//! The icon of a program, as Windows shows it. It is read when needed and
//! never stored.

use std::{path::Path, thread, time::Duration};

use windows::{
    Win32::{
        Foundation::SIZE,
        Graphics::Gdi::{
            BI_RGB, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC,
            DeleteObject, GetDIBits, HBITMAP,
        },
        Storage::Packaging::Appx::{
            ClosePackageInfo, GetPackageApplicationIds, OpenPackageInfoByFullName,
        },
        System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx, CoUninitialize},
        UI::Shell::{IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_ICONONLY},
    },
    core::{HSTRING, PWSTR},
};

pub const SIDE: usize = 64;
const READS: u32 = 3;
const PAUSE: Duration = Duration::from_millis(60);

pub fn of(path: &str) -> Option<Vec<u8>> {
    if path.is_empty() {
        return None;
    }
    let path = path.to_owned();
    // The shell wants a thread of its own kind.
    thread::spawn(move || unsafe {
        let started = CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok();
        let place = store_place(&path).or_else(|| Path::new(&path).exists().then_some(path));
        let icon = place.and_then(|place| {
            // The first answer can be "not ready yet".
            (0..READS).find_map(|read_before| {
                thread::sleep(PAUSE * read_before);
                read(&place)
            })
        });
        if started {
            CoUninitialize();
        }
        icon
    })
    .join()
    .ok()
    .flatten()
}

/// Apps from the Microsoft Store carry no icon in their program file. Windows
/// knows it under the id of the app.
fn store_place(path: &str) -> Option<String> {
    let (_, inside) = path.split_once(r"\WindowsApps\")?;
    let package = HSTRING::from(inside.split('\\').next()?);
    unsafe {
        let mut info = std::ptr::null_mut();
        OpenPackageInfoByFullName(&package, None, &mut info)
            .ok()
            .ok()?;
        let mut length = 0;
        let mut count = 0;
        let _ = GetPackageApplicationIds(info, &mut length, None, Some(&mut count));
        // A list of text pointers, followed by the text itself.
        let mut buffer = vec![0u64; (length as usize).div_ceil(8)];
        let read = GetPackageApplicationIds(
            info,
            &mut length,
            Some(buffer.as_mut_ptr().cast()),
            Some(&mut count),
        );
        let first = (read.is_ok() && count > 0)
            .then(|| *buffer.as_ptr().cast::<PWSTR>())
            .and_then(|id| id.to_string().ok());
        let _ = ClosePackageInfo(info);
        first.map(|id| format!(r"shell:AppsFolder\{id}"))
    }
}

fn read(place: &str) -> Option<Vec<u8>> {
    unsafe {
        let item: IShellItemImageFactory =
            SHCreateItemFromParsingName(&HSTRING::from(place), None).ok()?;
        let size = SIDE as i32;
        let bitmap = item
            .GetImage(SIZE { cx: size, cy: size }, SIIGBF_ICONONLY)
            .ok()?;
        let pixels = pixels(bitmap);
        let _ = DeleteObject(bitmap.into());
        pixels
    }
}

fn pixels(bitmap: HBITMAP) -> Option<Vec<u8>> {
    let size = SIDE as i32;
    let mut info = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: size,
            // Negative: the first row is the top one.
            biHeight: -size,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut data = vec![0u8; SIDE * SIDE * 4];
    let rows = unsafe {
        let screen = CreateCompatibleDC(None);
        let rows = GetDIBits(
            screen,
            bitmap,
            0,
            SIDE as u32,
            Some(data.as_mut_ptr().cast()),
            &mut info,
            DIB_RGB_COLORS,
        );
        let _ = DeleteDC(screen);
        rows
    };
    if rows == 0 {
        return None;
    }
    for pixel in data.as_chunks_mut::<4>().0 {
        let [blue, green, red, alpha] = *pixel;
        // The colours come multiplied with the alpha.
        let plain = |value: u8| match alpha {
            0 => 0,
            _ => (u32::from(value) * 255 / u32::from(alpha)).min(255) as u8,
        };
        *pixel = [plain(red), plain(green), plain(blue), alpha];
    }
    data.iter()
        .skip(3)
        .step_by(4)
        .any(|alpha| *alpha > 0)
        .then_some(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_program_has_an_icon_and_a_missing_one_has_none() {
        let icon = of(r"C:\Windows\explorer.exe").unwrap();
        assert_eq!(icon.len(), SIDE * SIDE * 4);
        assert!(of(r"C:\missing\nothing.exe").is_none());
        assert!(of("").is_none());
    }
}
