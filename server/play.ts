/**
 * Playing a match (docs/PLAN.md, Phase 2, P6): the match as one player sees
 * it, and locking in a program. The server re-runs every program from the
 * match seed before recording it, and reveals a rival's result for a level
 * only once both players have locked that level in.
 *
 * Verification runs inline: the cycle cap bounds a run (21 tests to the cap
 * take about 100 ms), and each player locks in each level only once.
 */
import type { Hono } from 'hono';
import {
  type Metrics,
  type Mode,
  type Outcome,
  assemble,
  compareResults,
  disassemble,
  generatePuzzle,
  levelMode,
  levelPoints,
  levelSequence,
  matchScore,
  runTests,
  metrics as measure,
  validateProgram,
} from '../src/core/index.ts';
import type { Failure } from '../src/core/score.ts';
import type { Database } from './db.ts';
import { type MatchState, getMatchRow, requireUser } from './matches.ts';

/** The only tier that exists in Phase 2. */
export const TIERS = [0] as const;

/** Longest program text accepted, in characters. Far beyond any real tier 0 program. */
export const MAX_PROGRAM_CHARS = 20_000;

export interface PlayerLevel {
  locked: boolean;
  /** Your own once locked; the rival's only once both are locked. */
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
  /** Set once both have locked in. */
  outcome: 'you' | 'rival' | 'draw' | null;
}

export interface MatchView {
  id: string;
  state: MatchState;
  seed: string;
  you: string;
  rival: string | null;
  levels: LevelView[];
  /** Points from revealed levels, in halves (integers). */
  score: { you: number; rival: number };
  /** Your next level to play, or null once you have locked in every level (or the match is over). */
  next: { tier: number; level: number } | null;
  /** Set once the match is finished. */
  result: { winner: 'you' | 'rival' | 'draw'; resigned: 'you' | 'rival' | null } | null;
}

interface SubmissionRow {
  user_id: string;
  tier: number;
  level: number;
  program: string;
  total_cycles: number;
  test_count: number;
  size: number;
  cost: number;
}

const toMetrics = (r: SubmissionRow): Metrics => ({
  cycles: r.total_cycles / r.test_count,
  totalCycles: r.total_cycles,
  testCount: r.test_count,
  size: r.size,
  cost: r.cost,
});

const NOT_LOCKED: PlayerLevel = { locked: false, metrics: null, program: null };

/** Every level of the match, in play order. */
export function matchLevels(): { tier: number; level: number }[] {
  return TIERS.flatMap((tier) => levelSequence(tier).map((level) => ({ tier, level })));
}

/** The match as player `me` sees it. */
export function matchView(db: Database, matchId: string, me: string): MatchView | null {
  const row = getMatchRow(db, matchId);
  if (!row || (row.created_by !== me && row.opponent !== me)) return null;
  const rivalId = row.created_by === me ? row.opponent : row.created_by;
  const subs = db
    .prepare('SELECT user_id, tier, level, program, total_cycles, test_count, size, cost FROM submissions WHERE match_id = ?')
    .all(matchId) as unknown as SubmissionRow[];
  const find = (user: string | null, tier: number, level: number) =>
    subs.find((s) => s.user_id === user && s.tier === tier && s.level === level);

  const results: { tier: number; level: number; outcome: Outcome }[] = [];
  const levels = matchLevels().map(({ tier, level }): LevelView => {
    const mode = levelMode(row.seed, tier, level);
    const mine = find(me, tier, level);
    const theirs = find(rivalId, tier, level);
    const you: PlayerLevel = mine ? { locked: true, metrics: toMetrics(mine), program: mine.program } : NOT_LOCKED;
    let rival: PlayerLevel = theirs ? { locked: true, metrics: null, program: null } : NOT_LOCKED;
    let outcome: LevelView['outcome'] = null;
    if (mine && theirs) {
      rival = { locked: true, metrics: toMetrics(theirs), program: theirs.program };
      const o = compareResults(mode, toMetrics(mine), toMetrics(theirs));
      results.push({ tier, level, outcome: o });
      outcome = o === 'a' ? 'you' : o === 'b' ? 'rival' : 'draw';
    }
    return { tier, level, mode, points: levelPoints(tier, level), you, rival, outcome };
  });

  const score = matchScore(results);
  const next = row.state === 'active' ? levels.find((l) => !l.you.locked) : undefined;
  const side = (user: string | null) => (user === null ? null : user === me ? ('you' as const) : ('rival' as const));
  return {
    id: row.id,
    state: row.state,
    seed: row.seed,
    you: row.created_by === me ? row.creator_name : (row.opponent_name ?? ''),
    rival: row.created_by === me ? row.opponent_name : row.creator_name,
    levels,
    score: { you: score.aHalfPoints, rival: score.bHalfPoints },
    next: next ? { tier: next.tier, level: next.level } : null,
    result:
      row.state === 'finished' ? { winner: side(row.winner) ?? 'draw', resigned: side(row.resigned_by) } : null,
  };
}

