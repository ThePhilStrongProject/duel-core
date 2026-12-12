import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS, migrate, openDatabase } from './db.ts';

function tables(db: DatabaseSync): string[] {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => String(row.name));
}

describe('migrations', () => {
  it('create every table', () => {
    const db = openDatabase(':memory:');
    expect(tables(db)).toEqual(['matches', 'schema_migrations', 'sessions', 'submissions', 'users']);
    db.close();
  });

  it('are idempotent', () => {
    const db = openDatabase(':memory:');
    migrate(db);
    migrate(db);
    const versions = db
      .prepare('SELECT version FROM schema_migrations ORDER BY version')
      .all()
      .map((row) => Number(row.version));
    expect(versions).toEqual(MIGRATIONS.map((m) => m.version));
    db.close();
  });

  it('are numbered in strictly increasing order', () => {
    MIGRATIONS.forEach((m, i) => expect(m.version).toBe(i + 1));
  });
});
