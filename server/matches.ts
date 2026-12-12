/**
 * Matches and invitations (docs/PLAN.md, Phase 2, P5). A player creates a
 * match and gets a one-time invite link; the first other signed-in player to
 * accept it becomes the opponent and the match starts.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { Context, Hono } from 'hono';
import { type AuthConfig, type User, currentUser } from './auth.ts';
import type { Database } from './db.ts';

export type MatchState = 'invited' | 'active' | 'finished';

export interface MatchSummary {
  id: string;
  state: MatchState;
  /** True when the signed-in player created it. */
  mine: boolean;
  /** The other player's name, or null while the invite is open. */
  opponent: string | null;
  /** Only for your own open invite, so you can copy it again. */
  inviteUrl: string | null;
  createdAt: number;
  /** How a finished match went for you. */
  result: 'won' | 'lost' | 'draw' | null;
}

export interface MatchRow {
  id: string;
  seed: string;
  created_by: string;
  opponent: string | null;
  state: MatchState;
  invite_token: string | null;
  created_at: number;
  finished_at: number | null;
  winner: string | null;
  resigned_by: string | null;
  creator_name: string;
  opponent_name: string | null;
}

/** How many open invites one player may have at once, so a stuck client cannot fill the database. */
export const MAX_OPEN_INVITES = 20;

const MATCH_SELECT = `
  SELECT m.*, c.display_name AS creator_name, o.display_name AS opponent_name
  FROM matches m
  JOIN users c ON c.id = m.created_by
  LEFT JOIN users o ON o.id = m.opponent`;

/** A fresh, unguessable match seed: 72 bits as 12 base64url characters. */
export const newMatchSeed = () => randomBytes(9).toString('base64url');

const inviteUrl = (publicUrl: string, token: string) => `${publicUrl}/?invite=${token}`;

export function getMatchRow(db: Database, id: string): MatchRow | undefined {
  return db.prepare(`${MATCH_SELECT} WHERE m.id = ?`).get(id) as MatchRow | undefined;
}

function summary(row: MatchRow, me: string, publicUrl: string): MatchSummary {
  const mine = row.created_by === me;
  return {
    id: row.id,
    state: row.state,
    mine,
    opponent: mine ? row.opponent_name : row.creator_name,
    inviteUrl: mine && row.state === 'invited' && row.invite_token ? inviteUrl(publicUrl, row.invite_token) : null,
    createdAt: row.created_at,
    result: row.state !== 'finished' ? null : row.winner === null ? 'draw' : row.winner === me ? 'won' : 'lost',
  };
}

/** The signed-in player, or a 401 response to return. */
export function requireUser(c: Context, db: Database): User | Response {
  return currentUser(c, db) ?? c.json({ error: 'signed_out' }, 401);
}

export function registerMatches(app: Hono, db: Database, config: Pick<AuthConfig, 'publicUrl'>): void {
  app.get('/api/matches', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const rows = db
      .prepare(`${MATCH_SELECT} WHERE m.created_by = ? OR m.opponent = ? ORDER BY m.created_at DESC`)
      .all(me.id, me.id) as unknown as MatchRow[];
    return c.json({ matches: rows.map((r) => summary(r, me.id, config.publicUrl)) });
  });

  app.post('/api/matches', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const open = db
      .prepare("SELECT COUNT(*) AS n FROM matches WHERE created_by = ? AND state = 'invited'")
      .get(me.id) as { n: number };
    if (open.n >= MAX_OPEN_INVITES) return c.json({ error: 'too_many_invites' }, 429);
    const id = randomUUID();
    const token = randomBytes(18).toString('base64url');
    db.prepare(
      "INSERT INTO matches (id, seed, created_by, opponent, state, invite_token, created_at) VALUES (?, ?, ?, NULL, 'invited', ?, ?)",
    ).run(id, newMatchSeed(), me.id, token, Date.now());
    const row = getMatchRow(db, id) as MatchRow;
    return c.json(summary(row, me.id, config.publicUrl), 201);
  });

  /** What an invite is, for the accept screen. Open to anyone holding the link. */
  app.get('/api/invites/:token', (c) => {
    const row = db.prepare(`${MATCH_SELECT} WHERE m.invite_token = ?`).get(c.req.param('token')) as MatchRow | undefined;
    if (!row || row.state !== 'invited') return c.json({ error: 'invite_gone' }, 404);
    const me = currentUser(c, db);
    return c.json({ from: row.creator_name, own: me?.id === row.created_by });
  });

  app.post('/api/invites/:token/accept', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const row = db.prepare('SELECT id, created_by, state FROM matches WHERE invite_token = ?').get(c.req.param('token')) as
      | { id: string; created_by: string; state: MatchState }
      | undefined;
    if (!row || row.state !== 'invited') return c.json({ error: 'invite_gone' }, 404);
    if (row.created_by === me.id) return c.json({ error: 'own_invite' }, 400);
    // The state check in the UPDATE makes two simultaneous accepts safe: only one changes a row.
    const changed = db
      .prepare("UPDATE matches SET opponent = ?, state = 'active', invite_token = NULL WHERE id = ? AND state = 'invited'")
      .run(me.id, row.id);
    if (Number(changed.changes) !== 1) return c.json({ error: 'invite_gone' }, 404);
    return c.json(summary(getMatchRow(db, row.id) as MatchRow, me.id, config.publicUrl));
  });

  /** Withdraw your own open invite. */
  app.delete('/api/matches/:id', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const changed = db
      .prepare("DELETE FROM matches WHERE id = ? AND created_by = ? AND state = 'invited'")
      .run(c.req.param('id'), me.id);
    return Number(changed.changes) === 1 ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404);
  });
}
