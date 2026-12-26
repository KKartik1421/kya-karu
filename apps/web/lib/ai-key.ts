/**
 * The student's own AI key (ADR 0025). Kept on this device only, in its own slot
 * (never inside the attendance data, so it isn't copied into backups or exports).
 * It travels to our server only while a photo is being read, and is never kept there.
 */
'use client';

import { onAccountChange, scopedKey } from './account';
import { useSyncExternalStore } from 'react';
import type { ProviderId } from './photo/providers';
import type { OwnKey } from './photo/schema';

const KEY = 'kyakaru:aikey';
const FREE_KEY = 'kyakaru:photos-read';

export interface SavedKey {
  readonly provider: ProviderId;
  readonly key: string;
  /** Empty = the provider's default model. */
  readonly model: string;
  /** Use my key before KYA KARU's own reader. */
  readonly first: boolean;
}

const listeners = new Set<() => void>();
let cache: SavedKey | null | undefined;

// Each account has its own key (ADR 0053).
onAccountChange(() => {
  cache = undefined;
  listeners.forEach((l) => l());
});

function read(): SavedKey | null {
  if (cache !== undefined) return cache;
  try {
    const raw = localStorage.getItem(scopedKey(KEY));
    cache = raw ? (JSON.parse(raw) as SavedKey) : null;
  } catch {
    cache = null;
  }
  return cache;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = undefined;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useSavedKey(): SavedKey | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function saveKey(k: SavedKey | null): void {
  if (k) localStorage.setItem(scopedKey(KEY), JSON.stringify(k));
  else localStorage.removeItem(scopedKey(KEY));
  cache = k;
  listeners.forEach((l) => l());
}

/** What goes with a photo request, if the student has a key. */
export function ownKeyForRequest(): OwnKey | undefined {
  const k = read();
  if (!k) return undefined;
  return { provider: k.provider, key: k.key, ...(k.model ? { model: k.model } : {}), first: k.first };
}

/** The student chose "Always use my key first": skip the free reader on the phone. */
export const keyComesFirst = (): boolean => read()?.first ?? false;

/** "sk-…abcd": enough to recognise the key without showing it. */
export function maskKey(key: string): string {
  return key.length <= 8 ? '••••' : `${key.slice(0, 3)}…${key.slice(-4)}`;
}

/** Photos read on KYA KARU's own readers from this device (for the free-photo limit). */
export function freePhotosUsed(): number {
  return Number(localStorage.getItem(FREE_KEY)) || 0;
}

export function countFreePhoto(): void {
  localStorage.setItem(FREE_KEY, String(freePhotosUsed() + 1));
}

const CHAT_KEY = 'kyakaru:bunty-ai';

/** Messages Bunty sent to KYA KARU's AI today from this device (ADR 0028's daily limit). */
export function chatAiUsedToday(today: string): number {
  try {
    const v = JSON.parse(localStorage.getItem(CHAT_KEY) ?? 'null') as { day: string; used: number } | null;
    return v?.day === today ? v.used : 0;
  } catch {
    return 0;
  }
}

export function countChatAi(today: string): void {
  localStorage.setItem(CHAT_KEY, JSON.stringify({ day: today, used: chatAiUsedToday(today) + 1 }));
}
