//! Which program is in front, and is anyone using it. Only the program's path
//! and name are ever read, never the title of a window.

use std::{
    collections::HashMap,
    ffi::c_void,
    path::Path,
    ptr,
    sync::atomic::{AtomicBool, Ordering::SeqCst},
};

use windows::{
    Win32::{
        Foundation::{HANDLE, HWND, LPARAM},
        Media::Audio::{
            AudioSessionStateActive, DEVICE_STATE_ACTIVE, Endpoints::IAudioMeterInformation,
            IAudioSessionControl, IAudioSessionControl2, IAudioSessionManager2,
            IMMDeviceEnumerator, MMDeviceEnumerator, eRender,
        },
        Storage::{
            FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW},
            Packaging::Appx::GetApplicationUserModelId,
        },
        System::{
            Com::{
                CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree,
            },
            Power::{
                DEVICE_NOTIFY_SUBSCRIBE_PARAMETERS, POWERBROADCAST_SETTING,
                PowerSettingRegisterNotification,
            },
            RemoteDesktop::{
                WTS_CURRENT_SESSION, WTSFreeMemory, WTSINFOEXW, WTSQuerySessionInformationW,
                WTSSessionInfoEx,
            },
            SystemInformation::GetTickCount,
            SystemServices::GUID_CONSOLE_DISPLAY_STATE,
            Threading::{
                OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
                QueryFullProcessImageNameW,
            },
        },
        UI::{
            Shell::{IShellItem, SHCreateItemFromParsingName, SIGDN_NORMALDISPLAY},
            WindowsAndMessaging::{
                DEVICE_NOTIFY_CALLBACK, EnumChildWindows, GetForegroundWindow,
                GetWindowThreadProcessId,
            },
        },
    },
    core::{BOOL, HSTRING, Interface, Owned, PWSTR},
};

use crate::core::native;

/// Without input, sound is looked for this often.
const SOUND_EVERY: i64 = 5 * 1000;
const WTS_SESSIONSTATE_LOCK: i32 = 0;

static SCREEN_OFF: AtomicBool = AtomicBool::new(false);

#[derive(Clone, PartialEq)]
pub struct Program {
    /// Empty when Windows does not tell.
    pub path: String,
    pub name: String,
}

pub struct Watcher {
    names: HashMap<String, String>,
    front: Option<Program>,
    input_tick: Option<u32>,
    input_at: i64,
    sound_at: i64,
    sound_checked_at: i64,
}

impl Watcher {
    /// To be used on one thread only.
    pub fn new() -> Self {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
        watch_screen();
        Self {
            names: HashMap::new(),
            front: None,
            input_tick: None,
            input_at: 0,
            sound_at: 0,
            sound_checked_at: 0,
        }
    }

    /// The program in front, or `None` while the computer is locked or its
    /// screen is off, and the time of the last activity.
    pub fn look(&mut self, now: i64) -> (Option<Program>, i64) {
        // Asked for only when it changes: the clocks do not agree to the
        // millisecond, and that would look like new input.
        let tick = native::last_input();
        if self.input_tick != Some(tick) {
            self.input_tick = Some(tick);
            let ago = unsafe { GetTickCount() }.wrapping_sub(tick);
            self.input_at = now - i64::from(ago);
        }

        if SCREEN_OFF.load(SeqCst) || is_locked() {
            self.front = None;
            return (None, self.activity());
        }
        // While switching there is no window in front for a moment.
        if let Some(pid) = front_process() {
            let path = process_path(pid).unwrap_or_default();
            if file_name(&path).eq_ignore_ascii_case("LockApp.exe") {
                self.front = None;
                return (None, self.activity());
            }
            let name = self
                .names
                .entry(path.clone())
                .or_insert_with(|| program_name(pid, &path))
                .clone();
            self.front = Some(Program { path, name });
        }

        if let Some(front) = &self.front
            && now - self.activity() >= SOUND_EVERY
            && now - self.sound_checked_at >= SOUND_EVERY
        {
            self.sound_checked_at = now;
            if !front.path.is_empty() && plays_sound(&front.path).unwrap_or(false) {
                self.sound_at = now;
            }
        }
        (self.front.clone(), self.activity())
    }

    fn activity(&self) -> i64 {
        self.input_at.max(self.sound_at)
    }
}

/// On a computer with Modern Standby a dark screen is the start of sleep.
/// Windows calls back right away with the current state.
fn watch_screen() {
    unsafe extern "system" fn changed(
        _context: *const c_void,
        _kind: u32,
        setting: *const c_void,
    ) -> u32 {
        let setting = unsafe { &*setting.cast::<POWERBROADCAST_SETTING>() };
        SCREEN_OFF.store(setting.Data[0] == 0, SeqCst);
        0
    }
    // Both stay for as long as the app runs.
    let parameters = Box::leak(Box::new(DEVICE_NOTIFY_SUBSCRIBE_PARAMETERS {
        Callback: Some(changed),
        Context: ptr::null_mut(),
    }));
    let mut registration = ptr::null_mut();
    let _ = unsafe {
        PowerSettingRegisterNotification(
            &GUID_CONSOLE_DISPLAY_STATE,
            DEVICE_NOTIFY_CALLBACK,
            HANDLE(ptr::from_mut(parameters).cast()),
            &mut registration,
        )
    };
}

fn is_locked() -> bool {
    unsafe {
        let mut info = PWSTR::null();
        let mut bytes = 0;
        let asked = WTSQuerySessionInformationW(
            None,
            WTS_CURRENT_SESSION,
            WTSSessionInfoEx,
            &mut info,
            &mut bytes,
        );
        if asked.is_err() || info.is_null() {
            return false;
        }
        let session = &*info.0.cast::<WTSINFOEXW>();
        let locked = session.Level == 1
            && session.Data.WTSInfoExLevel1.SessionFlags == WTS_SESSIONSTATE_LOCK;
        WTSFreeMemory(info.0.cast());
        locked
    }
}

