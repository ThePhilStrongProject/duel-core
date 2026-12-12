import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { type AuthConfig, type Identity, type OAuthProvider, authConfigFromEnv, parseAllowlist } from './auth.ts';
import { type Database, openDatabase } from './db.ts';

const PUBLIC = 'http://localhost:8787';

/** Stands in for GitHub: the "code" names who signs in. */
function fakeProvider(pkce = false): OAuthProvider & { lastVerifier?: string } {
  const p: OAuthProvider & { lastVerifier?: string } = {
    pkce,
    authorizationUrl: (state) => new URL(`https://provider.test/authorize?state=${state}`),
    async identify(code, verifier) {
      p.lastVerifier = verifier;
      if (code === 'boom') throw new Error('provider down');
      const identity: Identity = {
        provider: 'fake',
        providerUserId: code,
        displayName: `Player ${code}`,
        avatarUrl: null,
        allowKeys: [`fake:${code}`],
      };
      return identity;
    },
  };
  return p;
}

let db: Database;
let distDir: string;
let provider: ReturnType<typeof fakeProvider>;

function app(overrides: Partial<AuthConfig> = {}) {
  const auth: AuthConfig = {
    publicUrl: PUBLIC,
    providers: { fake: provider },
    allowlist: parseAllowlist('fake:alice, FAKE:Bob'),
    devLogin: false,
    ...overrides,
  };
  return createApp({ db, distDir, auth });
}

/** Cookies from Set-Cookie headers, as name → value (empty value = deleted). */
function cookiesOf(res: Response): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const [name, value] = (pair ?? '').split('=');
    if (name) out[name.trim()] = value ?? '';
  }
  return out;
}

/** Runs the OAuth round trip for `code` and returns the callback response and the session cookie. */
async function signIn(a: ReturnType<typeof app>, code: string, tamperState = false) {
  const start = await a.request(`${PUBLIC}/api/auth/fake`);
  expect(start.status).toBe(302);
  const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';
  const flow = cookiesOf(start);
  const cookie = Object.entries(flow)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  const res = await a.request(`${PUBLIC}/api/auth/fake/callback?code=${code}&state=${tamperState ? 'x' : state}`, {
    headers: { cookie },
  });
  return { res, session: cookiesOf(res).dc_session };
}

beforeEach(() => {
  db = openDatabase(':memory:');
  distDir = mkdtempSync(join(tmpdir(), 'duelcore-dist-'));
  writeFileSync(join(distDir, 'index.html'), '<!doctype html>');
  provider = fakeProvider();
});

afterEach(() => {
  db.close();
  rmSync(distDir, { recursive: true, force: true });
});

