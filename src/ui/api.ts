/**
 * The client's side of the multiplayer server (docs/PLAN.md, Phase 2 "API").
 * The server serves the game and `/api` from one origin, so every call is a
 * same-origin fetch that carries the session cookie. Builds hosted without
 * the server (GitHub Pages) find no API and keep multiplayer switched off.
 */

export interface Player {
  id: string;
  provider: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface Providers {
  providers: string[];
  devLogin: boolean;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`${status} ${code}`);
  }
}

/** `/api/…` under the app's base path. */
export const apiUrl = (path: string) => `${import.meta.env.BASE_URL}api/${path.replace(/^\/+/, '')}`;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    credentials: 'same-origin',
    ...init,
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
  });
  const type = res.headers.get('content-type') ?? '';
  const body = type.includes('application/json') ? ((await res.json()) as unknown) : null;
  if (!res.ok || body === null) {
    const code = body && typeof body === 'object' && 'error' in body ? String(body.error) : 'unavailable';
    throw new ApiError(res.status, code);
  }
  return body as T;
}

/** True when the multiplayer server answers. Any failure means it is not there. */
export async function serverOnline(): Promise<boolean> {
  try {
    return (await call<{ ok: boolean }>('health')).ok === true;
  } catch {
    return false;
  }
}

/** The signed-in player, or null when signed out. */
export async function fetchMe(): Promise<Player | null> {
  try {
    return await call<Player>('me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export const fetchProviders = () => call<Providers>('auth/providers');

export const signOut = () => call<{ ok: true }>('auth/signout', { method: 'POST' });

/** Full-page navigation to start a provider's sign-in. */
export const signInUrl = (provider: string) => apiUrl(`auth/${provider}`);

export const devSignInUrl = (name: string) => `${apiUrl('auth/dev')}?name=${encodeURIComponent(name)}`;

export type MatchState = 'invited' | 'active' | 'finished';

/** One of the player's matches, as `GET /api/matches` lists it. */
export interface MatchSummary {
  id: string;
  state: MatchState;
  /** True when this player created it. */
  mine: boolean;
  /** The other player's name, or null while the invite is open. */
  opponent: string | null;
  /** Only for your own open invite. */
  inviteUrl: string | null;
  createdAt: number;
}

export const listMatches = () => call<{ matches: MatchSummary[] }>('matches').then((r) => r.matches);

export const createMatch = () => call<MatchSummary>('matches', { method: 'POST' });

export const withdrawInvite = (id: string) => call<{ ok: true }>(`matches/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const inviteInfo = (token: string) =>
  call<{ from: string; own: boolean }>(`invites/${encodeURIComponent(token)}`);

export const acceptInvite = (token: string) =>
  call<MatchSummary>(`invites/${encodeURIComponent(token)}/accept`, { method: 'POST' });
