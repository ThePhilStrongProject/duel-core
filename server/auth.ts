/**
 * Sign-in (docs/PLAN.md, Phase 2, P4): GitHub and Google OAuth through
 * arctic, server-side sessions in SQLite, and an allowlist for the preview.
 *
 * The session cookie holds a random token; the database keeps only its
 * SHA-256, so a leaked database cannot be replayed as cookies.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { GitHub, Google, decodeIdToken, generateCodeVerifier, generateState } from 'arctic';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Database } from './db.ts';

/** Who a provider says the player is. */
export interface Identity {
  provider: string;
  providerUserId: string;
  displayName: string;
  avatarUrl: string | null;
  /** Allowlist entries that match this account, such as `github:octocat` or `google:a@b.com`. */
  allowKeys: string[];
}

/** One OAuth provider, behind an interface so tests can stand in for GitHub and Google. */
export interface OAuthProvider {
  /** Whether the flow needs a PKCE code verifier (Google does, GitHub does not). */
  pkce: boolean;
  authorizationUrl(state: string, codeVerifier: string): URL;
  identify(code: string, codeVerifier: string): Promise<Identity>;
}

export interface AuthConfig {
  /** The origin players use, such as `https://box.tailnet.ts.net` or `http://localhost:8787`. */
  publicUrl: string;
  providers: Record<string, OAuthProvider>;
  /** Lower-case allowlist entries. Empty means nobody may sign in. */
  allowlist: ReadonlySet<string>;
  /** `GET /api/auth/dev?name=…` signs in a made-up player. Only ever on localhost. */
  devLogin: boolean;
}

export interface User {
  id: string;
  provider: string;
  displayName: string;
  avatarUrl: string | null;
}

export const SESSION_COOKIE = 'dc_session';
const STATE_COOKIE = 'dc_oauth_state';
const VERIFIER_COOKIE = 'dc_oauth_verifier';
const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const isLocalHost = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';

/** Reads the auth settings from the environment. Providers without both keys are left out. */
export function authConfigFromEnv(env: NodeJS.ProcessEnv, port: number): AuthConfig {
  const publicUrl = (env.PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/+$/, '');
  const providers: Record<string, OAuthProvider> = {};
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    providers.github = gitHubProvider(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET, `${publicUrl}/api/auth/github/callback`);
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.google = googleProvider(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, `${publicUrl}/api/auth/google/callback`);
  }
  const devLogin = env.DEV_LOGIN === '1';
  if (devLogin && !isLocalHost(new URL(publicUrl).hostname)) {
    throw new Error('DEV_LOGIN=1 is only allowed when PUBLIC_URL is localhost.');
  }
  return { publicUrl, providers, allowlist: parseAllowlist(env.ALLOWED_USERS ?? ''), devLogin };
}

/** `github:octocat, google:a@b.com` → a set of lower-case entries. */
export function parseAllowlist(text: string): Set<string> {
  return new Set(
    text
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes(':')),
  );
}

