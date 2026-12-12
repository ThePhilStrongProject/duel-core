import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { openDatabase } from './db.ts';

const port = Number(process.env.PORT ?? 8787);
const databasePath = process.env.DATABASE_PATH ?? 'data/duelcore.sqlite';
const distDir = process.env.DIST_DIR ?? 'dist';

const db = openDatabase(databasePath);
const app = createApp({ db, distDir });

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Duel Core server listening on http://localhost:${info.port}`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
