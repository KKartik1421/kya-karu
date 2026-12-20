'use client';

/**
 * "Share to KYA KARU" on Android (ADR 0034). The phone's share menu POSTs the file to
 * /share-target; the service worker keeps it in a small cache and opens /share, where
 * Bunty asks what it is. The chosen screen then takes the file from here and reads it
 * exactly like a file picked inside the app.
 */
import { useEffect, useRef } from 'react';

export const SHARE_CACHE = 'kk-shared';
const FILE_URL = '/shared-file';
const TEXT_URL = '/shared-text';

export interface Shared {
  readonly file: File | null;
  readonly text: string | null;
}

export type ShareKind = 'timetable' | 'exams' | 'calendar';

/** Where each kind of shared thing is read. `?shared=1` tells the screen to take it. */
export const SHARE_TARGETS: Record<ShareKind, string> = {
  timetable: '/attendance/setup/photo?shared=1',
  exams: '/attendance/exams?shared=1',
  calendar: '/attendance/setup/calendar/import?shared=1',
};

/** Look at what was shared without removing it. */
export async function peekShared(): Promise<Shared> {
  if (typeof caches === 'undefined') return { file: null, text: null };
  try {
    const c = await caches.open(SHARE_CACHE);
    const [f, t] = await Promise.all([c.match(FILE_URL), c.match(TEXT_URL)]);
    let file: File | null = null;
    if (f) {
      const blob = await f.blob();
      const name = decodeURIComponent(f.headers.get('x-name') ?? 'shared');
      file = new File([blob], name, { type: f.headers.get('content-type') ?? blob.type });
    }
    const text = t ? (await t.text()).trim() || null : null;
    return { file, text };
  } catch {
    return { file: null, text: null };
  }
}

export async function clearShared(): Promise<void> {
  if (typeof caches === 'undefined') return;
  await caches.delete(SHARE_CACHE).catch(() => false);
}

let taking: Promise<Shared> | null = null;
/** Take what was shared (it's removed, so it's read once). Safe to call twice in a row. */
export function takeShared(): Promise<Shared> {
  taking ??= peekShared().then(async (s) => {
    await clearShared();
    setTimeout(() => (taking = null), 1000);
    return s;
  });
  return taking;
}

/** On a screen opened with `?shared=1`: hand the shared file or text over once. */
export function useSharedHandoff(onShared: (s: Shared) => void): void {
  const done = useRef(false);
  const cb = useRef(onShared);
  cb.current = onShared;
  useEffect(() => {
    if (done.current || !new URLSearchParams(window.location.search).has('shared')) return;
    done.current = true;
    // Clean the address so a reload doesn't look for it again.
    window.history.replaceState(null, '', window.location.pathname);
    void takeShared().then((s) => (s.file || s.text) && cb.current(s));
  }, []);
}

/** Bunty's first guess at what a shared thing is, from its name and text. */
export function guessKind(name: string, text: string | null): ShareKind {
  const s = `${name} ${text ?? ''}`.toLowerCase();
  if (/date ?sheet|exam|mid ?sem|end ?sem|paper|परीक्षा/.test(s)) return 'exams';
  if (/academic|calendar|holiday|vacation|session|कैलेंडर|छुट्टी/.test(s)) return 'calendar';
  return 'timetable';
}
