use std::{
    fs,
    path::{Path, PathBuf},
    sync::{Mutex, PoisonError},
    time::Duration,
};

use chrono::{DateTime, Local, Utc};
use rusqlite::{Connection, backup::Backup as Copy};
use serde::Serialize;

use super::{
    backup, clock,
    migrations::{self, ModuleMigrations},
};

const FILE_NAME: &str = "sinyal.db";

#[derive(Serialize)]
pub struct Backup {
    name: String,
    /// When it was made.
    time: String,
}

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

impl Db {
    pub fn dir(&self) -> &Path {
        &self.dir
    }

    /// The newest first.
    pub fn backups(&self) -> Result<Vec<Backup>, String> {
        let names = backup::names(&self.dir).map_err(|e| e.to_string())?;
        Ok(names
            .into_iter()
            .filter_map(|name| {
                let file = self.dir.join("backups").join(&name);
                let time: DateTime<Utc> = fs::metadata(file).ok()?.modified().ok()?.into();
                let time = clock::utc_text(time);
                Some(Backup { name, time })
            })
            .collect())
    }

    /// Replaces everything with a backup. It is checked and brought up to date
    /// on a copy first, and the current state is backed up before it goes.
    pub fn restore(&self, name: &str, modules: &[ModuleMigrations]) -> Result<(), String> {
        let text = |e: rusqlite::Error| e.to_string();
        let names = backup::names(&self.dir).map_err(|e| e.to_string())?;
        if !names.iter().any(|known| known == name) {
            return Err("This backup is no longer there.".to_owned());
        }
        let partial = self.dir.join("restore.tmp");
        fs::copy(self.dir.join("backups").join(name), &partial).map_err(|e| e.to_string())?;
        let result = (|| {
            let mut source = Connection::open(&partial).map_err(text)?;
            let check: String = source
                .query_row("PRAGMA quick_check(1)", [], |row| row.get(0))
                .map_err(text)?;
            if check != "ok" {
                return Err(format!("This backup is damaged: {check}"));
            }
            migrations::run(&mut source, modules).map_err(|e| e.to_string())?;

            let mut conn = self.conn.lock().unwrap_or_else(PoisonError::into_inner);
            let now = Local::now().format("%Y-%m-%d-before-restore-%H%M%S");
            backup::daily(&conn, &self.dir, &now.to_string())?;
            Copy::new(&source, &mut conn)
                .and_then(|copy| copy.run_to_completion(1000, Duration::ZERO, None))
                .map_err(text)?;
            configure(&conn).map_err(text)
        })();
        let _ = fs::remove_file(&partial);
        result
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
    fn a_backup_brings_everything_back() {
        let dir = std::env::temp_dir().join(format!("orb-restore-{}", std::process::id()));
        let db = Db::open(&dir, MODULES).unwrap();
        let set = |value: &str| db.with(|conn| settings::set(conn, "note", value)).unwrap();
        let get = || {
            db.with(|conn| settings::get(conn, "note"))
                .unwrap()
                .unwrap()
        };
        set("before");
        db.backup("2027-01-01").unwrap();
        set("after");

        db.restore("backup-2027-01-01.db", MODULES).unwrap();
        assert_eq!(get(), "before");
        set("and writable");
        // The state that was replaced has become a backup itself.
        let names = backup::names(&dir).unwrap();
        let replaced = names.iter().find(|n| n.contains("before-restore")).unwrap();
        db.restore(replaced, MODULES).unwrap();
        assert_eq!(get(), "after");
        assert!(db.restore("../sinyal.db", MODULES).is_err());
        let mode: String = db
            .with(|conn| conn.query_row("PRAGMA journal_mode", [], |row| row.get(0)))
            .unwrap();
        assert_eq!(mode, "wal");
        drop(db);
        fs::remove_dir_all(&dir).unwrap();
    }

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
