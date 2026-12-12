import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { disassemble, generatePuzzle, levelSequence } from '../src/core/index.ts';
import type { MatchSummary } from './matches.ts';
import { MAX_PROGRAM_CHARS, type MatchView } from './play.ts';
import { type TestServer, testServer } from './testing.ts';

let s: TestServer;
let alice: string;
let bob: string;
let carol: string;
let matchId: string;
let seed: string;

beforeEach(async () => {
  s = testServer();
  alice = await s.signIn('Alice');
  bob = await s.signIn('Bob');
  carol = await s.signIn('Carol');
  const m = (await (await s.as(alice, '/api/matches', { method: 'POST' })).json()) as MatchSummary;
  const token = new URL(m.inviteUrl ?? '').searchParams.get('invite') ?? '';
  await s.as(bob, `/api/invites/${token}/accept`, { method: 'POST' });
  matchId = m.id;
  seed = (s.db.prepare('SELECT seed FROM matches WHERE id = ?').get(matchId) as { seed: string }).seed;
});

afterEach(() => s.close());

/** The generator's reference program for a level of this match, as text. */
const reference = (level: number) => disassemble(generatePuzzle({ level, campaignSeed: seed }).reference);
/** The same program behind a pointless jump: slower, bigger and dearer, so it loses in every mode. */
function worse(level: number): string {
  const text = reference(level);
  const label = /^(\w+):/.exec(text)?.[1];
  return label ? `      JMP ${label}\n${text}` : `      JMP pad\npad: ${text.trimStart()}`;
}

const view = async (cookie: string) => (await (await s.as(cookie, `/api/matches/${matchId}`)).json()) as MatchView;
const lock = (cookie: string, level: number, program: unknown) =>
  s.as(cookie, `/api/matches/${matchId}/levels/0/${level}/lock`, { method: 'POST', body: { program } });

describe('the match view', () => {
  it('starts at level 1 for both, with each level drawn a mode', async () => {
    const v = await view(alice);
    expect(v).toMatchObject({ state: 'active', seed, you: 'Alice', rival: 'Bob', next: { tier: 0, level: 1 } });
    expect(v.levels.map((l) => l.level)).toEqual(levelSequence(0));
    expect(v.levels.every((l) => ['race', 'golf', 'budget'].includes(l.mode))).toBe(true);
    expect(v.levels.at(-1)?.points).toBe(2);
    expect((await view(bob)).levels.map((l) => l.mode)).toEqual(v.levels.map((l) => l.mode));
  });

  it('is private to the two players', async () => {
    expect((await s.as(carol, `/api/matches/${matchId}`)).status).toBe(404);
    expect((await lock(carol, 1, reference(1))).status).toBe(404);
  });
});

describe('locking in', () => {
  it('records a passing program and moves you on', async () => {
    const res = await lock(alice, 1, reference(1));
    expect(res.status).toBe(200);
    const v = (await res.json()) as MatchView;
    expect(v.levels[0]?.you).toMatchObject({ locked: true, program: reference(1) });
    expect(v.levels[0]?.you.metrics?.testCount).toBe(21);
    expect(v.next).toEqual({ tier: 0, level: 2 });
  });

  it('refuses a failing program and records nothing', async () => {
    const res = await lock(alice, 1, 'OUT 7');
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ pass: false, error: 'failed', testIndex: 0 });
    expect((await view(alice)).levels[0]?.you.locked).toBe(false);
  });

  it('refuses text that does not assemble, an empty program and junk bodies', async () => {
    expect(await (await lock(alice, 1, 'FROB A')).json()).toMatchObject({ error: 'assemble' });
    expect(await (await lock(alice, 1, '')).json()).toMatchObject({ error: 'assemble' });
    expect((await lock(alice, 1, 42)).status).toBe(400);
    expect((await lock(alice, 1, 'x'.repeat(MAX_PROGRAM_CHARS + 1))).status).toBe(400);
    const raw = await s.as(alice, `/api/matches/${matchId}/levels/0/1/lock`, { method: 'POST' });
    expect(raw.status).toBe(400);
  });

  it('a program that passes another match is checked against this one', async () => {
    const other = disassemble(generatePuzzle({ level: 2, campaignSeed: `${seed}-other` }).reference);
    await lock(alice, 1, reference(1));
    const res = await lock(alice, 2, other);
    // Different maps on a different seed: it may pass only by coincidence, so allow either, but never record a failure.
    if (res.status === 422) expect((await view(alice)).levels[1]?.you.locked).toBe(false);
    else expect(res.status).toBe(200);
  });

  it('levels lock in order, once each', async () => {
    expect(await (await lock(alice, 2, reference(2))).json()).toEqual({ error: 'out_of_order' });
    expect((await lock(alice, 1, reference(1))).status).toBe(200);
    expect(await (await lock(alice, 1, reference(1))).json()).toEqual({ error: 'already_locked' });
    expect((await s.as(alice, `/api/matches/${matchId}/levels/0/99/lock`, { method: 'POST', body: { program: 'x' } })).status).toBe(404);
    expect((await s.as(alice, `/api/matches/${matchId}/levels/1/1/lock`, { method: 'POST', body: { program: 'x' } })).status).toBe(404);
  });

  it('a match that has not started cannot be played', async () => {
    const m = (await (await s.as(alice, '/api/matches', { method: 'POST' })).json()) as MatchSummary;
    const res = await s.as(alice, `/api/matches/${m.id}/levels/0/1/lock`, { method: 'POST', body: { program: 'x' } });
    expect(res.status).toBe(409);
  });
});

