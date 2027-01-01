//! What went wrong, in a text file next to the database. It never holds
//! anything the user has written.

use std::{
    backtrace::Backtrace,
    fmt::Display,
    fs::{self, OpenOptions},
    io::Write,
    panic,
    path::{Path, PathBuf},
    sync::OnceLock,
};

use chrono::Local;

const FILE_NAME: &str = "orb.log";
const MAX_BYTES: u64 = 1024 * 1024;

static FILE: OnceLock<PathBuf> = OnceLock::new();

pub fn start(dir: &Path) {
    let file = dir.join(FILE_NAME);
    if fs::metadata(&file).is_ok_and(|data| data.len() > MAX_BYTES) {
        let _ = fs::rename(&file, dir.join("orb.old.log"));
    }
    let _ = FILE.set(file);
    panic::set_hook(Box::new(|info| {
        error("crash", format!("{info}\n{}", Backtrace::force_capture()));
    }));
}

pub fn error(what: &str, error: impl Display) {
    let Some(file) = FILE.get() else { return };
    let time = Local::now().format("%Y-%m-%d %H:%M:%S");
    // There is nowhere left to report a failure of the log itself.
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(file) {
        let _ = writeln!(file, "{time} {what}: {error}");
    }
}
