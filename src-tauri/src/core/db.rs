use std::{fs, path::Path, sync::Mutex, time::Duration};

use rusqlite::Connection;

use super::{
    migrations::{self, ModuleMigrations},
    settings,
};

const FILE_NAME: &str = "sinyal.db";

/// Every section of the app adds its migrations here.
const MODULES: &[ModuleMigrations] = &[settings::MIGRATIONS];

pub struct Db(pub Mutex<Connection>);

/// Opens the database in `dir`, creating the folder and the file if needed.
pub fn open(dir: &Path) -> Result<Connection, String> {
    fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let mut conn = Connection::open(dir.join(FILE_NAME)).map_err(|e| e.to_string())?;
    configure(&conn).map_err(|e| e.to_string())?;
    migrations::run(&mut conn, MODULES).map_err(|e| e.to_string())?;
    Ok(conn)
}

fn configure(conn: &Connection) -> rusqlite::Result<()> {
    conn.busy_timeout(Duration::from_secs(5))?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    // FULL: a committed change survives a sudden power loss.
    conn.pragma_update(None, "synchronous", "FULL")?;
    conn.pragma_update(None, "foreign_keys", true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn data_survives_reopening() {
        let dir = std::env::temp_dir().join(format!("sinyal-test-{}", std::process::id()));
        let conn = open(&dir).unwrap();
        settings::set(&conn, "ornek", "değer").unwrap();
        drop(conn);

        let conn = open(&dir).unwrap();
        assert_eq!(
            settings::get(&conn, "ornek").unwrap().as_deref(),
            Some("değer")
        );
        drop(conn);
        fs::remove_dir_all(&dir).unwrap();
    }
}
