//! Numbered migrations. Every section of the app owns its own list, so adding
//! a section never touches the migrations of another one.

use std::fmt;

use rusqlite::{Connection, TransactionBehavior, params};

pub struct Migration {
    pub version: u32,
    pub name: &'static str,
    pub sql: &'static str,
}

pub struct ModuleMigrations {
    pub module: &'static str,
    pub migrations: &'static [Migration],
}

#[derive(Debug)]
pub enum MigrationError {
    Sqlite(rusqlite::Error),
    /// Versions of a module must be 1, 2, 3... without gaps.
    BadOrder {
        module: &'static str,
    },
    /// The database was written by a newer version of the app.
    DatabaseTooNew {
        module: String,
        version: u32,
    },
}

impl From<rusqlite::Error> for MigrationError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Sqlite(error)
    }
}

impl fmt::Display for MigrationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Sqlite(error) => write!(f, "{error}"),
            Self::BadOrder { module } => write!(f, "{module}: migration numaraları sıralı değil"),
            Self::DatabaseTooNew { module, version } => write!(
                f,
                "Veritabanı uygulamanın daha yeni bir sürümüne ait ({module} {version})"
            ),
        }
    }
}

/// Applies every missing migration in one transaction: either all of them are
/// applied or the database stays as it was.
pub fn run(conn: &mut Connection, modules: &[ModuleMigrations]) -> Result<(), MigrationError> {
    for module in modules {
        let ordered = module
            .migrations
            .iter()
            .zip(1u32..)
            .all(|(migration, expected)| migration.version == expected);
        if !ordered {
            return Err(MigrationError::BadOrder {
                module: module.module,
            });
        }
    }

    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    tx.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            module     TEXT    NOT NULL,
            version    INTEGER NOT NULL,
            name       TEXT    NOT NULL,
            applied_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            PRIMARY KEY (module, version)
        ) STRICT;",
    )?;

    for module in modules {
        let current: u32 = tx.query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations WHERE module = ?1",
            [module.module],
            |row| row.get(0),
        )?;
        let latest = module.migrations.len() as u32;
        if current > latest {
            return Err(MigrationError::DatabaseTooNew {
                module: module.module.to_owned(),
                version: current,
            });
        }
        for migration in &module.migrations[current as usize..] {
            tx.execute_batch(migration.sql)?;
            tx.execute(
                "INSERT INTO schema_migrations (module, version, name) VALUES (?1, ?2, ?3)",
                params![module.module, migration.version, migration.name],
            )?;
        }
    }

    tx.commit()?;
    Ok(())
}

pub fn applied_count(conn: &Connection) -> rusqlite::Result<u32> {
    conn.query_row("SELECT COUNT(*) FROM schema_migrations", [], |row| {
        row.get(0)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const V1: Migration = Migration {
        version: 1,
        name: "create",
        sql: "CREATE TABLE notes (text TEXT NOT NULL) STRICT;",
    };
    const V2: Migration = Migration {
        version: 2,
        name: "add_done",
        sql: "ALTER TABLE notes ADD COLUMN done INTEGER NOT NULL DEFAULT 0;",
    };
    const BROKEN: Migration = Migration {
        version: 2,
        name: "broken",
        sql: "CREATE TABLE half (id INTEGER) STRICT; SELECT * FROM missing_table;",
    };

    fn notes(migrations: &'static [Migration]) -> ModuleMigrations {
        ModuleMigrations {
            module: "notes",
            migrations,
        }
    }

    #[test]
    fn running_twice_applies_each_migration_once() {
        let mut conn = Connection::open_in_memory().unwrap();
        run(&mut conn, &[notes(&[V1, V2])]).unwrap();
        run(&mut conn, &[notes(&[V1, V2])]).unwrap();
        assert_eq!(applied_count(&conn).unwrap(), 2);
    }

    #[test]
    fn upgrade_keeps_existing_rows() {
        let mut conn = Connection::open_in_memory().unwrap();
        run(&mut conn, &[notes(&[V1])]).unwrap();
        conn.execute("INSERT INTO notes (text) VALUES ('kalsın')", [])
            .unwrap();
        run(&mut conn, &[notes(&[V1, V2])]).unwrap();
        let row: (String, i64) = conn
            .query_row("SELECT text, done FROM notes", [], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })
            .unwrap();
        assert_eq!(row, ("kalsın".to_owned(), 0));
    }

    #[test]
    fn failed_migration_leaves_database_untouched() {
        let mut conn = Connection::open_in_memory().unwrap();
        run(&mut conn, &[notes(&[V1])]).unwrap();
        assert!(run(&mut conn, &[notes(&[V1, BROKEN])]).is_err());
        assert_eq!(applied_count(&conn).unwrap(), 1);
        let half: u32 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_schema WHERE name = 'half'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(half, 0);
    }

    #[test]
    fn new_module_does_not_touch_others() {
        const OTHER: ModuleMigrations = ModuleMigrations {
            module: "other",
            migrations: &[Migration {
                version: 1,
                name: "create",
                sql: "CREATE TABLE other (id INTEGER) STRICT;",
            }],
        };
        let mut conn = Connection::open_in_memory().unwrap();
        run(&mut conn, &[notes(&[V1])]).unwrap();
        run(&mut conn, &[OTHER, notes(&[V1])]).unwrap();
        assert_eq!(applied_count(&conn).unwrap(), 2);
    }

    #[test]
    fn newer_database_is_refused() {
        let mut conn = Connection::open_in_memory().unwrap();
        run(&mut conn, &[notes(&[V1, V2])]).unwrap();
        let result = run(&mut conn, &[notes(&[V1])]);
        assert!(matches!(
            result,
            Err(MigrationError::DatabaseTooNew { version: 2, .. })
        ));
    }

    #[test]
    fn gaps_in_numbering_are_refused() {
        let mut conn = Connection::open_in_memory().unwrap();
        assert!(matches!(
            run(&mut conn, &[notes(&[V2])]),
            Err(MigrationError::BadOrder { .. })
        ));
    }
}
