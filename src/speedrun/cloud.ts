/**
 * Automatic sync through Homestead, when the app is served from it
 * (https://trainer.jimmiller.dev, behind the Access login). Elsewhere
 * (GitHub Pages, localhost) /api/me doesn't exist and this stays off; sync
 * codes, links, export and import keep working everywhere.
 *
 * Each device owns one record, progress/<device id>: a snapshot of what it
 * holds. A sync reads the other devices' snapshots and merges each with
 * mergeProgress, the same newest-answer-wins merge as sync codes, then
 * publishes this device's snapshot. A device only ever writes its own record,
 * so nothing overwrites anything, and the merge doesn't care about order, so
 * every device ends up with the same progress. Preferences stay per device.
 */

import {
  allCards,
  allForms,
  allFormsSeen,
  allLessonRecords,
  allXp,
  getSprintBest,
  mergeProgress,
} from './progress';
import type { SyncPayload } from './sync';

const APP = 'trainer';
const STORE = 'progress';
const DEVICE_KEY = 'sr.cloud.device';
const CURSOR_KEY = 'sr.cloud.cursor';
const PUSHED_KEY = 'sr.cloud.pushed';
/** Homestead's limit is 512 KiB per record; stay clear of it. */
const MAX_SNAPSHOT = 480 * 1024;

export type CloudResult =
  | { status: 'off' }
  | { status: 'offline' }
  | { status: 'signed-out' }
  | { status: 'error'; message: string }
  | { status: 'synced'; lessons: number; cards: number; devices: number; pushed: boolean };

export interface CloudDeps {
  fetch?: typeof fetch;
  /** Homestead's API root; the app's own origin by default. */
  base?: string;
  now?: () => number;
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked: sync starts over next time, which is safe.
  }
}

/** This browser's id; one record on Homestead per device. */
export function deviceId(): string {
  let id = load(DEVICE_KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    save(DEVICE_KEY, id);
  }
  return id;
}

/** What this device holds, in the shape mergeProgress takes. */
export function snapshot(now = Date.now()): SyncPayload {
  return {
    createdAt: now,
    lessons: allLessonRecords(),
    cards: allCards(),
    xp: allXp(),
    sprintBest: getSprintBest(),
    forms: allForms(),
    formsSeen: allFormsSeen(),
  };
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const numbers = (v: unknown) => isObj(v) && Object.values(v).every(isNum);

/** Only well-formed snapshots are merged; anything else is skipped, never half-applied. */
export function isSnapshot(v: unknown): v is SyncPayload {
  if (!isObj(v) || !isObj(v.lessons) || !Array.isArray(v.cards)) return false;
  if (!numbers(v.xp ?? {}) || !numbers(v.forms ?? {}) || !numbers(v.formsSeen ?? {}) || !isNum(v.sprintBest ?? 0)) return false;
  for (const r of Object.values(v.lessons)) {
    if (!isObj(r) || !isNum(r.bestMs) || !isNum(r.bestScore) || !isNum(r.runs) || (r.firstAt !== undefined && !isNum(r.firstAt))) return false;
  }
  return v.cards.every((c) => isObj(c) && typeof c.lessonId === 'string' && isNum(c.index) && isNum(c.step) && isNum(c.due) && isNum(c.lapses));
}

/** Small, stable fingerprint of a snapshot, so an unchanged one isn't pushed again. */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

class SignedOut extends Error {}

/** null when offline. Throws SignedOut when Access wants a login. */
async function call(deps: CloudDeps, path: string, init: RequestInit = {}): Promise<Response | null> {
  const http = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let res: Response;
  try {
    res = await http(`${deps.base ?? '/api'}${path}`, { credentials: 'same-origin', redirect: 'manual', cache: 'no-store', ...init });
  } catch {
    return null;
  }
  if (res.type === 'opaqueredirect' || res.status === 401 || (res.status >= 300 && res.status < 400)) throw new SignedOut();
  return res;
}

/**
 * Reads every other device's progress again at the next sync. After a restore
 * or reset only this device's copy changes; the others merge back in.
 */
export function rewindCloud(): void {
  try {
    localStorage.removeItem(CURSOR_KEY);
  } catch {
    // Nothing stored.
  }
}

let available: boolean | null = null;

/** For tests: forget whether Homestead was found. */
export function resetCloud(): void {
  available = null;
}

/** Pulls the other devices' progress, merges it, then publishes this device's. */
export async function cloudSync(deps: CloudDeps = {}): Promise<CloudResult> {
  const now = deps.now ?? Date.now;
  try {
    if (available === null) {
      const me = await call(deps, '/me');
      if (!me) return { status: 'offline' };
      const type = me.headers.get('content-type') ?? '';
      available = me.ok && type.includes('application/json');
    }
    if (!available) return { status: 'off' };

    const device = deviceId();
    let lessons = 0;
    let cards = 0;
    const devices = new Set<string>();
    let cursor = Number(load(CURSOR_KEY) ?? 0) || 0;
    for (;;) {
      const res = await call(deps, `/sync/${APP}?since=${cursor}`);
      if (!res) return { status: 'offline' };
      if (!res.ok) return { status: 'error', message: `Homestead answered ${res.status}.` };
      const page = (await res.json()) as { records: { store: string; id: string; deleted?: boolean; body?: unknown }[]; cursor: number; more: boolean };
      for (const r of page.records) {
        if (r.store !== STORE || r.id === device || r.deleted || !isSnapshot(r.body)) continue;
        const got = mergeProgress(r.body);
        lessons += got.lessons;
        cards += got.cards;
        devices.add(r.id);
      }
      cursor = page.cursor;
      save(CURSOR_KEY, String(cursor));
      if (!page.more) break;
    }

    const { createdAt: _at, ...body } = snapshot(now());
    const text = JSON.stringify(body);
    const mark = fingerprint(text);
    let pushed = false;
    if (load(PUSHED_KEY)?.split('|')[0] !== mark) {
      if (text.length > MAX_SNAPSHOT) return { status: 'error', message: 'Progress is too large to sync; export a backup instead.' };
      // Later than anything this device pushed before, even if the clock went back.
      const before = Number(load(PUSHED_KEY)?.split('|')[1] ?? 0) || 0;
      const at = Math.max(now(), before + 1);
      const res = await call(deps, `/sync/${APP}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ records: [{ store: STORE, id: device, updatedAt: new Date(at).toISOString(), body: { ...body, createdAt: at } }] }),
      });
      if (!res) return { status: 'offline' };
      if (!res.ok) return { status: 'error', message: `Homestead answered ${res.status}.` };
      save(PUSHED_KEY, `${mark}|${at}`);
      pushed = true;
    }
    return { status: 'synced', lessons, cards, devices: devices.size, pushed };
  } catch (err) {
    if (err instanceof SignedOut) return { status: 'signed-out' };
    return { status: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}
