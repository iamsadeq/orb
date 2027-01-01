use rusqlite::{Connection, OptionalExtension, params};

use super::migrations::{Migration, ModuleMigrations};

pub const AUTOSTART: &str = "autostart";
/// Minutes after midnight.
pub const DAY_START: &str = "day_start";

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "settings",
    migrations: &[
        Migration {
            version: 1,
            name: "create_settings",
            sql: "CREATE TABLE settings (
                  key   TEXT PRIMARY KEY NOT NULL,
                  value TEXT NOT NULL
              ) STRICT;
              INSERT INTO settings (key, value) VALUES ('autostart', 'on');",
        },
        Migration {
            version: 2,
            name: "keep_english_for_earlier_users",
            // Everyone else is asked, starting with the language of Windows.
            sql: "INSERT INTO settings (key, value)
                  SELECT 'language', 'en' FROM settings WHERE key = 'profile.name';",
        },
    ],
};

pub fn get(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
        row.get(0)
    })
    .optional()
}

pub fn set(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}
