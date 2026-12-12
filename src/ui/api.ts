/**
 * The client's side of the multiplayer server (docs/PLAN.md, Phase 2 "API").
 * The server serves the game and `/api` from one origin, so every call is a
 * same-origin fetch that carries the session cookie. Builds hosted without
 * the server (GitHub Pages) find no API and keep multiplayer switched off.
 */

import type { Failure, Metrics, Mode } from '../core/index.ts';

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
    /** The JSON body, when there was one: for a refused lock-in, what went wrong. */
    readonly body: unknown = null,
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
    throw new ApiError(res.status, code, body);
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
  /** How a finished match went for this player. */
  result: 'won' | 'lost' | 'draw' | null;
}

export const listMatches = () => call<{ matches: MatchSummary[] }>('matches').then((r) => r.matches);

export const createMatch = () => call<MatchSummary>('matches', { method: 'POST' });

export const withdrawInvite = (id: string) => call<{ ok: true }>(`matches/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const inviteInfo = (token: string) =>
  call<{ from: string; own: boolean }>(`invites/${encodeURIComponent(token)}`);

export const acceptInvite = (token: string) =>
  call<MatchSummary>(`invites/${encodeURIComponent(token)}/accept`, { method: 'POST' });

/** One player's side of a level. The rival's metrics and program stay null until both have locked in. */
export interface PlayerLevel {
  locked: boolean;
  metrics: Metrics | null;
  program: string | null;
}

export interface LevelView {
  tier: number;
  level: number;
  mode: Mode;
  points: number;
  you: PlayerLevel;
  rival: PlayerLevel;
  outcome: 'you' | 'rival' | 'draw' | null;
}

/** A match as the signed-in player sees it (`GET /api/matches/:id`). */
export interface MatchView {
  id: string;
  state: MatchState;
  seed: string;
  you: string;
  rival: string | null;
  levels: LevelView[];
  /** Points from revealed levels, in halves. */
  score: { you: number; rival: number };
  next: { tier: number; level: number } | null;
  /** Set once the match is finished. */
  result: { winner: 'you' | 'rival' | 'draw'; resigned: 'you' | 'rival' | null } | null;
}

/** Why the server refused a lock-in (status 422). */
export type LockRefusal =
  | { pass: false; error: 'assemble'; message: string }
  | { pass: false; error: 'failed'; testIndex: number; failure: Failure };

export const getMatch = (id: string) => call<MatchView>(`matches/${encodeURIComponent(id)}`);

export const lockIn = (id: string, tier: number, level: number, program: string) =>
  call<MatchView>(`matches/${encodeURIComponent(id)}/levels/${tier}/${level}/lock`, {
    method: 'POST',
    body: JSON.stringify({ program }),
  });

export const resignMatch = (id: string) => call<MatchView>(`matches/${encodeURIComponent(id)}/resign`, { method: 'POST' });
