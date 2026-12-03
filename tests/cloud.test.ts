/**
 * Automatic sync through Homestead: two devices (two localStorages) against an
 * in-memory server that follows Homestead's rules (newer updatedAt wins, a
 * sequence cursor for pulls, 404 /api/me where Homestead isn't there).
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { cloudSync, isSnapshot, resetCloud, rewindCloud } from '../src/speedrun/cloud';
import * as p from '../src/speedrun/progress';

type Rec = { store: string; id: string; updatedAt: string; deleted?: boolean; body?: unknown; seq: number };

function homestead(opts: { me?: 'json' | 'missing' | 'login' } = {}) {
  const rows = new Map<string, Rec>();
  let seq = 0;
  let down = false;
  const calls: string[] = [];
  const fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    if (down) throw new TypeError('Failed to fetch');
    const method = init.method ?? 'GET';
    calls.push(`${method} ${url}`);
    if (opts.me === 'login') return new Response(null, { status: 302, headers: { location: 'https://x.cloudflareaccess.com/' } });
    if (url === '/api/me') {
      return opts.me === 'missing'
        ? new Response('<!doctype html>404', { status: 404, headers: { 'content-type': 'text/html' } })
        : Response.json({ role: 'owner' });
    }
    const u = new URL(url, 'https://trainer.example');
    if (u.pathname !== '/api/sync/trainer') return new Response('no', { status: 404 });
    if (method === 'POST') {
      const { records } = JSON.parse(String(init.body)) as { records: Omit<Rec, 'seq'>[] };
      for (const r of records) {
        const k = `${r.store}/${r.id}`;
        const have = rows.get(k);
        if (!have || r.updatedAt > have.updatedAt) rows.set(k, { ...JSON.parse(JSON.stringify(r)), seq: ++seq });
      }
      return Response.json({ applied: records.length, stale: [] });
    }
    const since = Number(u.searchParams.get('since') ?? 0);
    const page = [...rows.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq);
    return Response.json({ records: page, cursor: page.at(-1)?.seq ?? since, more: false });
  };
  return { fetch: fetch as typeof globalThis.fetch, rows, calls, setDown: (d: boolean) => (down = d) };
}

/** A device is its own localStorage; switching devices swaps it in. */
function device() {
  const store = new Map<string, string>();
  return {
    store,
    use() {
      (globalThis as { localStorage?: unknown }).localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      };
      resetCloud();
    },
  };
}

const NOW = Date.UTC(2026, 11, 3, 12);
let clock = NOW;
const now = () => clock;

const state = () => ({ lessons: p.allLessonRecords(), cards: p.allCards().sort((a, b) => a.index - b.index), xp: p.allXp(), sprint: p.getSprintBest() });

beforeEach(() => {
  clock = NOW;
});

describe('cloud sync', () => {
  it('brings two devices to the same progress, each writing only its own record', async () => {
    const hs = homestead();
    const phone = device();
    const laptop = device();

    phone.use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    p.recordAnswer('a1-01', 0, true, 'lesson', NOW);
    p.addXp(30, NOW);
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ status: 'synced', pushed: true, devices: 0 });

    laptop.use();
    clock += 60_000;
    p.recordLesson('a1-02', 90_000, 1, clock);
    p.recordAnswer('a1-02', 3, false, 'lesson', clock);
    p.recordSprint(12);
    const r = await cloudSync({ fetch: hs.fetch, now });
    expect(r).toMatchObject({ status: 'synced', devices: 1, lessons: 1, cards: 1, pushed: true });

    phone.use();
    clock += 60_000;
    await cloudSync({ fetch: hs.fetch, now });
    const onPhone = state();
    laptop.use();
    await cloudSync({ fetch: hs.fetch, now });
    expect(state()).toEqual(onPhone);
    expect(Object.keys(onPhone.lessons).sort()).toEqual(['a1-01', 'a1-02']);
    expect(onPhone.sprint).toBe(12);

    // One record per device, nothing else.
    expect([...hs.rows.keys()].every((k) => k.startsWith('progress/'))).toBe(true);
    expect(hs.rows.size).toBe(2);
  });

  it('pushes only when progress changed', async () => {
    const hs = homestead();
    device().use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ pushed: true });
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ pushed: false });
    expect(hs.calls.filter((c) => c.startsWith('POST'))).toHaveLength(1);
    p.recordAnswer('a1-01', 1, true, 'lesson', NOW);
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ pushed: true });
  });

  it('a newer push wins even if the clock went back', async () => {
    const hs = homestead();
    device().use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    await cloudSync({ fetch: hs.fetch, now });
    clock = NOW - 3_600_000;
    p.recordLesson('a1-01', 50_000, 1, clock);
    await cloudSync({ fetch: hs.fetch, now });
    const row = [...hs.rows.values()][0]!;
    expect((row.body as { lessons: Record<string, { bestMs: number }> }).lessons['a1-01']!.bestMs).toBe(50_000);
  });

  it('stays off where Homestead is not there, and touches nothing', async () => {
    const hs = homestead({ me: 'missing' });
    device().use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    expect(await cloudSync({ fetch: hs.fetch, now })).toEqual({ status: 'off' });
    expect(await cloudSync({ fetch: hs.fetch, now })).toEqual({ status: 'off' });
    expect(hs.calls).toEqual(['GET /api/me']);
  });

  it('reports offline and signed out without losing anything', async () => {
    const hs = homestead();
    device().use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    hs.setDown(true);
    expect(await cloudSync({ fetch: hs.fetch, now })).toEqual({ status: 'offline' });
    hs.setDown(false);
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ status: 'synced', pushed: true });

    const login = homestead({ me: 'login' });
    device().use();
    expect(await cloudSync({ fetch: login.fetch, now })).toEqual({ status: 'signed-out' });
  });

  it('skips a damaged snapshot instead of merging half of it', async () => {
    const hs = homestead();
    hs.rows.set('progress/bad', { store: 'progress', id: 'bad', updatedAt: new Date(NOW).toISOString(), body: { lessons: { x: { bestMs: 'fast' } }, cards: [] }, seq: 1 });
    device().use();
    expect(await cloudSync({ fetch: hs.fetch, now })).toMatchObject({ status: 'synced', devices: 0 });
    expect(p.allLessonRecords()).toEqual({});
    expect(isSnapshot({ lessons: {}, cards: [] })).toBe(true);
    expect(isSnapshot({ lessons: {}, cards: [{ lessonId: 1 }] })).toBe(false);
  });

  it('after a restore, the other devices merge back in; a reset device does not get its own old copy back', async () => {
    const hs = homestead();
    const phone = device();
    const laptop = device();
    phone.use();
    p.recordLesson('a1-01', 60_000, 0.9, NOW);
    await cloudSync({ fetch: hs.fetch, now });
    laptop.use();
    p.recordLesson('a1-02', 60_000, 0.9, NOW);
    await cloudSync({ fetch: hs.fetch, now });

    // Restore an old backup on the laptop: only the phone's progress comes back.
    const backup = JSON.stringify({ kind: 'catalan-speedrun-progress', version: 1, data: { lessons: { 'a1-03': { bestMs: 1, bestScore: 1, runs: 1 } }, cards: {} } });
    p.importProgress(backup);
    rewindCloud();
    await cloudSync({ fetch: hs.fetch, now });
    expect(Object.keys(p.allLessonRecords()).sort()).toEqual(['a1-01', 'a1-03']);
  });
});
