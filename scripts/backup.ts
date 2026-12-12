/**
 * Copies the server's database to backups/ (docs/SERVER.md "Backups").
 * Safe while the server is running: VACUUM INTO writes a consistent copy.
 *
 *   pnpm backup                 # backs up DATABASE_PATH (default data/duelcore.sqlite)
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

try {
  process.loadEnvFile();
} catch {
  // No .env: use the real environment only.
}

const source = process.env.DATABASE_PATH ?? 'data/duelcore.sqlite';
const dir = process.env.BACKUP_DIR ?? 'backups';
if (!existsSync(source)) {
  console.error(`No database at ${source}.`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = join(dir, `duelcore-${stamp}.sqlite`);
const db = new DatabaseSync(source, { readOnly: true });
db.prepare('VACUUM INTO ?').run(target);
db.close();
console.log(`Backed up ${source} to ${target}`);
