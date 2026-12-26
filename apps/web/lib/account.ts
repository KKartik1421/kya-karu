/**
 * Accounts on this device (ADR 0053). Each account keeps its own plan: its data lives under its
 * own storage key, so two hostel-mates sharing one laptop never see each other's attendance.
 *
 * An account is an email proved with a code sent to it (ADR 0055) plus a password, hashed on this
 * device. The functions here are the seam where Supabase Auth plugs in at launch: same names, and
 * the screens don't change.
 */
import { useSyncExternalStore } from 'react';
import type { PasswordHash } from './password';

export interface DeviceAccount {
  readonly id: string;
  readonly email: string;
  readonly createdAt: string;
  /** Never the password itself: a PBKDF2 hash (lib/password.ts). Older accounts have none yet. */
  readonly password?: PasswordHash;
}

interface AccountsState {
  readonly active: string | null;
  readonly list: readonly DeviceAccount[];
}

const KEY = 'kyakaru:accounts';
const EMPTY: AccountsState = { active: null, list: [] };

/** Keys that belong to one person and move into their first account. */
const PERSONAL_KEYS = ['kyakaru:v1', 'kyakaru:aikey', 'kyakaru:bunty-chat'] as const;

let cache: AccountsState | null = null;
const listeners = new Set<() => void>();

function read(): AccountsState {
  if (cache) return cache;
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<AccountsState>) } : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(state: AccountsState): void {
  cache = state;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: the account lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

/** Called when the signed-in account changes (here or in another tab). */
export function onAccountChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      cache = null;
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(listener: () => void): () => void {
  return onAccountChange(listener);
}

function activeOf(s: AccountsState): DeviceAccount | null {
  return s.list.find((a) => a.id === s.active) ?? null;
}

/** The signed-in account, or null for a guest. */
export function currentAccount(): DeviceAccount | null {
  return activeOf(read());
}

let lastState: AccountsState | null = null;
let lastActive: DeviceAccount | null = null;
function snapshot(): DeviceAccount | null {
  const s = read();
  if (s !== lastState) {
    lastState = s;
    lastActive = activeOf(s);
  }
  return lastActive;
}

export function useAccount(): DeviceAccount | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** The storage key for something personal: the guest's own, or the signed-in account's. */
export function scopedKey(base: string): string {
  const a = currentAccount();
  return a ? `${base}:${a.id}` : base;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normaliseEmail(email));
}

/** The account this email already has on this device, if any (to ask for its password). */
export function accountFor(email: string): DeviceAccount | null {
  const clean = normaliseEmail(email);
  return read().list.find((a) => a.email === clean) ?? null;
}

export interface SignInResult {
  readonly account: DeviceAccount;
  /** First time this email signs in on this device. */
  readonly isNew: boolean;
  /** What the student set up before logging in moved into this new account. */
  readonly movedGuestData: boolean;
}

/**
 * "Switch account" (Me): remembers which account was tapped while the login page opens, so its email
 * is already filled in. It never opens the account: that takes the password and the code, like any
 * login (ADR 0055). Kept in memory only, so the email never lands in a URL or in storage.
 */
let switchTo: string | null = null;
export function askSwitch(email: string): void {
  switchTo = normaliseEmail(email);
}
export function switchAsked(): string | null {
  return switchTo;
}
export function clearSwitch(): void {
  switchTo = null;
}

/**
 * Checks nothing itself: only the login page may call this, after the password and the code passed
 * (ADR 0055). To switch accounts from anywhere else, use `askSwitch` and open /login.
 *
 * Signs in with an email: switches to its account, or makes one. A new account takes over the
 * guest's data (so nothing set up before login is lost); an existing account never does.
 */
export function signIn(email: string, opts: { password?: PasswordHash } = {}): SignInResult {
  const clean = normaliseEmail(email);
  if (!isValidEmail(clean)) throw new Error('invalid email');
  const s = read();
  const existing = s.list.find((a) => a.email === clean);
  if (existing) {
    // A new password replaces the old one ("forgot password", or an older account getting its first).
    const account: DeviceAccount = opts.password ? { ...existing, password: opts.password } : existing;
    write({ active: existing.id, list: s.list.map((a) => (a.id === existing.id ? account : a)) });
    return { account, isNew: false, movedGuestData: false };
  }
  const account: DeviceAccount = {
    id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    email: clean,
    createdAt: new Date().toISOString(),
    ...(opts.password ? { password: opts.password } : {}),
  };
  let movedGuestData = false;
  try {
    for (const base of PERSONAL_KEYS) {
      const raw = window.localStorage.getItem(base);
      if (raw === null) continue;
      window.localStorage.setItem(`${base}:${account.id}`, raw);
      window.localStorage.removeItem(base);
      if (base === 'kyakaru:v1') movedGuestData = true;
    }
  } catch {
    // Storage blocked: start the account empty.
  }
  write({ active: account.id, list: [...s.list, account] });
  return { account, isNew: true, movedGuestData };
}

/** Logs out. The account's data stays on this device for the next login. */
export function signOut(): void {
  const s = read();
  if (s.active) write({ ...s, active: null });
}

/** Every account saved on this device, for "switch account". */
export function deviceAccounts(): readonly DeviceAccount[] {
  return read().list;
}
