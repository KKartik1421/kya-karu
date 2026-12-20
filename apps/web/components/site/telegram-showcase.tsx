'use client';

/**
 * Bunty on Telegram, on the website (ADR 0056): a mock chat that plays the real flow on a loop. The
 * plan arrives at the time the student picked; marking is three taps on one card (which class →
 * kya hua → "Analysis update ho gaya"); bunking a must-go class brings a warning a moment later.
 * Reduced motion: the finished chat, still.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';

const TG = '#2aabee';
/** Card step: 0 list, 1 "Kya hua?", 2 updated, 3 + the warning. */
const STEPS = 4;
const STEP_MS = 2300;

export function TelegramShowcase() {
  const [step, setStep] = useState(3);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setStep(0);
    const t = window.setInterval(() => setStep((s) => (s + 1) % STEPS), STEP_MS);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className="group relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_90%_at_0%_0%,#2aabee55,transparent_60%),linear-gradient(135deg,#0b0b0b,#0c1820)] p-6 text-white md:p-10">
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full bg-[#2aabee] opacity-20 blur-3xl transition-transform duration-[1.2s] group-hover:translate-x-[30px] group-hover:-translate-y-[20px] motion-reduce:transition-none" />
      <div className="relative grid gap-8 md:grid-cols-[minmax(0,400px)_1fr] md:items-center md:gap-12">
        {/* The chat */}
        <div aria-label="What Bunty looks like on Telegram" className="order-2 overflow-hidden rounded-[24px] bg-[#e7ebf0] text-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)] md:order-1">
          <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: TG }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mascots/bunty-tg.jpg" alt="" className="size-9 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block text-[14px] leading-tight font-black">Bunty · KYA KARU</span>
              <span className="block text-[11px] text-white/75">bot</span>
            </span>
          </div>
          <div className="min-h-[392px] space-y-2 p-3 text-[12.5px]">
            <Bubble>
              <p className="font-black">☀️ Aaj ka plan · Mon, 21 Dec</p>
              <p className="mt-1">🔴 9:00 AM <b>DBMS</b> ⭐ · jaana padega</p>
              <p>🟢 11:00 AM <b>OS</b> · skip kar sakta hai</p>
              <TgButton>📝 Classes mark kar</TgButton>
            </Bubble>
            <Bubble key={step === 0 ? 'a' : step === 1 ? 'b' : 'c'} pop>
              {step === 0 && (
                <>
                  <p className="font-black">📝 Aaj ki classes · Mon, 21 Dec</p>
                  <p className="text-ink/60">Kaun si class mark karni hai?</p>
                  <TgButton active>▫️ DBMS · 9:00 AM</TgButton>
                  <TgButton>▫️ OS · 11:00 AM</TgButton>
                </>
              )}
              {step === 1 && (
                <>
                  <p className="font-black">📝 DBMS · 9:00 AM</p>
                  <p className="text-ink/60">Kya hua?</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1">
                    <TgButton tight>✅ Attend ki</TgButton>
                    <TgButton tight active>❌ Bunk / skip ki</TgButton>
                    <TgButton tight>🚫 Class nahi hui</TgButton>
                    <TgButton tight>✚ Leave thi</TgButton>
                  </div>
                </>
              )}
              {step >= 2 && (
                <>
                  <p className="font-black">✅ Analysis update ho gaya</p>
                  <p>
                    <b>DBMS</b> · 9:00 AM → ❌ Bunk
                  </p>
                  <p className="text-ink/50 italic">KYA KARU khol, naye numbers dikh jayenge.</p>
                  <TgButton>📝 Baaki 1 class mark kar</TgButton>
                </>
              )}
            </Bubble>
            {step === 3 && (
              <Bubble pop warn>
                <p className="font-black">⚠️ Dhyan de: teri routine mein problem aa gayi</p>
                <p>
                  <b>DBMS</b> 🔴 zaroori thi aur tune bunk kar di. Analysis update kar diya.
                </p>
              </Bubble>
            )}
          </div>
        </div>

        {/* The words */}
        <div className="order-1 md:order-2">
          <p className="flex items-center gap-2 text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">
            <span className="text-base">✈️</span> Telegram · on your phone
          </p>
          <h3 className="mt-3 text-[clamp(30px,4vw,56px)] leading-[.92] font-black uppercase [font-stretch:125%]">
            Bunty on <span style={{ color: TG }}>Telegram</span>
          </h3>
          <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.45] text-white/70">
            Connect once and Bunty texts you your day: which classes to attend and which you can skip. Mark them in three taps right there, and your plan on KYA KARU updates. He doesn&apos;t chat: he reminds and notes down.
          </p>
          <ul className="mt-5 space-y-2.5 text-[14px]">
            {[
              ['⏰', 'Your plan when you choose', 'raat ko, subah, ya pehli class se pehle'],
              ['📝', 'Mark in 3 taps', 'kaun si class → kya hua → done'],
              ['⚠️', 'Warns you', 'the moment you bunk a must-go class'],
              ['🎫', 'Trip reminder', '“ticket book kar”, days before you go'],
            ].map(([e, t, s]) => (
              <li key={t} className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 text-base transition-transform duration-300 hover:scale-110 hover:-rotate-6">{e}</span>
                <span>
                  <b className="block leading-tight">{t}</b>
                  <span className="text-[13px] text-white/55">{s}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/attendance/telegram"
            className="group/cta mt-6 inline-flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-sm font-black tracking-wider uppercase transition-transform hover:scale-105"
            style={{ background: TG }}
          >
            Connect Bunty
            <span className="grid size-9 place-items-center rounded-full bg-ink transition-transform duration-500 group-hover/cta:rotate-45">↗</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Bubble({ children, pop = false, warn = false }: { children: React.ReactNode; pop?: boolean; warn?: boolean }) {
  return (
    <div
      className={`w-[92%] rounded-2xl rounded-bl-md p-3 leading-snug shadow-[0_1px_1px_rgba(0,0,0,.08)] ${warn ? 'bg-[#fff1e8] ring-1 ring-[#ff6a2b]/40' : 'bg-white'} ${pop ? 'animate-[tg-pop_.45s_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-none' : ''}`}
    >
      {children}
    </div>
  );
}

function TgButton({ children, active = false, tight = false }: { children: React.ReactNode; active?: boolean; tight?: boolean }) {
  return (
    <span
      className={`block rounded-xl text-center font-bold transition-colors ${tight ? 'px-1 py-1.5 text-[11px]' : 'mt-1.5 px-2 py-2'} ${active ? 'bg-[#2aabee] text-white animate-[tg-tap_2.3s_ease-in-out_both] motion-reduce:animate-none' : 'bg-[#2aabee]/12 text-[#1a8ad0]'}`}
    >
      {children}
    </span>
  );
}
