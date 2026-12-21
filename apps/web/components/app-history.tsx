'use client';

/**
 * Keeps the browser's Back button sensible inside the app (ADR 0059). Remembers this tab's pages
 * (sessionStorage) and routes every in-app link through `navKind`: deeper pages are added, pages
 * at the same level replace each other, and going up steps back instead of stacking. On the
 * website (homepage, guide about pages, login) links behave normally.
 */
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { navKind, type NavKind } from '@/lib/app-nav';

const KEY = 'kk:nav';

function isSite(path: string): boolean {
  return path === '/' || path.startsWith('/guides/') || path === '/login' || path === '/welcome';
}

function readStack(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStack(s: string[]): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s.slice(-40)));
  } catch {
    /* private mode: Back still works, just without the step-up */
  }
}

export function AppHistory() {
  const pathname = usePathname();
  const router = useRouter();
  const pending = useRef<NavKind | null>(null);
  const popped = useRef(false);

  // Keep our copy of this tab's history in step with every page change.
  useEffect(() => {
    const s = readStack();
    const kind = pending.current;
    pending.current = null;
    if (popped.current) {
      popped.current = false;
      const at = s.lastIndexOf(pathname);
      writeStack(at >= 0 ? s.slice(0, at + 1) : [...s, pathname]);
      return;
    }
    if (s.at(-1) === pathname) return;
    if (kind === 'replace' && s.length) writeStack([...s.slice(0, -1), pathname]);
    else if (kind === 'back' && s.length > 1) writeStack(s.slice(0, -1));
    else writeStack([...s, pathname]);
  }, [pathname]);

  useEffect(() => {
    const onPop = () => {
      popped.current = true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const from = location.pathname;
      if (isSite(from)) return;
      if (url.pathname === from && url.hash) return; // in-page jump
      const s = readStack();
      const kind = navKind(from, url.pathname, s.at(-2));
      e.preventDefault();
      pending.current = kind;
      const href = url.pathname + url.search + url.hash;
      if (kind === 'back') window.history.back();
      else if (kind === 'replace') router.replace(href);
      else router.push(href);
    };
    window.addEventListener('popstate', onPop);
    // Capture, so it runs before Next's own link handler (which then leaves the click alone).
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('click', onClick, true);
    };
  }, [router]);

  return null;
}
