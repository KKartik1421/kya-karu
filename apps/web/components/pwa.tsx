'use client';

/**
 * App-wide: starts the service worker and shows a small pill when the phone goes offline
 * or comes back (ADR 0032). Plus the small optional install button.
 */
import { useEffect, useRef, useState } from 'react';
import { buntyPrefs } from '@/lib/bunty';
import { buntySay } from '@/lib/bunty-bus';
import { useBuntyPlan } from '@/lib/bunty-plan';
import { buildBrowserFeed, morningInApp } from '@/lib/browser-feed';
import { DOWNLOAD } from '@/lib/edition';
import { localToday, useModel } from '@/lib/model';
import { dueReminders, markShown, reminderPrefs, shownReminders } from '@/lib/reminders';
import { promptInstall, startPwa, useInstallWay, useOnline } from '@/lib/pwa';
import { Sheet } from '@/components/ui';
import { useAppData, useHydrated } from '@/lib/store';

export function PwaHost() {
  const online = useOnline();
  const data = useAppData();
  const en = buntyPrefs(data).lang === 'english';
  const [back, setBack] = useState(false);
  const was = useRef(online);

  useEffect(() => startPwa(), []);
  useEffect(() => {
    if (online && !was.current) {
      setBack(true);
      const t = setTimeout(() => setBack(false), 2600);
      was.current = online;
      return () => clearTimeout(t);
    }
    was.current = online;
  }, [online]);

  if (online && !back) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),.5rem)] z-[90] flex justify-center">
      <span
        key={online ? 'on' : 'off'}
        className={`animate-[dropIn_.45s_cubic-bezier(.2,.9,.3,1.3)_both] rounded-full px-4 py-2 text-[12px] font-bold shadow-[0_10px_30px_rgb(11_11_11/0.2)] ${
          online ? 'bg-skip text-white' : 'bg-ink text-white'
        }`}
      >
        {online ? (en ? '✅ Back online' : '✅ Net aa gaya') : en ? '📴 Offline · everything is saved on your phone' : '📴 Offline · sab phone pe saved hai'}
      </span>
    </div>
  );
}

/**
 * Optional "Install · works offline" (founder: offline is a plus point, not the main thing, so
 * it lives in the menu, not on the Home screen). `menu`: a row in the desktop side menu;
 * `row`: on the Me tab. One tap where the browser offers install; steps otherwise.
 * Hidden once installed.
 */
