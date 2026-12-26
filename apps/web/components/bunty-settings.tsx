'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Sheet, Toggle } from '@/components/ui';
import { useBrowserBunty } from '@/components/browser-bunty';
import { buntyPrefs } from '@/lib/bunty';
import { DOWNLOAD, TELEGRAM } from '@/lib/edition';
import { reminderPrefs } from '@/lib/reminders';
import { ChillRow } from '@/components/late-start';
import { updateData, useAppData, type BuntyLang, type BuntyMode, type ReminderPrefs } from '@/lib/store';

const TIMES = ['19:00', '20:00', '21:00', '22:00'] as const;
const ampm = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

const MODES: { value: BuntyMode; title: string; text: string; emoji: string }[] = [
  { value: 'active', emoji: '🐓', title: 'Always watching', text: 'Bunty pops up on his own when you skip, bunk or slip below a line.' },
  { value: 'asked', emoji: '🙋', title: 'Only when I ask', text: 'Bunty stays quiet. Tap him any time to hear what he thinks.' },
  { value: 'off', emoji: '😴', title: 'Paused', text: 'No pop-ups and no Bunty button. Your numbers still work as normal.' },
];

const LANGS: { value: BuntyLang; label: string; sample: string }[] = [
  { value: 'hinglish', label: 'Hinglish', sample: '“Mujhe lagta hai तुझे जाना चाहिए”' },
  { value: 'english', label: 'English', sample: '“I think you should go”' },
];

/** How Bunty behaves (ADR 0022): mode and language. */
export function BuntySettingsSheet({ onClose }: { onClose: () => void }) {
  const data = useAppData();
  const prefs = buntyPrefs(data);
  const set = (p: Partial<typeof prefs>) => updateData((d) => ({ ...d, bunty: { ...buntyPrefs(d), ...p } }));
  return (
    <Sheet open onClose={onClose} title="Bunty settings">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">How should Bunty help?</p>
      <div className="space-y-2">
        {MODES.map((m) => {
          const on = prefs.mode === m.value;
          return (
            <button
              key={m.value}
              onClick={() => set({ mode: m.value })}
              aria-pressed={on}
              className={`flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition-all duration-300 ${
                on ? 'bg-ink text-white shadow-[0_10px_24px_rgb(11_11_11/0.18)]' : 'bg-white/60 hover:bg-white'
              }`}
            >
              <span className="text-2xl">{m.emoji}</span>
              <span className="flex-1">
                <span className="block font-bold">{m.title}</span>
                <span className={`text-xs ${on ? 'text-white/70' : 'text-mute'}`}>{m.text}</span>
              </span>
              <span className={`mt-1 grid size-5 place-items-center rounded-full border-2 ${on ? 'border-white bg-indigo' : 'border-ink/20'}`}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
            </button>
          );
        })}
      </div>
      <p className="pt-2 text-[10px] font-bold tracking-[.3em] text-mute uppercase">Bunty talks in</p>
      <div className="grid grid-cols-2 gap-2">
        {LANGS.map((l) => {
          const on = prefs.lang === l.value;
          return (
            <button
              key={l.value}
              onClick={() => set({ lang: l.value })}
              aria-pressed={on}
              className={`rounded-2xl p-3 text-left transition-all duration-300 ${on ? 'bg-indigo text-white' : 'bg-white/60 hover:bg-white'}`}
            >
              <span className="block font-bold">{l.label}</span>
              <span className={`text-xs ${on ? 'text-white/75' : 'text-mute'}`}>{l.sample}</span>
            </button>
          );
        })}
      </div>
      <ChillRow />
      <Reminders />
      {TELEGRAM && <TelegramRow />}
      {!DOWNLOAD && <BrowserRow />}
      <p className="text-xs text-mute">Bunty uses the same numbers you see on screen. He never guesses them.</p>
    </Sheet>
  );
}

/** Bunty on Telegram (ADR 0056): state, and a link to set it up. */
function TelegramRow() {
  const tg = useAppData().telegram;
  return (
    <Link href="/attendance/telegram" className={`group flex items-start gap-3 rounded-2xl p-3.5 transition-colors duration-500 ${tg?.connected ? 'bg-[#229ED9] text-white' : 'bg-white/60 hover:bg-white'}`}>
      <span className="text-2xl transition-transform group-hover:-rotate-12">✈️</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-bold">
          Bunty on Telegram
          {tg?.connected && <span className="rounded-full bg-white/25 px-2 py-0.5 text-[9px] font-black tracking-widest uppercase">On</span>}
        </span>
        <span className={`block text-xs ${tg?.connected ? 'text-white/80' : 'text-mute'}`}>
          {tg?.connected ? 'Morning plan, trip reminder and tap-to-mark buttons on your phone. Tap to change times.' : 'Get the morning plan and tap-to-mark buttons on Telegram. Tap to connect.'}
        </span>
      </span>
      <span className="pt-1 transition-transform group-hover:translate-x-0.5">→</span>
    </Link>
  );
}

