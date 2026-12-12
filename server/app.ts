import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { Database } from './db.ts';

export interface AppOptions {
  db: Database;
  /** The built client (Vite's `dist/`). */
  distDir: string;
}

export function createApp({ db, distDir }: AppOptions): Hono {
  const root = resolve(distDir);
  const app = new Hono();

  app.get('/api/health', (c) => {
    try {
      db.prepare('SELECT 1').get();
      return c.json({ ok: true });
    } catch {
      return c.json({ ok: false }, 503);
    }
  });

  app.all('/api', (c) => c.json({ error: 'not_found' }, 404));
  app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

  app.use('*', serveStatic({ root }));

  // SPA fallback: any other page path gets index.html. A missing file with an
  // extension (a stale asset, say) is a real 404, not the page.
  app.get('*', async (c) => {
    const last = c.req.path.split('/').pop() ?? '';
    if (last.includes('.')) return c.notFound();
    try {
      const html = await readFile(join(root, 'index.html'), 'utf8');
      return c.html(html);
    } catch {
      return c.text('Client not built: run pnpm build.', 404);
    }
  });

  return app;
}
