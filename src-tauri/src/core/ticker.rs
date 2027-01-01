//! Looks around once a second. Catching the first input after a wait covers
//! every way a day can begin: app start, wake-up, unlock, or a computer that
//! stayed on through the night.

use std::{thread, time::Duration};

use tauri::{AppHandle, Manager};

use super::{clock, db::Db, events, log, native};
use crate::modules::{calendar, signals, widget};

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        let mut last_input = None;
        let mut last_day = None;
        loop {
            let input = Some(native::last_input());
            let used = input != last_input;
            last_input = input;

            let db = app.state::<Db>();
            if let Ok(day) = db.with(|conn| clock::today(conn)) {
                // The backup is made when the day is first used, not at night.
                if used && last_day.as_ref() != Some(&day) {
                    if let Err(error) = db.backup(&day) {
                        log::error("backup", error);
                    }
                    events::data_changed(&app);
                    last_day = Some(day);
                }
            }
            if used {
                signals::prompt_if_due(&app);
            }
            widget::tick(&app);
            calendar::tick(&app);
            thread::sleep(Duration::from_secs(1));
        }
    });
}