/** Bunty in the whole browser (ADR 0051): shows whether the extension is connected on this browser. */
function BrowserRow() {
  const { connected } = useBrowserBunty();
  return (
    <div className={`flex items-start gap-3 rounded-2xl p-3.5 transition-colors duration-500 ${connected ? 'bg-ink text-white' : 'bg-white/60'}`}>
      <span className={`text-2xl ${connected ? 'animate-bob' : ''}`}>🧩</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-bold">
          Bunty in your whole browser
          {connected && <span className="rounded-full bg-skip px-2 py-0.5 text-[9px] font-black tracking-widest text-white uppercase">On</span>}
        </span>
        <span className={`block text-xs ${connected ? 'text-white/65' : 'text-mute'}`}>
          {connected
            ? 'Each morning: today’s must-go classes. Each evening: mark your classes. Two days before a trip: book tickets. Even with KYA KARU closed.'
            : 'With the Bunty browser extension: today’s must-go classes each morning, a mark reminder each evening, and “book tickets” before a trip, in any tab. Coming with the Phase 1 launch.'}
        </span>
      </span>
    </div>
  );
}

/** Evening and booking reminders (ADR 0033). */
function Reminders() {
  const data = useAppData();
  const r = reminderPrefs(data);
  const en = buntyPrefs(data).lang === 'english';
  const set = (p: Partial<ReminderPrefs>) => updateData((d) => ({ ...d, reminders: { ...reminderPrefs(d), ...p } }));
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [perm, setPerm] = useState(supported ? Notification.permission : 'denied');
  const notifyOn = r.notify && perm === 'granted';

  const toggleNotify = async () => {
    if (notifyOn) return set({ notify: false });
    const p = perm === 'granted' ? 'granted' : await Notification.requestPermission();
    setPerm(p);
    set({ notify: p === 'granted' });
  };

  return (
    <section className="space-y-2 pt-2">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">🔔 Reminders</p>
      <div className="space-y-3 rounded-2xl bg-white/60 p-3.5">
        <div className="flex items-start gap-3">
          <span className="text-2xl">📝</span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{en ? 'Evening reminder' : 'Shaam ka reminder'}</span>
            <span className="block text-xs text-mute">{en ? 'If today’s classes aren’t marked by this time.' : 'Is time tak aaj ki classes mark nahi ki toh.'}</span>
          </span>
          <Toggle checked={r.evening} onChange={(v) => set({ evening: v })} label="Evening reminder" />
        </div>
        {r.evening && (
          <div className="flex flex-wrap gap-1.5 pl-9">
            {TIMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set({ time: t })}
                aria-pressed={r.time === t}
                className={`rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all duration-300 ${r.time === t ? 'bg-indigo text-white shadow-[0_6px_16px_rgb(91_61_245/0.35)]' : 'bg-white hover:bg-bone-2'}`}
              >
                {ampm(t)}
              </button>
            ))}
            <label className={`relative rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap ${(TIMES as readonly string[]).includes(r.time) ? 'bg-white' : 'bg-indigo text-white'}`}>
              {(TIMES as readonly string[]).includes(r.time) ? (en ? 'Other' : 'Aur') : ampm(r.time)}
              <input type="time" value={r.time} onChange={(e) => e.target.value && set({ time: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom reminder time" />
            </label>
          </div>
        )}
        <div className="flex items-start gap-3">
          <span className="text-2xl">🎫</span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{en ? 'Ticket booking' : 'Ticket booking'}</span>
            <span className="block text-xs text-mute">{en ? 'The evening before booking opens for your trip home, and Tatkal morning.' : 'Ghar ki ticket booking khulne se pehli shaam, aur Tatkal wali subah.'}</span>
          </span>
          <Toggle checked={r.booking} onChange={(v) => set({ booking: v })} label="Booking reminders" />
        </div>
        {!DOWNLOAD && (r.evening || r.booking) && (
          <div className="flex items-start gap-3 border-t border-line pt-3">
            <span className="text-2xl">📲</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{en ? 'Phone notifications' : 'Phone notification'}</span>
              <span className="block text-xs text-mute">
                {!supported
                  ? en
                    ? 'This browser can’t show notifications. Bunty reminds you when you open the app.'
                    : 'Is browser mein notification nahi aate. App kholte hi Bunty yaad dila dega.'
                  : perm === 'denied'
                    ? en
                      ? 'Blocked in your browser settings. Allow notifications for this site to turn them on.'
                      : 'Browser settings mein block hai. Is site ke notifications allow kar.'
                    : en
                      ? 'While KYA KARU is open or in the background. Otherwise Bunty reminds you when you open it.'
                      : 'Jab KYA KARU khula ho ya background mein. Warna app kholte hi Bunty yaad dila dega.'}
              </span>
            </span>
            {supported && perm !== 'denied' && <Toggle checked={notifyOn} onChange={() => void toggleNotify()} label="Phone notifications" />}
          </div>
        )}
      </div>
      {r.evening && (
        <Link href="/attendance/calendar" className="group flex items-center gap-2 rounded-2xl bg-indigo-soft p-3 text-xs transition-colors hover:bg-indigo hover:text-white">
          <span className="text-lg">📆</span>
          <span className="flex-1">
            {en ? 'Want it to ring even when KYA KARU is closed? Add your calendar: the reminder comes with it.' : 'App band ho tab bhi bajna chahiye? Calendar mein daal de, reminder saath aayega.'}
          </span>
          <span className="transition-transform group-hover:translate-x-0.5">→</span>
        </Link>
      )}
    </section>
  );
}
