'use client';

/** Chill mode and the comeback plan on Today (ADR 0061). */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { WEEKDAY_NAMES, addDays, to12h, weekdayOf, type IsoDate } from '@kyakaru/core/calendar';
import { buntyPrefs } from '@/lib/bunty';
import { buntyClear, buntySay } from '@/lib/bunty-bus';
import { guideSurface } from '@/lib/mascots';
import { isChill, localToday, overallTarget, type AttendanceModel } from '@/lib/model';
import { readData, updateData, useAppData, type AppData } from '@/lib/store';
import { comebackPlan, gapBySubject, setGapWent, startAttending, startChill } from '@/lib/time-away';
import { undoChange } from '@/lib/undo';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const pct = (p: number | null) => (p === null ? '—' : `${Math.floor(p)}%`);

/** One tap, with Undo. */
export function goChill(en: boolean) {
  const before = readData();
  updateData((d) => startChill(d, localToday()));
  const after = readData();
  buntyClear();
  buntySay({ tone: 'ok', title: 'Chill mode on 😴', text: en ? 'No numbers, no nagging. Your routine still works.' : 'Na numbers, na tokna. Routine chalta rahega.' }, { action: { label: 'Undo', run: () => updateData((d) => undoChange(before, after, d)) } });
}
export function goStart(from: IsoDate, en: boolean) {
  const before = readData();
  updateData((d) => startAttending(d, localToday(), from));
  const after = readData();
  buntyClear();
  buntySay({ tone: 'cheer', title: en ? 'Let’s go 🚀' : 'Chal shuru 🚀', text: from > localToday() ? (en ? `Your comeback starts ${fmt(from)}.` : `Comeback ${fmt(from)} se.`) : en ? 'Your comeback plan is ready.' : 'Comeback plan ready hai.' }, { action: { label: 'Undo', run: () => updateData((d) => undoChange(before, after, d)) } });
}

const pill = 'rounded-full px-4 py-3 text-xs font-black tracking-wide uppercase transition-transform duration-300 hover:-translate-y-0.5 active:scale-95';

export function ChillCard({ data, today }: { data: AppData; today: IsoDate }) {
  const en = buntyPrefs(data).lang === 'english';
  const until = data.chill?.until;
  return (
    <section style={guideSurface('bunty')} className="relative overflow-hidden rounded-[28px] p-6 text-white">
      <span aria-hidden className="absolute top-5 right-6 flex gap-1 text-lg font-black text-white/40">
        {['z', 'z', 'z'].map((z, i) => (
          <span key={i} className="animate-bob motion-reduce:animate-none" style={{ animationDelay: `${i * 260}ms`, fontSize: 14 + i * 7 }}>
            {z}
          </span>
        ))}
      </span>
      <p className="text-5xl">🐓</p>
      <h2 className="mt-3 text-3xl leading-[.95] font-black uppercase [font-stretch:125%]">Chill mode</h2>
      <p className="mt-2 text-sm text-white/75">
        {until
          ? en ? `You start ${fmt(until)}. I’m quiet till then.` : `${fmt(until)} se start. Tab tak main chup.`
          : en ? 'No numbers, no nagging. Your routine, holidays and trips still work.' : 'Na numbers, na tokna. Routine, holidays aur trips chalte rahenge.'}
      </p>
      <p className="mt-5 text-[10px] font-bold tracking-[.25em] text-white/55 uppercase">{en ? 'Feel like starting?' : 'Mann kiya start karne ka?'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => goStart(today, en)} className={`${pill} bg-white text-ink`}>
          🚀 {en ? 'Start today' : 'Aaj se start'}
        </button>
        {!until && (
          <button type="button" onClick={() => goStart(addDays(today, 1), en)} className={`${pill} bg-white/15`}>
            {en ? 'From tomorrow' : 'Kal se'}
          </button>
        )}
      </div>
      <p className="mt-4 text-[11px] text-white/55">{en ? 'Colleges can still stop low attendance from sitting exams. Start whenever you like, I’ll plan the way back.' : 'Attendance kam ho toh college exam se rok sakta hai. Jab start karega, wapas aane ka plan main banaunga.'}</p>
    </section>
  );
}

