/**
 * Small illustrations for the "Everything <guide> does" reel (ADR 0035). Each guide has a list in
 * the same order as their `highlights` in the registry; a highlight without one gets the generic
 * visual. Every visual is a white "glass" panel with ink content so it reads on any card colour,
 * and uses CSS only (no JS, no layout reads), so it stays smooth on cheap phones.
 *
 * When a new guide goes live: add `<guideId>: [ ...one per highlight ]` to REEL_VISUALS.
 */
import type { ReactNode } from 'react';

const PANEL = 'rounded-2xl bg-white/95 p-3 text-ink shadow-[0_18px_40px_rgb(11_11_11/0.18)]';

function Bars() {
  const rows = [
    { s: 'DBMS', p: 81, b: '4 bunks', c: 'bg-skip' },
    { s: 'OS', p: 74, b: 'below min', c: 'bg-must' },
    { s: 'Maths III', p: 77, b: '1 bunk', c: 'bg-call' },
  ];
  return (
    <div className={`${PANEL} w-[88%] -rotate-2 space-y-2.5 transition-transform duration-500 group-hover:rotate-0`}>
      {rows.map((r, i) => (
        <div key={r.s}>
          <div className="flex justify-between text-[11px] font-black">
            <span>{r.s}</span>
            <span className="tabular-nums">
              {r.p}% <span className="font-bold text-mute">· {r.b}</span>
            </span>
          </div>
          <div className="relative mt-1 h-1.5 rounded-full bg-ink/10">
            <div style={{ width: `${r.p}%`, animationDelay: `${i * 120}ms` }} className={`h-full origin-left rounded-full ${r.c} animate-fill`} />
            <span className="absolute -top-0.5 left-[75%] h-2.5 w-0.5 bg-ink/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

function GoSkip() {
  const rows = [
    { t: '09:00', s: 'DBMS', v: 'Can skip', why: '4 bunks spare', c: 'bg-skip/15 text-skip' },
    { t: '11:00', s: 'OS', v: 'Must go', why: '74%, below 75', c: 'bg-must/15 text-must' },
    { t: '14:00', s: 'Maths', v: 'Your call', why: 'last spare bunk', c: 'bg-call/20 text-[#a86b00]' },
  ];
  return (
    <div className="w-[90%] space-y-2">
      {rows.map((r, i) => (
        <div
          key={r.t}
          style={{ marginLeft: `${i * 6}%` }}
          className={`${PANEL} flex items-center gap-2 py-2 transition-transform duration-500 group-hover:translate-x-1`}
        >
          <span className="text-[10px] font-bold text-mute tabular-nums">{r.t}</span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-black">
            {r.s} <span className="font-bold text-mute">· {r.why}</span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap ${r.c}`}>{r.v}</span>
        </div>
      ))}
    </div>
  );
}

function PhotoScan() {
  return (
    <div className="relative w-[82%]">
      <div className={`${PANEL} relative rotate-3 overflow-hidden p-2 transition-transform duration-500 group-hover:rotate-0`}>
        <div className="grid grid-cols-5 gap-[3px]">
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} className={`h-4 rounded-[3px] ${i < 5 ? 'bg-ink/80' : [2, 8, 13, 16].includes(i) ? 'bg-indigo/60' : 'bg-ink/10'}`} />
          ))}
        </div>
        <span className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-indigo/0 via-indigo/40 to-indigo/0 animate-[scanY_2.4s_ease-in-out_infinite]" />
      </div>
      <div className="absolute -bottom-4 -left-2 flex gap-1.5">
        {['📸 Photo', 'PDF', 'XLSX', 'WhatsApp'].map((x) => (
          <span key={x} className="rounded-full bg-ink px-2 py-1 text-[9px] font-black text-white shadow">
            {x}
          </span>
        ))}
      </div>
    </div>
  );
}

function MiniCalendar() {
  const holidays: Record<number, string> = { 4: 'bg-call', 12: 'bg-indigo', 25: 'bg-must' };
  return (
    <div className={`${PANEL} w-[86%] -rotate-1 transition-transform duration-500 group-hover:rotate-0`}>
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] font-black uppercase">Dec</span>
        <span className="text-[10px] font-bold text-mute">
          <b className="text-ink tabular-nums">92</b> working days
        </span>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[9px] font-bold">
        {Array.from({ length: 28 }, (_, i) => {
          const d = i + 1;
          const sun = i % 7 === 6;
          return (
            <span key={d} className={`relative rounded-md py-0.5 ${holidays[d] ? `${holidays[d]} text-white` : sun ? 'text-ink/30' : 'bg-ink/[.04]'}`}>
              {d}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] font-bold">
        🎄 Christmas · 🪔 Local holiday · <span className="text-mute">Sundays off</span>
      </p>
    </div>
  );
}

function DayPlan() {
  const slots = [
    { s: 'DBMS', go: false },
    { s: 'OS', go: false },
    { s: 'Maths', go: true },
    { s: 'Lab', go: true },
  ];
  return (
    <div className={`${PANEL} w-[88%]`}>
      <div className="grid grid-cols-4 gap-1.5">
        {slots.map((x, i) => (
          <div
            key={x.s}
            style={{ transitionDelay: `${i * 60}ms` }}
            className={`rounded-xl py-2 text-center transition-transform duration-500 group-hover:-translate-y-1 ${x.go ? 'bg-skip/15 text-skip' : 'bg-ink/[.06] text-ink/50'}`}
          >
            <p className="text-[10px] font-black">{x.s}</p>
            <p className="text-[9px] font-black uppercase">{x.go ? 'Go' : 'Skip'}</p>
          </div>
        ))}
      </div>
      <p className="mt-2.5 flex items-center justify-between text-[11px] font-black">
        Overall <span className="tabular-nums">78% → 77% ✓</span>
      </p>
    </div>
  );
}

function LeaveVerdict() {
  return (
    <div className="w-[88%] space-y-2">
      <div className={`${PANEL} flex items-center gap-2`}>
        <span className="text-xl">🏠</span>
        <div className="flex-1">
          <p className="text-[13px] font-black">Ja, ghar ja!</p>
          <p className="text-[10px] font-bold text-mute">Fri – Mon · 6 classes missed</p>
        </div>
        <span className="rounded-full bg-skip/15 px-2 py-0.5 text-[10px] font-black text-skip">Safe</span>
      </div>
      <div className={`${PANEL} ml-[8%] flex gap-1 py-2`}>
        {['F', 'S', 'S', 'M', 'T'].map((d, i) => (
          <span key={i} className={`grid h-7 flex-1 place-items-center rounded-lg text-[10px] font-black ${i < 4 ? 'bg-indigo text-white' : 'bg-ink/[.06]'}`}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

function Ticket() {
  return (
    <div className="relative w-[90%] rotate-2 transition-transform duration-500 group-hover:rotate-0">
      <div className={`${PANEL} flex items-stretch gap-0 p-0`}>
        <div className="flex-1 p-3">
          <p className="text-[9px] font-black tracking-[.2em] text-mute uppercase">Train home · likely</p>
          <p className="mt-1 text-[15px] leading-none font-black">Sat 20 Mar</p>
          <p className="mt-1.5 text-[10px] font-bold">
            Booking opens <b className="text-indigo">19 Jan, 8 AM</b>
          </p>
        </div>
        <div className="grid w-16 place-items-center border-l-2 border-dashed border-ink/15 text-2xl">🚆</div>
      </div>
      <span className="absolute -top-3 -right-1 rounded-full bg-indigo px-2 py-1 text-[9px] font-black text-white shadow animate-bob">⏰ 3 weeks to go</span>
    </div>
  );
}

function Chat() {
  return (
    <div className="w-[88%] space-y-2 text-[12px] font-bold">
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3 py-2 text-white shadow">🎙️ aaj sir nahi aaye</p>
      <p className={`${PANEL} w-fit max-w-[90%] rounded-bl-md py-2`}>
        ✓ Marked <b>OS</b> as No class. <span className="text-indigo">Undo</span>
      </p>
      <p className="flex w-fit gap-1 rounded-2xl bg-white/80 px-3 py-2">
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ animationDelay: `${i * 0.15}s` }} className="size-1.5 rounded-full bg-ink/50 animate-[blink_1s_ease-in-out_infinite]" />
        ))}
      </p>
    </div>
  );
}

function Graph() {
  return (
    <div className={`${PANEL} relative w-[88%]`}>
      <svg viewBox="0 0 200 70" className="w-full" aria-hidden>
        <line x1="0" x2="200" y1="24" y2="24" stroke="#e5484d" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d="M0 52 L30 40 L60 44 L90 28 L120 22 L150 30 L180 16 L200 12" fill="none" stroke="#5b3df5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" className="animate-[draw_1.6s_cubic-bezier(.16,1,.3,1)_both]" />
      </svg>
      <p className="mt-1 text-[10px] font-bold text-mute">Sem 3 → Sem 4 · up 3% 📈</p>
      <span className="absolute -top-4 -right-2 rounded-2xl bg-ink px-2.5 py-1.5 text-[10px] font-black text-white shadow animate-bob">🔔 8 PM · mark today</span>
    </div>
  );
}

/** A browser notification from the Bunty extension (ADR 0051, 0052). */
function Toast() {
  return (
    <div className="w-full max-w-[250px] space-y-2">
      {[
        ['7:30 AM', 'Aaj ye classes zaroori ⏰'],
        ['8:00 PM', 'Aaj ki classes mark kar 📝'],
      ].map(([at, title], i) => (
        <div key={at} className={`${PANEL} flex items-center gap-2 ${i ? 'translate-x-4 opacity-80' : ''}`}>
          <span className="grid size-8 place-items-center rounded-lg bg-[#ff6a2b]/15 text-base">🐓</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[9px] font-bold tracking-wider text-mute uppercase">Bunty · {at}</span>
            <span className="block truncate text-[12px] font-black">{title}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Bunty on Telegram: the mark card mid-tap, and the "analysis updated" reply. */
function TgMini() {
  return (
    <div className="w-[88%] space-y-2 text-[12px]">
      <div className={`${PANEL} py-2.5`}>
        <p className="flex items-center gap-1.5 text-[9px] font-bold tracking-wider text-[#2aabee] uppercase">✈️ Bunty · Telegram</p>
        <p className="mt-1 font-black">📝 DBMS · 9:00 AM · Kya hua?</p>
        <div className="mt-1.5 grid grid-cols-2 gap-1 text-[10px] font-bold">
          <span className="rounded-lg bg-[#2aabee]/12 px-1 py-1 text-center text-[#1a8ad0]">✅ Attend ki</span>
          <span className="rounded-lg bg-[#2aabee] px-1 py-1 text-center text-white">❌ Bunk ki</span>
        </div>
      </div>
      <p className="ml-4 w-fit rounded-2xl rounded-bl-md bg-white px-3 py-2 font-black shadow animate-bob">✅ Analysis update ho gaya</p>
    </div>
  );
}

/** Real college life (ADR 0057): a swapped slot, attendance given, a teacher away. */
function Changes() {
  return (
    <div className="w-[88%] space-y-2 text-[12px]">
      <div className={`${PANEL} flex items-center gap-2 py-2.5`}>
        <span className="text-base">🔁</span>
        <span className="flex-1 font-black">
          <s className="opacity-40">DBMS</s> → OS
        </span>
        <span className="rounded-full bg-[#ffd166]/50 px-2 py-0.5 text-[9px] font-black tracking-wider text-[#8a5a00] uppercase">swapped</span>
      </div>
      <div className={`${PANEL} flex items-center gap-2 py-2.5`}>
        <span className="text-base">🎓</span>
        <span className="flex-1 font-black">Seminar · 7 days</span>
        <span className="rounded-full bg-skip/20 px-2 py-0.5 text-[9px] font-black tracking-wider text-skip uppercase">attended</span>
      </div>
      <div className={`${PANEL} flex items-center gap-2 py-2.5 transition-transform duration-500 group-hover:translate-x-1`}>
        <span className="text-base">👨‍🏫</span>
        <span className="flex-1 font-black">Sharma sir · 2 weeks</span>
        <span className="text-[10px] font-bold opacity-50">no class</span>
      </div>
    </div>
  );
}

/** Starting late (ADR 0061): chill mode off, the climb back to 75%. */
function ComebackMini() {
  return (
    <div className="w-[88%] space-y-2 text-[12px]">
      <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-ink px-3 py-2 font-bold text-white shadow">🎙️ aaj se start kar raha hoon</p>
      <div className={`${PANEL} py-3 transition-transform duration-500 group-hover:-translate-y-1`}>
        <p className="font-black">🚀 Agli 24 lagatar</p>
        <svg viewBox="0 0 200 60" className="mt-1 w-full" aria-hidden>
          <line x1="0" x2="200" y1="16" y2="16" stroke="#0b0b0b" strokeOpacity=".25" strokeDasharray="4 4" />
          <path d="M0 54 L40 54 L80 40 L120 28 L160 18 L200 12" pathLength={1} fill="none" stroke="#5b3df5" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" className="animate-[draw_1.4s_ease-out_both]" />
          <circle cx="172" cy="16" r="5" fill="#30a46c" />
        </svg>
        <p className="text-[10px] font-bold opacity-55">12 Feb tak 75% pe wapas</p>
      </div>
    </div>
  );
}

export const REEL_VISUALS: Readonly<Record<string, readonly ReactNode[]>> = {
  bunty: [<Bars key="1" />, <GoSkip key="2" />, <PhotoScan key="3" />, <MiniCalendar key="4" />, <DayPlan key="5" />, <Changes key="5b" />, <ComebackMini key="5c" />, <LeaveVerdict key="6" />, <Ticket key="7" />, <Chat key="8" />, <Graph key="9" />, <TgMini key="10" />, <Toast key="11" />],
};

/** For a highlight with no illustration yet: the icon, big, on a soft glass disc. */
export function GenericVisual({ icon }: { icon: string }) {
  return (
    <span className="grid size-32 place-items-center rounded-full bg-white/25 text-7xl shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
      {icon}
    </span>
  );
}

/** Card icons per guide, in the order of their `highlights`. */
export const GUIDE_ICONS: Readonly<Record<string, readonly string[]>> = {
  bunty: ['🎯', '🚦', '📸', '🗓️', '🧠', '🔁', '🚀', '🏠', '🚆', '🎙️', '📈', '✈️', '🧩'],
  gilli: ['💰', '🧾', '📉', '🎓'],
  gajju: ['📚', '🗓️', '⏱️', '📝'],
  cheeku: ['💼', '🏆', '📝', '🧠', '🎓', '📄'],
  mausi: ['🍛', '🍳', '🛵', '💧'],
  kachhu: ['🫶', '🏠', '📞'],
};
