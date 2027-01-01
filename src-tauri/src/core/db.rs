use std::{
    fs,
    path::{Path, PathBuf},
    sync::{Mutex, PoisonError},
    time::Duration,
};

use rusqlite::Connection;

use super::{
    backup, clock,
    migrations::{self, ModuleMigrations},
};

const FILE_NAME: &str = "sinyal.db";

/// Never call window functions while inside `with`: the window thread may be
/// waiting for the database at that moment.
pub struct Db {
    conn: Mutex<Connection>,
    dir: PathBuf,
}

impl Db {
    /// Opens the database in `dir`, creating the folder and the file if needed.
    pub fn open(dir: &Path, modules: &[ModuleMigrations]) -> Result<Self, String> {
        fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
        let file = dir.join(FILE_NAME);
        let existed = file.exists();
        let mut conn = Connection::open(file).map_err(|e| e.to_string())?;
        configure(&conn).map_err(|e| e.to_string())?;
        if existed {
            backup_before_update(&conn, dir, modules)?;
        }
        migrations::run(&mut conn, modules).map_err(|e| e.to_string())?;
        Ok(Self {
            conn: Mutex::new(conn),
            dir: dir.to_owned(),
        })
    }

    pub fn with<T>(
        &self,
        work: impl FnOnce(&mut Connection) -> rusqlite::Result<T>,
    ) -> Result<T, String> {
        let mut conn = self.conn.lock().unwrap_or_else(PoisonError::into_inner);
        work(&mut conn).map_err(|e| e.to_string())
    }

    pub fn backup(&self, day: &str) -> Result<(), String> {
        let conn = self.conn.lock().unwrap_or_else(PoisonError::into_inner);
        backup::daily(&conn, &self.dir, day)
    }
}

/// The tables are only changed once their current state is safe.
fn backup_before_update(
    conn: &Connection,
    dir: &Path,
    modules: &[ModuleMigrations],
) -> Result<(), String> {
    // Fails only if the very first start was cut short: nothing to save then.
    let Ok(applied) = migrations::applied_count(conn) else {
        return Ok(());
    };
    let known: usize = modules.iter().map(|module| module.migrations.len()).sum();
    if applied as usize >= known {
        return Ok(());
    }
    let day = clock::today(conn).map_err(|e| e.to_string())?;
    backup::daily(conn, dir, &format!("{day}-before-update-{applied}"))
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
    use crate::{MODULES, core::settings};

    #[test]
    fn stage_one_database_is_backed_up_and_keeps_its_data() {
        let dir = std::env::temp_dir().join(format!("orb-test-{}", std::process::id()));
        let db = Db::open(&dir, &[settings::MIGRATIONS]).unwrap();
        db.with(|conn| settings::set(conn, "ornek", "değer"))
            .unwrap();
        drop(db);

        let db = Db::open(&dir, MODULES).unwrap();
        let value = db.with(|conn| settings::get(conn, "ornek")).unwrap();
        assert_eq!(value.as_deref(), Some("değer"));
        drop(db);
        drop(Db::open(&dir, MODULES).unwrap());
        assert_eq!(fs::read_dir(dir.join("backups")).unwrap().count(), 1);
        fs::remove_dir_all(&dir).unwrap();
    }
}
