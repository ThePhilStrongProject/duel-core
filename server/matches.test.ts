import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_OPEN_INVITES, type MatchSummary } from './matches.ts';
import { PUBLIC, type TestServer, testServer } from './testing.ts';

let s: TestServer;
let alice: string;
let bob: string;
let carol: string;

beforeEach(async () => {
  s = testServer();
  alice = await s.signIn('Alice');
  bob = await s.signIn('Bob');
  carol = await s.signIn('Carol');
});

afterEach(() => s.close());

async function create(cookie: string): Promise<MatchSummary> {
  const res = await s.as(cookie, '/api/matches', { method: 'POST' });
  expect(res.status).toBe(201);
  return (await res.json()) as MatchSummary;
}

const tokenOf = (m: MatchSummary) => new URL(m.inviteUrl ?? '').searchParams.get('invite') ?? '';

describe('matches and invites', () => {
  it('needs a signed-in player', async () => {
    expect((await s.app.request('/api/matches')).status).toBe(401);
    expect((await s.app.request(`${PUBLIC}/api/matches`, { method: 'POST' })).status).toBe(401);
  });

  it('creating a match gives an open invite link on the public URL', async () => {
    const m = await create(alice);
    expect(m).toMatchObject({ state: 'invited', mine: true, opponent: null });
    expect(m.inviteUrl).toMatch(new RegExp(`^${PUBLIC}/\\?invite=[A-Za-z0-9_-]{24}$`));
    const list = (await (await s.as(alice, '/api/matches')).json()) as { matches: MatchSummary[] };
    expect(list.matches).toEqual([m]);
  });

  it('done-when: a second player accepts, and both see an active match against each other', async () => {
    const m = await create(alice);
    const token = tokenOf(m);

    const peek = await s.as(bob, `/api/invites/${token}`);
    expect(await peek.json()).toEqual({ from: 'Alice', own: false });

    const accept = await s.as(bob, `/api/invites/${token}/accept`, { method: 'POST' });
    expect(accept.status).toBe(200);
    expect(await accept.json()).toMatchObject({ id: m.id, state: 'active', mine: false, opponent: 'Alice', inviteUrl: null });

    const aliceList = (await (await s.as(alice, '/api/matches')).json()) as { matches: MatchSummary[] };
    expect(aliceList.matches[0]).toMatchObject({ id: m.id, state: 'active', mine: true, opponent: 'Bob', inviteUrl: null });
    const bobList = (await (await s.as(bob, '/api/matches')).json()) as { matches: MatchSummary[] };
    expect(bobList.matches[0]).toMatchObject({ id: m.id, opponent: 'Alice' });
  });

  it('an invite works once', async () => {
    const token = tokenOf(await create(alice));
    expect((await s.as(bob, `/api/invites/${token}/accept`, { method: 'POST' })).status).toBe(200);
    expect((await s.as(carol, `/api/invites/${token}/accept`, { method: 'POST' })).status).toBe(404);
    expect((await s.as(carol, `/api/invites/${token}`)).status).toBe(404);
    const carolList = (await (await s.as(carol, '/api/matches')).json()) as { matches: MatchSummary[] };
    expect(carolList.matches).toEqual([]);
  });

  it('you cannot accept your own invite', async () => {
    const token = tokenOf(await create(alice));
    expect(await (await s.as(alice, `/api/invites/${token}`)).json()).toEqual({ from: 'Alice', own: true });
    expect((await s.as(alice, `/api/invites/${token}/accept`, { method: 'POST' })).status).toBe(400);
  });

  it('accepting needs a signed-in player, but looking at an invite does not', async () => {
    const token = tokenOf(await create(alice));
    expect((await s.app.request(`/api/invites/${token}`)).status).toBe(200);
    expect((await s.app.request(`${PUBLIC}/api/invites/${token}/accept`, { method: 'POST' })).status).toBe(401);
  });

  it('an unknown invite is gone', async () => {
    expect((await s.as(bob, '/api/invites/nope')).status).toBe(404);
    expect((await s.as(bob, '/api/invites/nope/accept', { method: 'POST' })).status).toBe(404);
  });

  it('other players never see your matches', async () => {
    await create(alice);
    const list = (await (await s.as(carol, '/api/matches')).json()) as { matches: MatchSummary[] };
    expect(list.matches).toEqual([]);
  });

  it('the creator can withdraw an open invite, and only that', async () => {
    const m = await create(alice);
    expect((await s.as(bob, `/api/matches/${m.id}`, { method: 'DELETE' })).status).toBe(404);
    expect((await s.as(alice, `/api/matches/${m.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await s.as(bob, `/api/invites/${tokenOf(m)}`)).status).toBe(404);

    const started = await create(alice);
    await s.as(bob, `/api/invites/${tokenOf(started)}/accept`, { method: 'POST' });
    expect((await s.as(alice, `/api/matches/${started.id}`, { method: 'DELETE' })).status).toBe(404);
  });

  it('limits open invites per player', async () => {
    for (let i = 0; i < MAX_OPEN_INVITES; i++) await create(alice);
    expect((await s.as(alice, '/api/matches', { method: 'POST' })).status).toBe(429);
  });

  it('every match gets its own seed', async () => {
    await create(alice);
    await create(alice);
    const seeds = s.db.prepare('SELECT seed FROM matches').all().map((r) => r.seed);
    expect(new Set(seeds).size).toBe(2);
  });
});
