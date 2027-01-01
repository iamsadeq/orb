use rusqlite::{Connection, OptionalExtension, params};

use super::migrations::{Migration, ModuleMigrations};

pub const AUTOSTART: &str = "autostart";

pub const MIGRATIONS: ModuleMigrations = ModuleMigrations {
    module: "settings",
    migrations: &[Migration {
        version: 1,
        name: "create_settings",
        sql: "CREATE TABLE settings (
                  key   TEXT PRIMARY KEY NOT NULL,
                  value TEXT NOT NULL
              ) STRICT;
              INSERT INTO settings (key, value) VALUES ('autostart', 'on');",
    }],
};

pub fn get(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
        row.get(0)
    })
    .optional()
}

// The first screen that changes a setting arrives with stage 2.
#[cfg_attr(not(test), allow(dead_code))]
pub fn set(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}
