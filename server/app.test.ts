import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { openDatabase, type Database } from './db.ts';

let distDir: string;
let db: Database;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  distDir = mkdtempSync(join(tmpdir(), 'duelcore-dist-'));
  writeFileSync(join(distDir, 'index.html'), '<!doctype html><title>Duel Core</title>');
  mkdirSync(join(distDir, 'assets'));
  writeFileSync(join(distDir, 'assets', 'app.js'), 'console.log(1);');
  db = openDatabase(':memory:');
  app = createApp({ db, distDir });
});

afterAll(() => {
  db.close();
  rmSync(distDir, { recursive: true, force: true });
});

describe('server app', () => {
  it('reports health', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns JSON 404s under /api', async () => {
    for (const path of ['/api/nope', '/api/matches/123', '/api']) {
      const res = await app.request(path);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/json');
      expect(await res.json()).toEqual({ error: 'not_found' });
    }
    const post = await app.request('/api/health/x', { method: 'POST' });
    expect(post.status).toBe(404);
  });

  it('serves static files from distDir', async () => {
    const res = await app.request('/assets/app.js');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('console.log(1);');
  });

  it('serves index.html at the root and as the SPA fallback', async () => {
    for (const path of ['/', '/match/abc', '/levels/3']) {
      const res = await app.request(path);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(await res.text()).toContain('<title>Duel Core</title>');
    }
  });

  it('404s a missing asset instead of serving the page', async () => {
    const res = await app.request('/assets/missing.js');
    expect(res.status).toBe(404);
  });
});