export function InstallButton({ variant = 'row' }: { variant?: 'menu' | 'row' }) {
  const way = useInstallWay();
  const data = useAppData();
  const hydrated = useHydrated();
  const [steps, setSteps] = useState(false);
  const en = buntyPrefs(data).lang === 'english';
  if (!hydrated || way === 'installed') return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (way === 'prompt' ? void promptInstall() : setSteps(true))}
        title={en ? 'Optional: opens like an app and works without internet' : 'Optional: app jaisa khulega, bina net ke bhi chalega'}
        className={`group relative flex w-full items-center gap-3 overflow-hidden text-left transition-all duration-300 active:scale-[.98] ${
          variant === 'menu'
            ? 'rounded-2xl px-3 py-2.5 text-sm font-bold text-mute hover:bg-white/70 hover:text-ink'
            : 'rounded-[22px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.08)]'
        }`}
      >
        {/* a soft shine sweeps across now and then */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-[shine_5s_ease-in-out_infinite]" />
        <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-indigo text-white shadow-[0_6px_16px_rgb(91_61_245/0.35)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="size-4 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden>
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
        </span>
        <span className="relative min-w-0 flex-1">
          <span className={`block truncate ${variant === 'menu' ? '' : 'font-black'}`}>{en ? 'Install app' : 'App install kar'}</span>
          <span className="block truncate text-[11px] font-medium text-mute">{en ? 'Optional · works offline' : 'Optional · bina net ke bhi'}</span>
        </span>
        <span className="relative size-2 shrink-0 rounded-full bg-indigo">
          <span className="absolute inset-0 rounded-full bg-indigo animate-ping" />
        </span>
      </button>
      <Sheet open={steps} onClose={() => setSteps(false)} title={en ? 'Install KYA KARU' : 'Home screen pe daal'}>
        <p className="text-sm text-mute">
          {en
            ? 'Optional. It opens like an app from your home screen and works without internet. No Play Store, nothing big to download.'
            : 'Optional hai. Home screen se app jaisa khulega aur bina net ke bhi chalega. Play Store ki zaroorat nahi.'}
        </p>
        <ol className="mt-4 space-y-2.5 text-sm">
          {(way === 'ios'
            ? en
              ? ['Open this page in Safari.', 'Tap Share ⬆️ at the bottom.', 'Tap “Add to Home Screen”, then Add.']
              : ['Ye page Safari mein khol.', 'Neeche Share ⬆️ dabaa.', '“Add to Home Screen” → Add.']
            : en
              ? ['Open your browser menu (⋮ or ⋯).', 'Tap “Install app” or “Add to Home screen”.', 'Chrome on Android does it in one tap.']
              : ['Browser ka menu khol (⋮ ya ⋯).', '“Install app” ya “Add to Home screen” dabaa.', 'Android Chrome pe ek tap mein ho jaata hai.']
          ).map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo text-[11px] font-black text-white">{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </Sheet>
    </>
  );
}

/**
 * Evening and booking reminders while KYA KARU is open or in the background (ADR 0033):
 * checks every minute and when the app comes back to the front. Shown as a Bunty pop-up,
 * plus a phone notification if the student turned them on and the app isn't on screen.
 */
export function ReminderHost() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const model = useModel(data, today);
  // Fixed at build time, so the hook order never changes.
  const plan = DOWNLOAD ? useBuntyPlan(model, data, today) : null;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const id = setInterval(bump, 60_000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', bump);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !model.ready) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const en = buntyPrefs(data).lang === 'english';
    const shown = shownReminders();
    const due = dueReminders(data, model, localToday(), time, shown, en);
    // The download version has no Telegram or extension: Bunty's morning list shows here instead (ADR 0064).
    const morning = DOWNLOAD && plan ? morningInApp(buildBrowserFeed(data, model, plan, localToday()), localToday(), time, shown) : [];
    if (due.length + morning.length === 0) return;
    const prefs = reminderPrefs(data);
    const away = document.visibilityState !== 'visible';
    // Shown only when the student can see it: on screen, or as a notification they allowed.
    const canNotify = !DOWNLOAD && prefs.notify && 'Notification' in window && Notification.permission === 'granted';
    if (away && !canNotify) return;
    markShown([...due.map((d) => d.key), ...morning.map((m) => m.id)]);
    for (const m of morning) {
      buntySay({ tone: 'ok', title: m.title, text: m.body }, { asked: true, stay: true, action: { label: en ? 'See plan' : 'Plan dekh', run: () => window.location.assign(m.path) } });
    }
    for (const d of due) {
      if (away) void notify(d.title, d.text, d.href, d.key);
      buntySay(
        { tone: d.kind === 'mark' ? 'warn' : 'ok', title: d.title, text: d.text },
        { asked: true, stay: DOWNLOAD, action: { label: d.kind === 'mark' ? (en ? 'Mark now' : 'Abhi mark kar') : en ? 'See plan' : 'Plan dekh', run: () => window.location.assign(d.href) } },
      );
    }
  }, [tick, hydrated, data, model, plan]);

  return null;
}

async function notify(title: string, body: string, url: string, tag: string): Promise<void> {
  const options = { body, tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url } };
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) return reg.showNotification(title, options);
  const n = new Notification(title, options);
  n.onclick = () => {
    window.focus();
    window.location.assign(url);
  };
}
