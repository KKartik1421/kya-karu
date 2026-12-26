'use client';

/**
 * "Bunty in your browser": tells students the Bunty extension exists (ADR 0051, 0052).
 * Used on the website and on the Me page. Three mock notifications slide in one after another,
 * showing exactly what the extension sends. On a browser where the extension is loaded it says so.
 */
import { useBrowserBunty } from '@/components/browser-bunty';
import { buntyPrefs } from '@/lib/bunty';
import { useAppData } from '@/lib/store';

const HINGLISH = [
  { at: '7:30 AM', icon: '⏰', title: 'Aaj ye classes zaroori', body: 'DBMS 9:00 AM · OS 10:50 AM · 2 skip kar sakta hai' },
  { at: '8:00 PM', icon: '📝', title: 'Aaj ki classes mark kar', body: 'KYA KARU pe 4 classes mark kar. 10 second.' },
  { at: '2 days before', icon: '🎫', title: 'Fri, 25 Dec ko trip: ticket abhi book kar', body: '🏠 Going home. Book nahi kiya? Aaj kar le.' },
];
const ENGLISH = [
  { at: '7:30 AM', icon: '⏰', title: 'Don’t miss these today', body: 'DBMS 9:00 AM · OS 10:50 AM · you can skip 2' },
  { at: '8:00 PM', icon: '📝', title: 'Mark today’s classes', body: '4 classes to mark on KYA KARU. 10 seconds.' },
  { at: '2 days before', icon: '🎫', title: 'Trip on Fri, 25 Dec: book your ticket now', body: '🏠 Going home. Not booked yet? Do it today.' },
];

export function BuntyExtensionCard({ variant = 'app' }: { variant?: 'site' | 'app' }) {
  const { connected } = useBrowserBunty();
  const site = variant === 'site';
  const data = useAppData();
  const toasts = !site && buntyPrefs(data).lang === 'english' ? ENGLISH : HINGLISH;
  return (
    <div
      id={site ? undefined : 'bunty-extension'}
      className={`group relative scroll-mt-6 overflow-hidden rounded-[28px] bg-[radial-gradient(120%_90%_at_100%_0%,#ff6a2b55,transparent_60%),linear-gradient(135deg,#0b0b0b,#1d120c)] text-white ${site ? 'p-6 md:p-10' : 'p-5'}`}
    >
      {/* grain-free glow that drifts on hover */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-[#ff6a2b] opacity-25 blur-3xl transition-transform duration-[1.2s] group-hover:translate-x-[-30px] group-hover:translate-y-[20px] motion-reduce:transition-none" />
      <div className={`relative grid gap-6 ${site ? 'md:grid-cols-[1fr_minmax(0,440px)] md:items-center md:gap-12' : ''}`}>
        <div>
          <p className="flex items-center gap-2 text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">
            <span className="text-base">🧩</span> Browser extension · Chrome &amp; Edge
          </p>
          <h3 className={`mt-3 leading-[.92] font-black uppercase [font-stretch:125%] ${site ? 'text-[clamp(30px,4vw,56px)]' : 'text-[28px]'}`}>
            Bunty in your <span className="text-[#ff6a2b]">browser</span>
          </h3>
          <p className={`mt-3 max-w-[46ch] text-white/70 ${site ? 'text-[15px] leading-[1.45]' : 'text-sm'}`}>
            Even with KYA KARU closed, Bunty pops up in the corner of your screen: your must-go classes when you choose (the night before, in the morning, or before your first class), a nudge to mark them in the evening, and “book tickets” two days before a trip. Tap it for the details on KYA KARU.
          </p>
          <ul className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-bold">
            {['Plan at your time', 'Just reminders, no chat', 'Almost no memory', 'Nothing leaves your device'].map((t) => (
              <li key={t} className="rounded-full bg-white/10 px-3 py-1.5">
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-5">
            {connected ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-skip px-4 py-2 text-xs font-black tracking-wider uppercase">
                <span className="size-2 animate-pulse rounded-full bg-white" /> On in this browser
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-[#ff6a2b] px-4 py-2 text-xs font-black tracking-wider uppercase">
                Coming with the launch
              </span>
            )}
          </p>
        </div>

        {/* Three mock notifications, like the real ones */}
        <div aria-label="What Bunty's reminders look like" className={`relative space-y-2.5 ${site ? 'max-md:hidden' : ''}`}>
          {toasts.map((t, i) => (
            <div
              key={t.title}
              style={{ '--d': `${0.35 + i * 0.45}s` } as React.CSSProperties}
              className="ext-toast flex items-start gap-3 rounded-2xl bg-white/95 p-3 text-ink shadow-[0_18px_40px_-18px_rgba(0,0,0,.6)] transition-transform duration-500 hover:-translate-x-1.5 motion-reduce:transition-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mascots/bunty.webp" alt="" className="size-10 shrink-0 rounded-xl bg-[#ff6a2b]/15 object-cover" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2 text-[10px] font-bold tracking-wider text-mute uppercase">
                  <span>Bunty · KYA KARU</span>
                  <span className="shrink-0">{t.at}</span>
                </span>
                <span className="mt-0.5 block text-[13px] leading-tight font-black">
                  {t.title} {t.icon}
                </span>
                <span className="mt-0.5 block text-xs text-mute">{t.body}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
