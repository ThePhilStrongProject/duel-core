/** Helpers for server tests: an app on an in-memory database with dev login on. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { type Database, openDatabase } from './db.ts';

export const PUBLIC = 'http://localhost:8787';

export interface TestServer {
  db: Database;
  app: ReturnType<typeof createApp>;
  /** Signs in a made-up player and returns their cookie header. */
  signIn(name: string): Promise<string>;
  /** A request as a signed-in player (cookie from signIn), JSON body optional. */
  as(cookie: string, path: string, init?: { method?: string; body?: unknown }): Promise<Response>;
  close(): void;
}

export function testServer(): TestServer {
  const db = openDatabase(':memory:');
  const distDir = mkdtempSync(join(tmpdir(), 'duelcore-dist-'));
  writeFileSync(join(distDir, 'index.html'), '<!doctype html>');
  const app = createApp({
    db,
    distDir,
    auth: { publicUrl: PUBLIC, providers: {}, allowlist: new Set(), devLogin: true },
  });
  return {
    db,
    app,
    async signIn(name) {
      const res = await app.request(`${PUBLIC}/api/auth/dev?name=${encodeURIComponent(name)}`);
      const line = res.headers.getSetCookie().find((c) => c.startsWith('dc_session=')) ?? '';
      return line.split(';')[0] ?? '';
    },
    async as(cookie, path, init = {}) {
      const headers: Record<string, string> = { cookie };
      const request: RequestInit = { method: init.method ?? 'GET', headers };
      if (init.body !== undefined) {
        headers['content-type'] = 'application/json';
        request.body = JSON.stringify(init.body);
      }
      return await app.request(`${PUBLIC}${path}`, request);
    },
    close() {
      db.close();
      rmSync(distDir, { recursive: true, force: true });
    },
  };
}