describe('the reveal', () => {
  it('shows only that the rival has locked in, until you have too', async () => {
    await lock(alice, 1, reference(1));
    const bobSees = (await view(bob)).levels[0];
    expect(bobSees?.rival).toEqual({ locked: true, metrics: null, program: null });
    expect(bobSees?.outcome).toBeNull();
    expect((await view(bob)).score).toEqual({ you: 0, rival: 0 });

    await lock(bob, 1, worse(1));
    const aliceSees = (await view(alice)).levels[0];
    expect(aliceSees?.rival.program).toMatch(/^\s*JMP \w+/);
    expect(aliceSees?.rival.metrics?.size).toBe((aliceSees?.you.metrics?.size ?? 0) + 1);
    expect(aliceSees?.outcome).toBe('you');
    expect((await view(bob)).levels[0]?.outcome).toBe('rival');
    expect((await view(alice)).score).toEqual({ you: 2, rival: 0 });
    expect((await view(bob)).score).toEqual({ you: 0, rival: 2 });
  });

  it('done-when: two players play the whole tier and the match finishes', async () => {
    for (const level of levelSequence(0)) {
      expect((await lock(alice, level, reference(level))).status).toBe(200);
      expect((await lock(bob, level, level === 9 ? worse(level) : reference(level))).status).toBe(200);
    }
    const v = await view(alice);
    expect(v.state).toBe('finished');
    expect(v.next).toBeNull();
    // Eight draws (1 point each, so half each) and Alice wins the 2-point certification.
    expect(v.score).toEqual({ you: 8 + 4, rival: 8 });
    expect(v.levels.slice(0, 8).every((l) => l.outcome === 'draw')).toBe(true);
    expect((await lock(alice, 1, reference(1))).status).toBe(409);
    expect(v.result).toEqual({ winner: 'you', resigned: null });
    expect((await view(bob)).result).toEqual({ winner: 'rival', resigned: null });
    const list = async (cookie: string) =>
      ((await (await s.as(cookie, '/api/matches')).json()) as { matches: MatchSummary[] }).matches[0]?.result;
    expect(await list(alice)).toBe('won');
    expect(await list(bob)).toBe('lost');
  });

  it('a level-for-level tie is a drawn match', async () => {
    for (const level of levelSequence(0)) {
      await lock(alice, level, reference(level));
      await lock(bob, level, reference(level));
    }
    expect((await view(alice)).result).toEqual({ winner: 'draw', resigned: null });
    const summary = ((await (await s.as(bob, '/api/matches')).json()) as { matches: MatchSummary[] }).matches[0];
    expect(summary?.result).toBe('draw');
  });
});

describe('resigning', () => {
  it('ends the match at once and the rival wins', async () => {
    await lock(alice, 1, reference(1));
    const res = await s.as(alice, `/api/matches/${matchId}/resign`, { method: 'POST' });
    expect(res.status).toBe(200);
    const v = (await res.json()) as MatchView;
    expect(v).toMatchObject({ state: 'finished', next: null, result: { winner: 'rival', resigned: 'you' } });
    expect((await view(bob)).result).toEqual({ winner: 'you', resigned: 'rival' });
    // Nothing more can be played or resigned.
    expect((await lock(bob, 1, reference(1))).status).toBe(409);
    expect((await s.as(bob, `/api/matches/${matchId}/resign`, { method: 'POST' })).status).toBe(409);
  });

  it('only a player can resign, and only a started match', async () => {
    expect((await s.as(carol, `/api/matches/${matchId}/resign`, { method: 'POST' })).status).toBe(404);
    const m = (await (await s.as(alice, '/api/matches', { method: 'POST' })).json()) as MatchSummary;
    expect((await s.as(alice, `/api/matches/${m.id}/resign`, { method: 'POST' })).status).toBe(409);
  });
});
