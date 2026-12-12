import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { authConfigFromEnv } from './auth.ts';
import { openDatabase } from './db.ts';

// Secrets come from a git-ignored .env (docs/SERVER.md). It is optional.
try {
  process.loadEnvFile();
} catch {
  // No .env: use the real environment only.
}

const port = Number(process.env.PORT ?? 8787);
// Unset listens on every interface; 127.0.0.1 keeps the server to this machine (the Funnel still reaches it).
const hostname = process.env.HOST || undefined;
const databasePath = process.env.DATABASE_PATH ?? 'data/duelcore.sqlite';
const distDir = process.env.DIST_DIR ?? 'dist';

const db = openDatabase(databasePath);
const auth = authConfigFromEnv(process.env, port);
const app = createApp({ db, distDir, auth });

const server = serve({ fetch: app.fetch, port, ...(hostname ? { hostname } : {}) }, (info) => {
  console.log(`Duel Core server listening on http://localhost:${info.port}`);
  const providers = Object.keys(auth.providers);
  console.log(`Public URL ${auth.publicUrl}; sign-in: ${providers.length ? providers.join(', ') : 'no providers set up'}${auth.devLogin ? ' (+ dev login)' : ''}; ${auth.allowlist.size} allowed account(s).`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
