'use client';

/**
 * Cloudflare Turnstile on the login form (ADR 0060). Loads only when a site key is set. It works in
 * the background; a checkbox shows in `slot` only when Cloudflare isn't sure. Every code needs a
 * fresh token, so `token()` runs the check again each time.
 */
import { useCallback, useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const GIVE_UP_MS = 120_000;

interface Turnstile {
  render(el: HTMLElement, options: Record<string, unknown>): string | undefined;
  execute(id: string): void;
  reset(id: string): void;
  remove(id: string): void;
}
const api = () => (window as Window & { turnstile?: Turnstile }).turnstile;

let loading: Promise<Turnstile> | null = null;
function load(): Promise<Turnstile> {
  return (loading ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement('script');
    const fail = () => {
      loading = null; // the next try loads it again
      s.remove();
      reject(new Error('human check did not load'));
    };
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => {
      const t = api();
      if (t) resolve(t);
      else fail();
    };
    s.onerror = fail;
    document.head.appendChild(s);
  }));
}

export function useHumanCheck(): { slot: React.ReactNode; token: () => Promise<string | undefined> } {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const settle = useRef<((token: string | null) => void) | null>(null);

  useEffect(() => {
    if (!SITE_KEY) return;
    load().catch(() => {}); // ready by the time the email is typed
    return () => {
      settle.current?.(null);
      if (widget.current) api()?.remove(widget.current);
      widget.current = null;
    };
  }, []);

  const token = useCallback(async () => {
    if (!SITE_KEY) return undefined;
    const t = await load();
    if (!box.current) throw new Error('login closed');
    settle.current?.(null);
    const result = new Promise<string | null>((resolve) => {
      const timer = window.setTimeout(() => settle.current?.(null), GIVE_UP_MS);
      settle.current = (v) => {
        window.clearTimeout(timer);
        settle.current = null;
        resolve(v);
      };
    });
    if (widget.current) t.reset(widget.current);
    else {
      const failed = () => {
        settle.current?.(null);
        return true;
      };
      widget.current =
        t.render(box.current, {
          sitekey: SITE_KEY,
          execution: 'execute',
          appearance: 'interaction-only',
          size: 'flexible',
          theme: 'light',
          callback: (v: string) => settle.current?.(v),
          'error-callback': failed,
          'timeout-callback': failed,
          'unsupported-callback': failed,
        }) ?? null;
    }
    if (!widget.current) throw new Error('human check did not start');
    t.execute(widget.current);
    const got = await result;
    if (!got) throw new Error('human check failed');
    return got;
  }, []);

  return { slot: SITE_KEY ? <div ref={box} /> : null, token };
}
