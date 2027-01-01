//! One copy of the database per day, the newest 14 are kept.

use std::{fs, io, path::Path};

use rusqlite::Connection;

const KEEP: usize = 14;
const PREFIX: &str = "backup-";
const SUFFIX: &str = ".db";

/// Does nothing if the day already has a backup.
pub fn daily(conn: &Connection, data_dir: &Path, day: &str) -> Result<(), String> {
    let dir = data_dir.join("backups");
    let target = dir.join(format!("{PREFIX}{day}{SUFFIX}"));
    if target.exists() {
        return Ok(());
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    // Written under another name first, so a half-written file never counts.
    let partial = dir.join("partial.tmp");
    if partial.exists() {
        fs::remove_file(&partial).map_err(|e| e.to_string())?;
    }
    conn.execute("VACUUM INTO ?1", [partial.to_string_lossy()])
        .map_err(|e| e.to_string())?;
    fs::rename(&partial, &target).map_err(|e| e.to_string())?;
    prune(&dir).map_err(|e| e.to_string())
}

/// The newest first.
pub fn names(data_dir: &Path) -> io::Result<Vec<String>> {
    let dir = data_dir.join("backups");
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut names = backups_in(&dir)?;
    names.reverse();
    Ok(names)
}

fn backups_in(dir: &Path) -> io::Result<Vec<String>> {
    let mut names: Vec<String> = fs::read_dir(dir)?
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|name| name.starts_with(PREFIX) && name.ends_with(SUFFIX))
        .collect();
    names.sort_unstable();
    Ok(names)
}

fn prune(dir: &Path) -> io::Result<()> {
    let names = backups_in(dir)?;
    for name in names.iter().rev().skip(KEEP) {
        fs::remove_file(dir.join(name))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_newest_fourteen_and_they_open() {
        let dir = std::env::temp_dir().join(format!("orb-backup-{}", std::process::id()));
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('kept');")
            .unwrap();
        for day in 1..=20 {
            daily(&conn, &dir, &format!("2027-01-{day:02}")).unwrap();
        }
        daily(&conn, &dir, "2027-01-20").unwrap();

        let backups = dir.join("backups");
        assert_eq!(fs::read_dir(&backups).unwrap().count(), KEEP);
        assert!(!backups.join("backup-2027-01-06.db").exists());
        let copy = Connection::open(backups.join("backup-2027-01-07.db")).unwrap();
        let value: String = copy
            .query_row("SELECT v FROM t", [], |row| row.get(0))
            .unwrap();
        assert_eq!(value, "kept");
        drop(copy);
        fs::remove_dir_all(&dir).unwrap();
    }
}