function rivalOf(db: Database, matchId: string, me: string): string | null {
  const row = getMatchRow(db, matchId);
  if (!row) return null;
  return row.created_by === me ? row.opponent : row.created_by;
}

export type Verification =
  | { pass: true; metrics: Metrics; program: string }
  | { pass: false; error: 'assemble'; message: string }
  | { pass: false; error: 'failed'; testIndex: number; failure: Failure };

/** Assembles the text and runs every test of the level generated from the match seed. */
export function verify(seed: string, level: number, text: string): Verification {
  const assembled = assemble(text);
  if ('errors' in assembled) {
    const first = assembled.errors[0];
    return { pass: false, error: 'assemble', message: first ? `Line ${first.line}: ${first.message}` : 'Does not assemble' };
  }
  const program = assembled.program;
  const invalid = validateProgram(program, 0)[0];
  if (invalid) return { pass: false, error: 'assemble', message: invalid.message };
  if (program.instructions.length === 0) return { pass: false, error: 'assemble', message: 'The program is empty' };
  const puzzle = generatePuzzle({ level, campaignSeed: seed });
  const result = runTests(program, [puzzle.example, ...puzzle.hidden]);
  if (!result.pass) return { pass: false, error: 'failed', testIndex: result.testIndex, failure: result.failure };
  return { pass: true, metrics: measure(program, result.cycles), program: disassemble(program) };
}

export function registerPlay(app: Hono, db: Database): void {
  app.get('/api/matches/:id', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const view = matchView(db, c.req.param('id'), me.id);
    return view ? c.json(view) : c.json({ error: 'not_found' }, 404);
  });

  app.post('/api/matches/:id/levels/:tier/:level/lock', async (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const id = c.req.param('id');
    const view = matchView(db, id, me.id);
    if (!view) return c.json({ error: 'not_found' }, 404);
    if (view.state !== 'active') return c.json({ error: 'not_active' }, 409);

    const tier = Number(c.req.param('tier'));
    const level = Number(c.req.param('level'));
    const target = view.levels.find((l) => l.tier === tier && l.level === level);
    if (!target) return c.json({ error: 'not_found' }, 404);
    if (target.you.locked) return c.json({ error: 'already_locked' }, 409);
    if (view.next?.tier !== tier || view.next.level !== level) return c.json({ error: 'out_of_order' }, 409);

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'bad_request' }, 400);
    }
    const text = body && typeof body === 'object' && 'program' in body ? body.program : null;
    if (typeof text !== 'string' || text.length > MAX_PROGRAM_CHARS) return c.json({ error: 'bad_request' }, 400);

    const seed = view.seed;
    const checked = verify(seed, level, text);
    if (!checked.pass) return c.json(checked, 422);

    const m = checked.metrics;
    try {
      db.prepare(
        `INSERT INTO submissions (match_id, user_id, tier, level, mode, program, total_cycles, test_count, size, cost, locked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, me.id, tier, level, target.mode, checked.program, m.totalCycles, m.testCount, m.size, m.cost, Date.now());
    } catch {
      // A second lock-in racing the first hits the primary key.
      return c.json({ error: 'already_locked' }, 409);
    }

    // When both players have locked in every level, the match is over: the higher score wins.
    const after = matchView(db, id, me.id) as MatchView;
    if (after.levels.every((l) => l.you.locked && l.rival.locked)) {
      const rivalId = rivalOf(db, id, me.id);
      const winner = after.score.you > after.score.rival ? me.id : after.score.you < after.score.rival ? rivalId : null;
      db.prepare("UPDATE matches SET state = 'finished', finished_at = ?, winner = ? WHERE id = ? AND state = 'active'").run(
        Date.now(),
        winner,
        id,
      );
      return c.json(matchView(db, id, me.id));
    }
    return c.json(after);
  });

  /** Resigning ends an active match at once, and the rival wins. */
  app.post('/api/matches/:id/resign', (c) => {
    const me = requireUser(c, db);
    if (me instanceof Response) return me;
    const id = c.req.param('id');
    const view = matchView(db, id, me.id);
    if (!view) return c.json({ error: 'not_found' }, 404);
    if (view.state !== 'active') return c.json({ error: 'not_active' }, 409);
    db.prepare(
      "UPDATE matches SET state = 'finished', finished_at = ?, winner = ?, resigned_by = ? WHERE id = ? AND state = 'active'",
    ).run(Date.now(), rivalOf(db, id, me.id), me.id, id);
    return c.json(matchView(db, id, me.id));
  });
}