describe('sign-in', () => {
  it('lists the providers that are set up', async () => {
    const res = await app().request('/api/auth/providers');
    expect(await res.json()).toEqual({ providers: ['fake'], devLogin: false });
  });

  it('an allowed account signs in, gets a session and appears at /api/me', async () => {
    const a = app();
    const { res, session } = await signIn(a, 'alice');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/?signin=ok');
    expect(session).toBeTruthy();
    const setCookie = res.headers.getSetCookie().find((c) => c.startsWith('dc_session=')) ?? '';
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const me = await a.request('/api/me', { headers: { cookie: `dc_session=${session}` } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ provider: 'fake', displayName: 'Player alice' });
  });

  it('the allowlist ignores case', async () => {
    const { res } = await signIn(app(), 'bob');
    expect(res.headers.get('location')).toBe('/?signin=ok');
  });

  it('an account not on the allowlist is refused and gets no session', async () => {
    const { res, session } = await signIn(app(), 'mallory');
    expect(res.headers.get('location')).toBe('/?signin=refused');
    expect(session).toBeUndefined();
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 0 });
  });

  it('an empty allowlist lets nobody in', async () => {
    const { res } = await signIn(app({ allowlist: new Set() }), 'alice');
    expect(res.headers.get('location')).toBe('/?signin=refused');
  });

  it('a wrong state or a failing provider ends in an error, not a session', async () => {
    const bad = await signIn(app(), 'alice', true);
    expect(bad.res.headers.get('location')).toBe('/?signin=error');
    expect(bad.session).toBeUndefined();
    const down = await signIn(app(), 'boom');
    expect(down.res.headers.get('location')).toBe('/?signin=error');
  });

  it('passes the PKCE verifier through for providers that need it', async () => {
    provider = fakeProvider(true);
    const { res } = await signIn(app(), 'alice');
    expect(res.headers.get('location')).toBe('/?signin=ok');
    expect(provider.lastVerifier?.length).toBeGreaterThan(20);
  });

  it('signing in again reuses the same user', async () => {
    const a = app();
    await signIn(a, 'alice');
    await signIn(a, 'alice');
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 1 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get()).toEqual({ n: 2 });
  });

  it('stores only a hash of the session token', async () => {
    const { session } = await signIn(app(), 'alice');
    const row = db.prepare('SELECT id FROM sessions').get() as { id: string };
    expect(row.id).not.toBe(session);
    expect(row.id).toMatch(/^[0-9a-f]{64}$/);
  });

  it('signs out', async () => {
    const a = app();
    const { session } = await signIn(a, 'alice');
    const out = await a.request('/api/auth/signout', { method: 'POST', headers: { cookie: `dc_session=${session}` } });
    expect(out.status).toBe(200);
    const me = await a.request('/api/me', { headers: { cookie: `dc_session=${session}` } });
    expect(me.status).toBe(401);
  });

  it('an unknown or expired session is signed out', async () => {
    const a = app();
    expect((await a.request('/api/me', { headers: { cookie: 'dc_session=nope' } })).status).toBe(401);
    const { session } = await signIn(a, 'alice');
    db.prepare('UPDATE sessions SET expires_at = 0').run();
    expect((await a.request('/api/me', { headers: { cookie: `dc_session=${session}` } })).status).toBe(401);
  });

  it('refuses writes from another origin', async () => {
    const res = await app().request('/api/auth/signout', { method: 'POST', headers: { origin: 'https://evil.test' } });
    expect(res.status).toBe(403);
  });

  it('an unknown provider is a 404', async () => {
    expect((await app().request('/api/auth/myspace')).status).toBe(404);
    expect((await app().request('/api/auth/myspace/callback')).status).toBe(404);
  });
});

describe('dev login', () => {
  it('is off unless asked for', async () => {
    expect((await app().request(`${PUBLIC}/api/auth/dev?name=alice`)).status).toBe(404);
  });

  it('signs in a made-up player on localhost', async () => {
    const a = app({ devLogin: true });
    const res = await a.request(`${PUBLIC}/api/auth/dev?name=Alice`);
    expect(res.headers.get('location')).toBe('/?signin=ok');
    const session = cookiesOf(res).dc_session;
    const me = await a.request('/api/me', { headers: { cookie: `dc_session=${session}` } });
    expect(await me.json()).toMatchObject({ provider: 'dev', displayName: 'Alice' });
  });

  it('is refused on any other host, even when switched on', async () => {
    const res = await app({ devLogin: true }).request('https://box.tailnet.ts.net/api/auth/dev?name=alice');
    expect(res.status).toBe(404);
  });

  it('cannot be switched on with a public URL', () => {
    expect(() => authConfigFromEnv({ DEV_LOGIN: '1', PUBLIC_URL: 'https://box.tailnet.ts.net' }, 8787)).toThrow();
    expect(authConfigFromEnv({ DEV_LOGIN: '1' }, 8787).devLogin).toBe(true);
  });
});

describe('config from the environment', () => {
  it('sets up only providers with both keys, and parses the allowlist', () => {
    const config = authConfigFromEnv(
      {
        PUBLIC_URL: 'https://box.tailnet.ts.net/',
        GITHUB_CLIENT_ID: 'id',
        GITHUB_CLIENT_SECRET: 'secret',
        GOOGLE_CLIENT_ID: 'only-id',
        ALLOWED_USERS: 'github:Octocat, google:a@b.com, junk',
      },
      8787,
    );
    expect(config.publicUrl).toBe('https://box.tailnet.ts.net');
    expect(Object.keys(config.providers)).toEqual(['github']);
    expect([...config.allowlist]).toEqual(['github:octocat', 'google:a@b.com']);
    expect(config.devLogin).toBe(false);
  });
});