fn front_process() -> Option<u32> {
    let window = unsafe { GetForegroundWindow() };
    if window.is_invalid() {
        return None;
    }
    let pid = process_of(window);
    if native::class_name(window) != "ApplicationFrameWindow" {
        return Some(pid);
    }

    // The frame around a Store app belongs to Windows, the app is inside.
    struct Search {
        frame: u32,
        found: Option<u32>,
    }
    unsafe extern "system" fn visit(child: HWND, search: LPARAM) -> BOOL {
        let search = unsafe { &mut *(search.0 as *mut Search) };
        let pid = process_of(child);
        if pid != search.frame {
            search.found = Some(pid);
        }
        BOOL::from(search.found.is_none())
    }
    let mut search = Search {
        frame: pid,
        found: None,
    };
    unsafe {
        let _ = EnumChildWindows(
            Some(window),
            Some(visit),
            LPARAM(ptr::from_mut(&mut search) as isize),
        );
    }
    Some(search.found.unwrap_or(pid))
}

fn process_of(window: HWND) -> u32 {
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(window, Some(&mut pid)) };
    pid
}

fn open_process(pid: u32) -> Option<Owned<HANDLE>> {
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        Some(Owned::new(handle))
    }
}

fn process_path(pid: u32) -> Option<String> {
    let process = open_process(pid)?;
    let mut buffer = [0u16; 1024];
    let mut length = buffer.len() as u32;
    unsafe {
        QueryFullProcessImageNameW(
            *process,
            PROCESS_NAME_WIN32,
            PWSTR(buffer.as_mut_ptr()),
            &mut length,
        )
    }
    .ok()?;
    Some(String::from_utf16_lossy(&buffer[..length as usize]))
}

fn file_name(path: &str) -> &str {
    path.rsplit('\\').next().unwrap_or(path)
}

fn program_name(pid: u32, path: &str) -> String {
    let stem = || Some(Path::new(path).file_stem()?.to_string_lossy().into_owned());
    store_name(pid)
        .or_else(|| description(path))
        .or_else(stem)
        .unwrap_or_else(|| "Unknown".to_owned())
}

/// The name of an app from the Microsoft Store, as the Start menu shows it.
fn store_name(pid: u32) -> Option<String> {
    let process = open_process(pid)?;
    let mut buffer = [0u16; 256];
    let mut length = buffer.len() as u32;
    unsafe {
        GetApplicationUserModelId(*process, &mut length, Some(PWSTR(buffer.as_mut_ptr())))
            .ok()
            .ok()?;
        let id = String::from_utf16_lossy(&buffer[..(length as usize).saturating_sub(1)]);
        let place = HSTRING::from(format!(r"shell:AppsFolder\{id}"));
        let item: IShellItem = SHCreateItemFromParsingName(&place, None).ok()?;
        let name = item.GetDisplayName(SIGDN_NORMALDISPLAY).ok()?;
        let text = name.to_string().ok();
        CoTaskMemFree(Some(name.0.cast()));
        text.filter(|text| !text.trim().is_empty())
    }
}

/// "File description" in the properties of the file, "Google Chrome" for one.
fn description(path: &str) -> Option<String> {
    let file = HSTRING::from(path);
    unsafe {
        let size = GetFileVersionInfoSizeW(&file, None);
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        GetFileVersionInfoW(&file, None, size, data.as_mut_ptr().cast()).ok()?;

        let query = |name: &HSTRING| {
            let mut value: *mut c_void = ptr::null_mut();
            let mut length = 0;
            VerQueryValueW(data.as_ptr().cast(), name, &mut value, &mut length)
                .as_bool()
                .then_some((value.cast::<u16>(), length as usize))
                .filter(|(value, length)| !value.is_null() && *length > 0)
        };
        let (language, _) = query(&HSTRING::from(r"\VarFileInfo\Translation"))?;
        let name = format!(
            r"\StringFileInfo\{:04x}{:04x}\FileDescription",
            *language,
            *language.add(1)
        );
        let (text, length) = query(&HSTRING::from(name))?;
        let text = String::from_utf16_lossy(std::slice::from_raw_parts(text, length));
        let text = text.trim_end_matches('\0').trim();
        (!text.is_empty()).then(|| text.to_owned())
    }
}

/// Browsers play sound in a process of their own, so the program's path is
/// compared and not the process.
fn plays_sound(path: &str) -> windows::core::Result<bool> {
    unsafe {
        let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let outputs = devices.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
        for output in 0..outputs.GetCount()? {
            let manager: IAudioSessionManager2 =
                outputs.Item(output)?.Activate(CLSCTX_ALL, None)?;
            let sessions = manager.GetSessionEnumerator()?;
            for session in 0..sessions.GetCount()? {
                let heard = sessions
                    .GetSession(session)
                    .and_then(|session| is_heard(&session, path));
                if heard == Ok(true) {
                    return Ok(true);
                }
            }
        }
    }
    Ok(false)
}

fn is_heard(session: &IAudioSessionControl, path: &str) -> windows::core::Result<bool> {
    unsafe {
        if session.GetState()? != AudioSessionStateActive {
            return Ok(false);
        }
        let pid = session.cast::<IAudioSessionControl2>()?.GetProcessId()?;
        let same = process_path(pid).is_some_and(|found| found.eq_ignore_ascii_case(path));
        Ok(same && session.cast::<IAudioMeterInformation>()?.GetPeakValue()? > 0.0)
    }
}