export function gitHubProvider(clientId: string, clientSecret: string, redirectUri: string): OAuthProvider {
  const github = new GitHub(clientId, clientSecret, redirectUri);
  return {
    pkce: false,
    authorizationUrl: (state) => github.createAuthorizationURL(state, []),
    async identify(code) {
      const tokens = await github.validateAuthorizationCode(code);
      const res = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${tokens.accessToken()}`, 'User-Agent': 'duel-core', Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) throw new Error(`GitHub user lookup failed: ${res.status}`);
      const user = (await res.json()) as { id: number; login: string; name: string | null; avatar_url: string | null };
      return {
        provider: 'github',
        providerUserId: String(user.id),
        displayName: user.name || user.login,
        avatarUrl: user.avatar_url,
        allowKeys: [`github:${user.login.toLowerCase()}`],
      };
    },
  };
}

export function googleProvider(clientId: string, clientSecret: string, redirectUri: string): OAuthProvider {
  const google = new Google(clientId, clientSecret, redirectUri);
  return {
    pkce: true,
    authorizationUrl: (state, verifier) => google.createAuthorizationURL(state, verifier, ['openid', 'profile', 'email']),
    async identify(code, verifier) {
      const tokens = await google.validateAuthorizationCode(code, verifier);
      const claims = decodeIdToken(tokens.idToken()) as {
        sub: string;
        name?: string;
        email?: string;
        email_verified?: boolean;
        picture?: string;
      };
      const email = claims.email_verified && claims.email ? claims.email.toLowerCase() : null;
      return {
        provider: 'google',
        providerUserId: claims.sub,
        displayName: claims.name || (email ? email.split('@')[0] as string : 'Player'),
        avatarUrl: claims.picture ?? null,
        allowKeys: email ? [`google:${email}`] : [],
      };
    },
  };
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Creates or updates the player for this identity and returns their id. */
export function upsertUser(db: Database, identity: Identity, now: number): string {
  const existing = db
    .prepare('SELECT id FROM users WHERE provider = ? AND provider_user_id = ?')
    .get(identity.provider, identity.providerUserId) as { id: string } | undefined;
  if (existing) {
    db.prepare('UPDATE users SET display_name = ?, avatar_url = ? WHERE id = ?').run(
      identity.displayName,
      identity.avatarUrl,
      existing.id,
    );
    return existing.id;
  }
  const id = randomUUID();
  db.prepare(
    'INSERT INTO users (id, provider, provider_user_id, display_name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, identity.provider, identity.providerUserId, identity.displayName, identity.avatarUrl, now);
  return id;
}

/** Starts a session and returns the token for the cookie. */
export function createSession(db: Database, userId: string, now: number): string {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    now + SESSION_DAYS * DAY_MS,
  );
  return token;
}

/** The signed-in player for a session token, or null if it is unknown or expired. */
export function userForToken(db: Database, token: string | undefined, now: number): User | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.provider, u.display_name, u.avatar_url, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
    .get(hashToken(token)) as
    | { id: string; provider: string; display_name: string; avatar_url: string | null; expires_at: number }
    | undefined;
  if (!row || row.expires_at <= now) return null;
  return { id: row.id, provider: row.provider, displayName: row.display_name, avatarUrl: row.avatar_url };
}

/** The signed-in player for this request, or null. */
export function currentUser(c: Context, db: Database): User | null {
  return userForToken(db, getCookie(c, SESSION_COOKIE), Date.now());
}

export function registerAuth(app: Hono, db: Database, config: AuthConfig): void {
  const secure = config.publicUrl.startsWith('https:');
  const home = (outcome: 'ok' | 'refused' | 'error') => `/?signin=${outcome}`;

  const startSession = (c: Context, userId: string) => {
    const token = createSession(db, userId, Date.now());
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
  };

  app.get('/api/auth/providers', (c) =>
    c.json({ providers: Object.keys(config.providers), devLogin: config.devLogin }),
  );

  app.get('/api/me', (c) => {
    const user = currentUser(c, db);
    return user ? c.json(user) : c.json({ error: 'signed_out' }, 401);
  });

  app.post('/api/auth/signout', (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) db.prepare('DELETE FROM sessions WHERE id = ?').run(hashToken(token));
    deleteCookie(c, SESSION_COOKIE, { path: '/', secure });
    return c.json({ ok: true });
  });

  // Development only: sign in as a made-up player, to test two accounts without OAuth apps.
  app.get('/api/auth/dev', (c) => {
    if (!config.devLogin || !isLocalHost(new URL(c.req.url).hostname)) return c.json({ error: 'not_found' }, 404);
    const name = (c.req.query('name') ?? '').trim().slice(0, 24);
    if (!/^[A-Za-z0-9 _-]+$/.test(name)) return c.json({ error: 'bad_name' }, 400);
    const userId = upsertUser(
      db,
      { provider: 'dev', providerUserId: name.toLowerCase(), displayName: name, avatarUrl: null, allowKeys: [] },
      Date.now(),
    );
    startSession(c, userId);
    return c.redirect(home('ok'));
  });

  app.get('/api/auth/:provider', (c) => {
    const provider = config.providers[c.req.param('provider')];
    if (!provider) return c.json({ error: 'not_found' }, 404);
    const state = generateState();
    const verifier = generateCodeVerifier();
    const flow = { httpOnly: true, secure, sameSite: 'Lax' as const, path: '/api/auth', maxAge: 600 };
    setCookie(c, STATE_COOKIE, state, flow);
    if (provider.pkce) setCookie(c, VERIFIER_COOKIE, verifier, flow);
    return c.redirect(provider.authorizationUrl(state, verifier).toString());
  });

  app.get('/api/auth/:provider/callback', async (c) => {
    const provider = config.providers[c.req.param('provider')];
    if (!provider) return c.json({ error: 'not_found' }, 404);
    const state = getCookie(c, STATE_COOKIE);
    const verifier = getCookie(c, VERIFIER_COOKIE) ?? '';
    deleteCookie(c, STATE_COOKIE, { path: '/api/auth', secure });
    deleteCookie(c, VERIFIER_COOKIE, { path: '/api/auth', secure });
    const code = c.req.query('code');
    if (!state || !code || c.req.query('state') !== state || (provider.pkce && !verifier)) {
      return c.redirect(home('error'));
    }
    let identity: Identity;
    try {
      identity = await provider.identify(code, verifier);
    } catch (error) {
      console.error('Sign-in failed:', error);
      return c.redirect(home('error'));
    }
    if (!identity.allowKeys.some((k) => config.allowlist.has(k.toLowerCase()))) {
      return c.redirect(home('refused'));
    }
    startSession(c, upsertUser(db, identity, Date.now()));
    return c.redirect(home('ok'));
  });
}

/**
 * Refuses state-changing API requests from other sites. SameSite=Lax already
 * keeps the session cookie off cross-site POSTs; this is a second check.
 */
export function sameOriginWrites(publicUrl: string) {
  const allowed = new URL(publicUrl).origin;
  return async (c: Context, next: () => Promise<void>) => {
    const method = c.req.method;
    if (method !== 'GET' && method !== 'HEAD') {
      const origin = c.req.header('origin');
      if (origin && origin !== allowed && origin !== new URL(c.req.url).origin) {
        return c.json({ error: 'bad_origin' }, 403);
      }
    }
    await next();
  };
}
