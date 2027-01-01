//! The language of the app, and the few texts that are not on a page. Those of
//! the pages are in `src/core/i18n`.

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use windows::Win32::Globalization::GetUserDefaultUILanguage;

use super::{db::Db, settings};

const KEY: &str = "language";

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    En,
    Tr,
    Ar,
    Fa,
}

pub struct Texts {
    pub open: &'static str,
    pub signals: &'static str,
    pub end_day: &'static str,
    pub quit: &'static str,
    /// Windows shows it while it waits with shutting down.
    pub day_is_open: &'static str,
    pub cannot_start: &'static str,
}

impl Language {
    fn key(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Tr => "tr",
            Self::Ar => "ar",
            Self::Fa => "fa",
        }
    }

    pub fn texts(self) -> Texts {
        match self {
            Self::En => Texts {
                open: "Open Orb",
                signals: "Today's signals",
                end_day: "End day",
                quit: "Quit",
                day_is_open: "Your day is still open in Orb. Cancel to end it first.",
                cannot_start: "Orb could not start.",
            },
            Self::Tr => Texts {
                open: "Orb'u aç",
                signals: "Bugünün sinyalleri",
                end_day: "Günü bitir",
                quit: "Çıkış",
                day_is_open: "Orb'da gününüz hâlâ açık. Önce günü bitirmek için iptal edin.",
                cannot_start: "Orb başlatılamadı.",
            },
            Self::Ar => Texts {
                open: "فتح Orb",
                signals: "إشارات اليوم",
                end_day: "إنهاء اليوم",
                quit: "خروج",
                day_is_open: "يومك ما زال مفتوحًا في Orb. اختر الإلغاء لتنهيه أولًا.",
                cannot_start: "تعذّر تشغيل Orb.",
            },
            Self::Fa => Texts {
                open: "باز کردن Orb",
                signals: "سیگنال‌های امروز",
                end_day: "پایان روز",
                quit: "خروج",
                day_is_open: "روز شما هنوز در Orb باز است. برای پایان دادن به آن، لغو را بزنید.",
                cannot_start: "Orb اجرا نشد.",
            },
        }
    }
}

const ALL: [Language; 4] = [Language::En, Language::Tr, Language::Ar, Language::Fa];

/// What Windows speaks, until the user has chosen.
pub fn current(conn: &Connection) -> rusqlite::Result<Language> {
    let chosen = settings::get(conn, KEY)?;
    let known = ALL
        .into_iter()
        .find(|language| chosen.as_deref() == Some(language.key()));
    Ok(known.unwrap_or_else(of_windows))
}

pub fn set(conn: &Connection, language: Language) -> rusqlite::Result<()> {
    settings::set(conn, KEY, language.key())
}

pub fn of_windows() -> Language {
    of_id(unsafe { GetUserDefaultUILanguage() })
}

/// The lower ten bits are the language, the others say where it is spoken.
fn of_id(id: u16) -> Language {
    match id & 0x3ff {
        0x1f => Language::Tr,
        0x01 => Language::Ar,
        0x29 | 0x8c => Language::Fa,
        _ => Language::En,
    }
}

pub fn texts(app: &AppHandle) -> Texts {
    let language = app.state::<Db>().with(|conn| current(conn));
    language.unwrap_or_else(|_| of_windows()).texts()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::migrations;

    #[test]
    fn the_language_of_windows_is_understood() {
        for (id, language) in [
            (0x0409, Language::En),
            (0x041f, Language::Tr),
            (0x0401, Language::Ar),
            (0x0c01, Language::Ar),
            (0x0429, Language::Fa),
            (0x048c, Language::Fa),
            (0x0407, Language::En),
        ] {
            assert_eq!(of_id(id), language, "{id:#x}");
        }
    }

    #[test]
    fn whoever_used_it_before_keeps_english() {
        let mut conn = Connection::open_in_memory().unwrap();
        let mut first = settings::MIGRATIONS;
        first.migrations = &settings::MIGRATIONS.migrations[..1];
        migrations::run(&mut conn, &[first]).unwrap();
        settings::set(&conn, "profile.name", "Ada").unwrap();
        migrations::run(&mut conn, &[settings::MIGRATIONS]).unwrap();
        assert_eq!(settings::get(&conn, KEY).unwrap().as_deref(), Some("en"));

        for language in ALL {
            set(&conn, language).unwrap();
            assert_eq!(current(&conn).unwrap(), language);
        }
    }
}