/** The day's classes, nothing to mark. */
export function RoutineList({ date, model, data }: { date: IsoDate; model: AttendanceModel; data: AppData }) {
  const en = buntyPrefs(data).lang === 'english';
  const day = model.sessions.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section className="space-y-2.5">
      <h2 className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">
        Routine · {WEEKDAY_NAMES[weekdayOf(date)]}
      </h2>
      {day.length === 0 && <p className="rounded-[22px] bg-bone-2 p-5 text-sm text-mute">{en ? 'No classes this day 😴' : 'Is din koi class nahi 😴'}</p>}
      <ul className="space-y-2">
        {day.map((s, i) => {
          const sub = data.subjects.find((x) => x.id === s.subjectId);
          const room = data.slots.find((x) => x.id === s.slotId)?.room;
          return (
            <li key={s.slotId} style={{ animationDelay: `${i * 60}ms` }} className="flex items-center gap-3 rounded-[22px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] animate-rise">
              <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: sub?.color }} />
              <span className="w-[64px] shrink-0 text-[11px] leading-tight font-bold text-mute tabular-nums">
                {to12h(s.start)}
                <span className="block text-ink/30">{to12h(s.end)}</span>
              </span>
              <span className="min-w-0 flex-1 leading-tight font-bold">
                {sub?.name ?? 'Class'}
                {(sub?.teacher || room) && <span className="block text-xs font-normal text-mute">{[sub?.teacher, room].filter(Boolean).join(' · ')}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ComebackCard({ data, model, today }: { data: AppData; model: AttendanceModel; today: IsoDate }) {
  const en = buntyPrefs(data).lang === 'english';
  const plan = useMemo(() => comebackPlan(data, model, today), [data, model, today]);
  const gap = useMemo(() => gapBySubject(data, model), [data, model]);
  const [fix, setFix] = useState(false);
  if (!plan || !data.comeback || data.comeback.hidden) return null;
  const o = plan.overall;
  const target = overallTarget(data);
  const name = (id: string) => data.subjects.find((s) => s.id === id)?.code || data.subjects.find((s) => s.id === id)?.name || '?';
  const gone = data.comeback.filled.length;
  return (
    <section id="comeback" style={guideSurface('bunty')} className="scroll-mt-6 space-y-4 rounded-[28px] p-5 text-white">
      <div className="flex items-start gap-3">
        <span className="text-3xl animate-bob">🚀</span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold tracking-[.3em] text-white/55 uppercase">
            {en ? 'Comeback plan · from' : 'Comeback plan ·'} {fmt(data.comeback.from)}
            {en ? '' : ' se'}
          </p>
          <p key={`${o.status}${o.inARow}`} className="mt-1 text-lg leading-tight font-black animate-rise">
            {o.status === 'safe'
              ? en ? `You’re at your ${target}%. Keep going 💪` : `Tu ${target}% pe hai. Aise hi chal 💪`
              : o.status === 'climbing'
                ? en ? `Attend the next ${o.inARow} in a row: back at ${target}% by ${fmt(o.backOn!)}.` : `Agli ${o.inARow} lagatar attend kar: ${fmt(o.backOn!)} tak ${target}% pe wapas.`
                : en ? `${target}% isn’t possible any more. Going to everything gets you ${pct(o.best)}.` : `${target}% ab possible nahi. Sab attend kiya toh ${pct(o.best)} tak.`}
          </p>
        </div>
        <button type="button" aria-label={en ? 'Hide the comeback plan' : 'Comeback plan chhupa'} onClick={() => updateData((d) => (d.comeback ? { ...d, comeback: { ...d.comeback, hidden: true } } : d))} className="grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition-transform hover:rotate-90 hover:text-white">
          ×
        </button>
      </div>
      {o.status === 'out' && (
        <p className="rounded-2xl bg-white/10 px-3 py-2.5 text-xs">
          {en ? 'Talk to your HOD now, not at the end: medical or duty days may still be adjusted. ' : 'HOD se abhi baat kar, end mein nahi: medical ya duty ke din adjust ho sakte hain. '}
          <Link href="/attendance/setup/semester" className="font-bold underline">
            {en ? 'Set a target you can reach' : 'Pahunchne layak target rakh'}
          </Link>
        </p>
      )}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        {[
          { v: pct(o.percent), l: en ? 'Now' : 'Abhi' },
          { v: String(o.remaining), l: en ? 'Left' : 'Baaki' },
          { v: pct(o.best), l: en ? 'Best possible' : 'Max ho sakta' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-white/8 px-1 py-2.5">
            <p key={x.v} className="text-xl leading-none font-black tabular-nums animate-pop">{x.v}</p>
            <p className="mt-1 text-[9px] font-bold tracking-wider text-white/50 uppercase">{x.l}</p>
          </div>
        ))}
      </div>
      <ul className="space-y-1.5">
        {plan.subjects.map((s, i) => (
          <li key={s.subjectId} style={{ animationDelay: `${i * 50}ms` }} className="rounded-2xl bg-white/6 px-3 py-2.5 animate-rise">
            <span className="flex items-center justify-between gap-2 text-sm">
              <b className="min-w-0 truncate">{name(s.subjectId)}</b>
              <span className={`shrink-0 text-xs font-bold ${s.status === 'out' ? 'text-[#ff9b9e]' : s.status === 'safe' ? 'text-[#7ee2a8]' : 'text-white/80'}`}>
                {s.status === 'safe'
                  ? en ? 'On target ✓' : 'Target pe ✓'
                  : s.status === 'out'
                    ? `Max ${pct(s.best)}`
                    : en ? `Next ${s.inARow} · ${fmt(s.backOn!)}` : `Agli ${s.inARow} · ${fmt(s.backOn!)}`}
              </span>
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-white/25" style={{ width: `${s.best ?? 0}%` }}>
                <span className="block h-full rounded-full bg-[#a99bff] transition-[width] duration-700" style={{ width: `${s.best ? (100 * (s.percent ?? 0)) / s.best : 0}%` }} />
              </span>
            </span>
          </li>
        ))}
      </ul>
      {gone > 0 && (
        <div className="rounded-2xl bg-white/8 p-3">
          <button type="button" aria-expanded={fix} onClick={() => setFix((f) => !f)} className="flex w-full items-center gap-2 text-left text-xs">
            <span className="flex-1">
              {en ? `${gone} earlier classes counted as bunked. ` : `Pehle ki ${gone} classes bunk gini hain. `}
              <b>{en ? 'Went to some?' : 'Kuch gaya tha?'}</b>
            </span>
            <span className={`transition-transform duration-500 ${fix ? 'rotate-180' : ''}`}>⌄</span>
          </button>
          {fix && (
            <ul className="mt-3 space-y-2 animate-rise">
              {gap.map((g) => (
                <li key={g.subjectId} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-bold">{name(g.subjectId)}</span>
                  <Step label={`${name(g.subjectId)}: ${en ? 'one less' : 'ek kam'}`} off={g.went === 0} onClick={() => updateData((d) => setGapWent(d, g.keys, g.went - 1))}>−</Step>
                  <span className="w-14 text-center font-black tabular-nums">
                    {g.went}/{g.keys.length}
                  </span>
                  <Step label={`${name(g.subjectId)}: ${en ? 'one more' : 'ek zyada'}`} off={g.went === g.keys.length} onClick={() => updateData((d) => setGapWent(d, g.keys, g.went + 1))}>+</Step>
                </li>
              ))}
              <li className="text-[11px] text-white/55">{en ? 'The totals are what count; which exact days is a guess you can fix on Today.' : 'Total sahi rahega; kaunsa din, wo andaaza hai, Today pe badal sakta hai.'}</li>
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function Step({ children, label, off, onClick }: { children: React.ReactNode; label: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={off} onClick={onClick} className="grid size-9 place-items-center rounded-full bg-white/15 text-lg font-black transition-transform active:scale-90 disabled:opacity-30">
      {children}
    </button>
  );
}

/** Bunty settings: chill mode on or off. */
export function ChillRow() {
  const data = useAppData();
  const today = localToday();
  const en = buntyPrefs(data).lang === 'english';
  const on = isChill(data, today);
  if (!data.semester) return null;
  return (
    <button type="button" aria-pressed={on} onClick={() => (on ? goStart(today, en) : goChill(en))} className={`flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition-all duration-300 ${on ? 'bg-ink text-white' : 'bg-white/60 hover:bg-white'}`}>
      <span className="text-2xl">🛋️</span>
      <span className="flex-1">
        <span className="block font-bold">{on ? (en ? 'Chill mode is on' : 'Chill mode on hai') : en ? 'Not attending? Chill mode' : 'Class nahi jaata? Chill mode'}</span>
        <span className={`text-xs ${on ? 'text-white/70' : 'text-mute'}`}>
          {on ? (en ? 'Tap to start attending from today.' : 'Aaj se start karna hai toh tap kar.') : en ? 'No numbers, no reminders, just your routine. Start any day and Bunty plans your comeback.' : 'Na numbers, na reminders, bas routine. Jis din start kare, Bunty comeback plan banayega.'}
        </span>
      </span>
    </button>
  );
}
