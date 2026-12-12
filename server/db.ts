import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

/**
 * Numbered migrations, applied in order and recorded in schema_migrations.
 * Never edit or reorder one that has shipped: add a new one instead.
 */
export const MIGRATIONS: readonly { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        provider_user_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        avatar_url TEXT,
        created_at INTEGER NOT NULL,
        UNIQUE (provider, provider_user_id)
      );

      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX sessions_user_id ON sessions (user_id);

      CREATE TABLE matches (
        id TEXT PRIMARY KEY,
        seed TEXT NOT NULL,
        created_by TEXT NOT NULL REFERENCES users (id),
        opponent TEXT REFERENCES users (id),
        state TEXT NOT NULL,
        invite_token TEXT UNIQUE,
        created_at INTEGER NOT NULL,
        finished_at INTEGER
      );

      CREATE TABLE submissions (
        match_id TEXT NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users (id),
        tier INTEGER NOT NULL,
        level INTEGER NOT NULL,
        mode TEXT NOT NULL,
        program TEXT NOT NULL,
        total_cycles INTEGER,
        test_count INTEGER,
        size INTEGER,
        cost INTEGER,
        locked_at INTEGER,
        PRIMARY KEY (match_id, user_id)
      );
    `,
  },
  {
    // One submission per player per level, not per match. No match had been played on
    // version 1, so the table is rebuilt rather than copied.
    version: 2,
    sql: `
      DROP TABLE submissions;
      CREATE TABLE submissions (
        match_id TEXT NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users (id),
        tier INTEGER NOT NULL,
        level INTEGER NOT NULL,
        mode TEXT NOT NULL,
        program TEXT NOT NULL,
        total_cycles INTEGER NOT NULL,
        test_count INTEGER NOT NULL,
        size INTEGER NOT NULL,
        cost INTEGER NOT NULL,
        locked_at INTEGER NOT NULL,
        PRIMARY KEY (match_id, user_id, tier, level)
      );
    `,
  },
  {
    // How a finished match ended: the winner (NULL for a draw) and who resigned, if anyone.
    version: 3,
    sql: `
      ALTER TABLE matches ADD COLUMN winner TEXT REFERENCES users (id);
      ALTER TABLE matches ADD COLUMN resigned_by TEXT REFERENCES users (id);
    `,
  },
];

/** Applies every migration not yet recorded. Safe to call on every start. */
export function migrate(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);
  const applied = new Set(
    db
      .prepare('SELECT version FROM schema_migrations')
      .all()
      .map((row) => Number(row.version)),
  );
  const record = db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)');
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    db.exec('BEGIN');
    try {
      db.exec(migration.sql);
      record.run(migration.version, Date.now());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}

/** Opens (creating if needed) the database at `path`, or in memory for ':memory:', and migrates it. */
export function openDatabase(path: string): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return db;
}
