'use client';

/**
 * Hands Bunty's reminder list to the Bunty browser extension (ADR 0051), if it's installed.
 * Until the extension says hello on this page, nothing is computed: zero cost without it.
 * The list goes only to the extension on this device, through the page (window.postMessage).
 */
import { useEffect, useState } from 'react';
import { buildBrowserFeed } from '@/lib/browser-feed';
import { useBuntyPlan } from '@/lib/bunty-plan';
import { localToday, useModel } from '@/lib/model';
import { useAppData, useHydrated, type AppData } from '@/lib/store';

const FROM_EXT = 'kyakaru-ext';
const TO_EXT = 'kyakaru-app';

/** True once the extension has said hello on this page. Bunty's settings show it. */
export function useBrowserBunty(): { connected: boolean; version: string | null } {
  const [v, setV] = useState<string | null>(() => (typeof document !== 'undefined' ? document.documentElement.dataset.buntyExt ?? null : null));
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source === window && e.data?.source === FROM_EXT && e.data.type === 'hello') setV(String(e.data.version ?? '1'));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return { connected: !!v, version: v };
}

export function BrowserBunty() {
  const hydrated = useHydrated();
  const { connected } = useBrowserBunty();
  return hydrated && connected ? <Feed /> : null;
}

function Feed() {
  const data = useAppData();
  const today = localToday();
  const model = useModel(data, today);
  const plan = useBuntyPlan(model, data, today);
  useEffect(() => {
    // Wait a moment so a burst of edits sends one list, not ten.
    const t = window.setTimeout(() => send(data, model, plan, today), 800);
    return () => window.clearTimeout(t);
  }, [data, model, plan, today]);
  return null;
}

function send(data: AppData, model: ReturnType<typeof useModel>, plan: ReturnType<typeof useBuntyPlan>, today: string) {
  const feed = buildBrowserFeed(data, model, plan, today);
  window.postMessage({ source: TO_EXT, type: 'feed', feed, at: Date.now() }, window.location.origin);
}
