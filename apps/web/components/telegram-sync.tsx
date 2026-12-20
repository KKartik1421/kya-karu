'use client';

/**
 * Keeps Bunty on Telegram in step with the app (ADR 0056), only once the student has connected:
 * sends the next 7 days of Bunty's plan and the reminder times, and applies whatever was tapped or
 * typed in Telegram since. Runs on open, on any change (after a pause), when the tab comes back,
 * and once a minute while open. Nothing runs, and nothing is sent, until Telegram is connected.
 */
import { useEffect, useMemo, useRef } from 'react';
import { applyInbox, botPrefs, buildBotFeed } from '@/lib/bot-feed';
import { buntySay } from '@/lib/bunty-bus';
import { buntyPrefs } from '@/lib/bunty';
import { useBuntyPlan } from '@/lib/bunty-plan';
import { buildModel, localToday, useModel } from '@/lib/model';
import { readData, updateData, useAppData, useHydrated } from '@/lib/store';
import type { BotFeed, InboxItem } from '@kyakaru/core/bot';

export function TelegramSync() {
  const hydrated = useHydrated();
  const data = useAppData();
  return hydrated && data.telegram?.token ? <Sync /> : null;
}

interface SyncReply {
  readonly linked: boolean;
  readonly firstName?: string;
  readonly inbox: readonly InboxItem[];
}

/** One sync, also used by the Telegram page ("Check now"). */
export async function syncTelegram(feed: BotFeed): Promise<SyncReply | 'gone' | null> {
  const data = readData();
  const token = data.telegram?.token;
  if (!token) return null;
  try {
    const res = await fetch('/api/bot/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, feed, prefs: botPrefs(data) }) });
    const json = (await res.json().catch(() => ({}))) as Partial<SyncReply> & { error?: string };
    if (res.status === 404 && json.error === 'unknown') return 'gone';
    if (!res.ok || !Array.isArray(json.inbox)) return null;
    return { linked: !!json.linked, ...(json.firstName ? { firstName: json.firstName } : {}), inbox: json.inbox };
  } catch {
    return null;
  }
}

function Sync() {
  const data = useAppData();
  const today = localToday();
  const model = useModel(data, today);
  const plan = useBuntyPlan(model, data, today);
  const feed = useMemo(() => buildBotFeed(data, model, plan, today), [data, model, plan, today]);
  const prefsKey = JSON.stringify(botPrefs(data));
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const busy = useRef(false);

  const run = useRef(async () => {
    if (busy.current || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    busy.current = true;
    try {
      const r = await syncTelegram(feedRef.current);
      if (r === 'gone') {
        // Disconnected from Telegram (/stop): forget the link.
        updateData((d) => ({ ...d, telegram: undefined }));
        return;
      }
      if (!r) return;
      const cur = readData().telegram;
      if (cur && (cur.connected !== r.linked || cur.firstName !== r.firstName)) {
        updateData((d) => (d.telegram ? { ...d, telegram: { ...d.telegram, connected: r.linked, ...(r.firstName ? { firstName: r.firstName } : {}) } } : d));
      }
      if (!r.inbox.length) return;
      const now = localToday();
      const before = readData();
      const applied = applyInbox(before, r.inbox, feedRef.current, now, buildModel(before, now));
      updateData(() => applied.data);
      await fetch('/api/bot/ack', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: before.telegram?.token, ids: r.inbox.map((i) => i.id).filter((id) => !applied.held.includes(id)) }) }).catch(() => {});
      const en = buntyPrefs(before).lang === 'english';
      const parts = [
        applied.marked ? (en ? `${applied.marked} class${applied.marked === 1 ? '' : 'es'} marked` : `${applied.marked} class${applied.marked === 1 ? '' : 'es'} mark hui`) : '',
        applied.holidays ? (en ? `${applied.holidays} holiday added` : `${applied.holidays} chhutti add hui`) : '',
        applied.texts ? (en ? `${applied.texts} message understood` : `${applied.texts} message samjha`) : '',
      ].filter(Boolean);
      if (parts.length) buntySay({ tone: 'ok', title: en ? 'From Telegram ✅' : 'Telegram se ✅', text: `${parts.join(' · ')}.` });
    } finally {
      busy.current = false;
    }
  }).current;

  // On open and after changes (a pause first, so a burst of edits sends one update).
  useEffect(() => {
    const t = window.setTimeout(() => void run(), 1500);
    return () => window.clearTimeout(t);
  }, [feed, prefsKey, run]);

  // Once a minute while open, and when the tab comes back.
  useEffect(() => {
    const tick = window.setInterval(() => void run(), 60_000);
    const back = () => document.visibilityState === 'visible' && void run();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
    };
  }, [run]);

  return null;
}
