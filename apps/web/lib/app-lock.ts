/**
 * The app lock of the download version (ADR 0064): a 6-digit PIN or a password asked every time the
 * app opens, and again after 15 idle minutes. Only hashes are kept, on this device.
 *
 * It keeps a room-mate out of the app. It doesn't encrypt the plan: someone who can open the
 * browser's developer tools on this laptop can still read it. The screens say so.
 */
import { useSyncExternalStore } from 'react';
import { checkPassword, hashPassword, type PasswordHash } from './password';

export type LockKind = 'pin' | 'password';

interface LockState {
  readonly lock?: { readonly kind: LockKind; readonly secret: PasswordHash; readonly rescue: PasswordHash };
  /** Said "not now" at the first opening: don't ask again. */
  readonly skipped?: boolean;
  /** Wrong tries in a row, and until when to wait (ms). Kept across restarts. */
  readonly wrong?: number;
  readonly waitUntil?: number;
}

export interface LockView {
  readonly kind: LockKind | null;
  /** Show the app? True with no lock once the student has decided. */
  readonly open: boolean;
  /** First opening: ask whether to set a lock. */
  readonly ask: boolean;
}

const KEY = 'kyakaru:lock';
const OPEN_KEY = 'kk:unlocked';
export const IDLE_MS = 15 * 60_000;
const TRIES = 5;
const WAIT_MS = 30_000;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): LockState {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return typeof v === 'object' && v !== null ? (v as LockState) : {};
  } catch {
    return {};
  }
}
/** Throws if storage is full or blocked: a lock that wasn't saved must not look saved. */
function write(s: LockState): void {
  localStorage.setItem(KEY, JSON.stringify(s));
  emit();
}

/** Last time this tab was used while unlocked; closing the app forgets it. */
function lastUse(): number {
  return Number(sessionStorage.getItem(OPEN_KEY) ?? 0);
}
function isFresh(now: number): boolean {
  const t = lastUse();
  return t > 0 && now - t >= 0 && now - t < IDLE_MS;
}

function view(): LockView {
  const s = read();
  return s.lock ? { kind: s.lock.kind, open: isFresh(Date.now()), ask: false } : { kind: null, open: !!s.skipped, ask: !s.skipped };
}

let last: LockView = { kind: null, open: false, ask: false };
const CLOSED = last;
function snapshot(): LockView {
  const v = view();
  if (v.kind !== last.kind || v.open !== last.open || v.ask !== last.ask) last = v;
  return last;
}
function subscribe(l: () => void): () => void {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', l);
  };
}
/** Closed until the browser has checked, so nothing personal flashes first. */
export function useLock(): LockView {
  return useSyncExternalStore(subscribe, snapshot, () => CLOSED);
}

function open(): void {
  sessionStorage.setItem(OPEN_KEY, String(Date.now()));
  emit();
}
/** The student is using the app: push the idle lock back. Never reopens a locked app. */
export function touchLock(): void {
  if (read().lock && isFresh(Date.now())) sessionStorage.setItem(OPEN_KEY, String(Date.now()));
}
/** Look at the clock again (idle time may be over). */
export function recheckLock(): void {
  emit();
}
export function lockNow(): void {
  sessionStorage.removeItem(OPEN_KEY);
  emit();
}
export function skipLock(): void {
  write({ skipped: true });
}
/** Takes the lock off. Only after the PIN, password or rescue code was right. */
export function removeLock(skipped: boolean): void {
  write(skipped ? { skipped: true } : {});
}

/** Obvious PINs: 000000, 123456, 654321… */
export function isWeakPin(pin: string): boolean {
  const steps = [...pin].slice(1).map((c, i) => Number(c) - Number(pin[i]));
  return steps.every((s) => s === steps[0]) && Math.abs(steps[0] ?? 0) <= 1;
}

/** 12 easy-to-read letters and digits (no 0/O, 1/I/L), about 58 bits. */
export function newRescueCode(): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  while (out.length < 12) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n! < abc.length * 8) out += abc[n! % abc.length];
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}
const cleanRescue = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function saveLock(kind: LockKind, secret: string, rescue: string): Promise<void> {
  const [s, r] = await Promise.all([hashPassword(secret), hashPassword(cleanRescue(rescue))]);
  write({ lock: { kind, secret: s, rescue: r } });
  open();
}

/** Seconds left to wait after too many wrong tries; 0 = go ahead. */
export function waitSeconds(now = Date.now()): number {
  const until = read().waitUntil ?? 0;
  // A clock moved back can't lock the student out for longer than one wait.
  return Math.max(0, Math.ceil(Math.min(until - now, WAIT_MS) / 1000));
}

/** `unlock`: right → the app opens. The rescue code and the PIN share the same wrong-try limit. */
export async function tryUnlock(secret: string, how: 'secret' | 'rescue' = 'secret'): Promise<'ok' | 'wrong' | 'wait'> {
  const { lock } = read();
  if (!lock) return 'ok';
  if (waitSeconds() > 0) return 'wait';
  const ok = await checkPassword(how === 'rescue' ? cleanRescue(secret) : secret, how === 'rescue' ? lock.rescue : lock.secret);
  if (ok) {
    write({ lock });
    open();
    return 'ok';
  }
  const wrong = (read().wrong ?? 0) + 1;
  write({ lock, wrong, ...(wrong >= TRIES ? { waitUntil: Date.now() + WAIT_MS } : {}) });
  return wrong >= TRIES ? 'wait' : 'wrong';
}
