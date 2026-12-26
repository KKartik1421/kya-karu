'use client';

import { useBrowserBunty } from '@/components/browser-bunty';
import { DOWNLOAD, TELEGRAM } from '@/lib/edition';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useRef } from 'react';
import { getFeature } from '@kyakaru/core';
import {
  planDay,
  recommendDay,
  recommendDays,
  sessionKey,
  summarise,
  type Choice,
  type DayClass,
  type DayRecommendation,
  type DaysPlan,
  type SessionStatus,
  type Verdict,
} from '@kyakaru/core/attendance';
import { BOOKING_RULES, WEEKDAY_NAMES, addDays, bookingPlan, classifyDay, to12h, travelDay, weekdayOf, type IsoDate, type PlannedSession } from '@kyakaru/core/calendar';
import { BuntySettingsSheet } from '@/components/bunty-settings';
import { DutySheet, dutyEmoji } from '@/components/duty-sheet';
import { ChillCard, ComebackCard, RoutineList, goChill, goStart } from '@/components/late-start';
import { Button, HomePill } from '@/components/ui';
import { VERDICT, buntyPrefs, buntySays, reactionLine, worst } from '@/lib/bunty';
import { buntySay } from '@/lib/bunty-bus';
import { useBuntyMarked, type BuntyMarked } from '@/lib/bunty-voice';
import { reactionForMark, reactionForPlannedSkip, type SubjectReaction } from '@/lib/bunty-react';
import { exportIsStale } from '@/lib/calendar-export';
import { useBuntyPlan } from '@/lib/bunty-plan';
import { nextTripBooking, tripName } from '@/lib/trips';
import { examPrediction } from '@/lib/exams';
import { guideSurface } from '@/lib/mascots';
import { answerLocal, localAsks } from '@/lib/local-holidays';
import { collegeMin, dutyOn, extraSlotId, isChill, isEnded, leaveOn, lenientAim, localToday, pastUnmarked, planningInputs, swappedFrom, teacherLeavesOn, useModel, type AttendanceModel } from '@/lib/model';
import { isActiveSlot, newId, readData, updateData, useAppData, useHydrated, type AppData, type BuntyLang, type StoredEntry } from '@/lib/store';
import { undoChange } from '@/lib/undo';

type Mark = Exclude<SessionStatus, 'unmarked'>;

const MARKS: { value: Mark; label: string; short: string; on: string }[] = [
  { value: 'attended', label: 'Went', short: '✓', on: 'bg-skip text-white' },
  { value: 'missed', label: 'Bunked', short: '✗', on: 'bg-must text-white' },
  { value: 'cancelled', label: 'No class', short: '⊘', on: 'bg-ink text-white' },
  { value: 'excused', label: 'Leave', short: '✚', on: 'bg-indigo text-white' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

export default function AttendancePage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const model = useModel(data, today);
  const [date, setDate] = useState<IsoDate>(today);
  const bunty = getFeature('attendance').guide;
  const router = useRouter();
  const marked = useBuntyMarked();
  const plan = useWeekPlan(model, data, today);
  const fresh = hydrated && !model.ready && !data.semester && data.subjects.length === 0 && data.slots.length === 0;

  // A first-time student goes straight into setup (ADR 0040): Today has nothing to show yet.
  useEffect(() => {
    if (fresh) router.replace('/attendance/setup');
  }, [fresh, router]);

  // When Bunty marks a different day by voice ("kal OS gaya tha"), Today jumps to it.
  useEffect(() => {
    if (!marked) return;
    const days = [...new Set(marked.keys.map((k) => k.slice(0, 10)))];
    if (days.length === 1 && days[0] !== date) setDate(days[0] as IsoDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marked]);

  if (!hydrated || fresh) return null;

  return (
    <main className="stagger space-y-5">
      <header style={{ '--i': 0 } as React.CSSProperties} className="flex items-center justify-between">
        <div>
          <HomePill className="mb-3" />
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Attendance · with {bunty.name}</p>
          <h1 className="text-[34px] leading-none font-black whitespace-nowrap uppercase sm:text-[40px] [font-stretch:125%]">{date === today ? 'Today' : date < today ? 'Back then' : 'Ahead'}</h1>
        </div>
        <Link
          href="/attendance/setup"
          aria-label="Edit setup"
          className="grid size-14 place-items-center rounded-full bg-bone-2 text-3xl transition-transform duration-500 animate-bob hover:rotate-12"
        >
          {bunty.emoji}
        </Link>
      </header>

      {!model.ready ? (
        <SetupPrompt data={data} />
      ) : isChill(data, today) ? (
        <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start lg:gap-8 lg:space-y-0">
          <div className="space-y-5 lg:sticky lg:top-10">
            <ChillCard data={data} today={today} />
            <Tools data={data} model={model} />
          </div>
          <div className="space-y-5">
            <DateStrip date={date} today={today} model={model} data={data} onPick={setDate} />
            <RoutineList key={date} date={date} model={model} data={data} />
          </div>
        </div>
      ) : (
        // On a phone the day's classes come right after the numbers, before the workspace and tools.
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start lg:gap-8">
          <div className="contents lg:sticky lg:top-10 lg:block lg:space-y-5">
            <div className="space-y-5">
              <Overall model={model} data={data} />
              <ComebackCard data={data} model={model} today={today} />
            </div>
            <div className="order-1 space-y-5">
              <BuntyWeek plan={plan} model={model} data={data} today={today} date={date} onPick={setDate} />
              <Tools data={data} model={model} />
            </div>
          </div>
          <div className="space-y-5">
            <LocalAsk data={data} today={today} />
            <ForgotNudge model={model} data={data} today={today} onJump={setDate} />
            <DateStrip date={date} today={today} model={model} data={data} onPick={setDate} />
            <DayView key={date} date={date} today={today} model={model} data={data} marked={marked} plan={plan} />
          </div>
        </div>
      )}
    </main>
  );
}

function SetupPrompt({ data }: { data: AppData }) {
  const started = !!data.semester || data.subjects.length > 0;
  return (
    <section style={{ '--i': 1, ...guideSurface('bunty') } as React.CSSProperties} className="space-y-4 rounded-[28px] p-6 text-white">
      <p className="text-5xl animate-bob">🐓</p>
      <h2 className="text-3xl leading-[.95] font-black uppercase [font-stretch:125%]">
        {started ? 'Almost there' : 'Set up your'}
        <br />
        <span className="text-[#a99bff]">{started ? 'finish setup' : 'semester'}</span>
      </h2>
      <p className="text-sm text-white/70">Semester dates, subjects, your weekly timetable and holidays. About 3 minutes, and then Bunty tells you which classes you can skip.</p>
      <Link href="/attendance/setup" className="block">
        <Button variant="accent" className="w-full">
          {started ? 'Continue setup →' : "Let's go →"}
        </Button>
      </Link>
    </section>
  );
}

function Overall({ model, data }: { model: AttendanceModel; data: AppData }) {
  const overall = summarise(model.overall!);
  // Safe bunks plan around saved trips (spec §4.6); the % is today's real number.
  const bunks = summarise(model.planOverall!).safeSkips;
  const trip = model.planned.length > 0;
  const pct = overall.percent ?? 100;
  const min = model.overall!.minPercent; // the student's target (ADR 0021)
  const college = collegeMin(data);
  const below = overall.percent !== null && overall.percent < college;
  return (
    <section style={{ '--i': 1 } as React.CSSProperties} className="rounded-[28px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[64px] leading-none font-black tracking-tight tabular-nums [font-stretch:110%]">
            {overall.percent === null ? '—' : Math.floor(pct)}
            <span className="text-2xl">%</span>
          </p>
          <p className="mt-1 text-[10px] font-bold tracking-[.25em] text-mute uppercase">
            Overall · college {college}%{min !== college ? ` · my target ${min}%` : ''}
          </p>
        </div>
        <div className="text-right">
          <p key={bunks} className="text-[44px] leading-none font-black text-indigo tabular-nums animate-pop">
            {bunks}
          </p>
          <p className="mt-1 text-[10px] font-bold tracking-[.25em] text-mute uppercase">Safe bunks left</p>
          <p className="text-[10px] text-mute">{trip ? `after your 🏠 trip · ${min}%` : `to stay at ${min}%`}</p>
        </div>
      </div>
      <div className="relative mt-5 h-2.5 rounded-full bg-ink/8">
        <div className="absolute inset-y-0 left-0 origin-left rounded-full bg-ink transition-[width] duration-700 animate-fill" style={{ width: `${pct}%` }} />
        <div className="absolute -inset-y-1.5 w-0.5 rounded bg-must" style={{ left: `${college}%` }} title={`College minimum ${college}%`} />
        {min !== college && <div className="absolute -inset-y-1.5 w-0.5 rounded bg-indigo" style={{ left: `${min}%` }} title={`My target ${min}%`} />}
      </div>
      {!overall.meetsMinimum && overall.classesToRecover !== null && (
        <p className="mt-3 text-sm font-semibold text-must">
          Below {min}%. Attend the next {overall.classesToRecover} classes in a row to get back.
        </p>
      )}
      {min < college && (
        <p className={`mt-3 rounded-2xl px-3 py-2 text-xs ${below ? 'bg-must/10 font-semibold text-must' : 'bg-call/15 text-ink'}`}>
          ⚠ Your target {min}% is below the college&apos;s {college}%. Below {college}% the college may not let you sit exams.{' '}
          <Link href="/attendance/setup/semester" className="font-bold underline">
            Change
          </Link>
        </p>
      )}
    </section>
  );
}

function ForgotNudge({ model, data, today, onJump }: { model: AttendanceModel; data: AppData; today: IsoDate; onJump: (d: IsoDate) => void }) {
  const missing = pastUnmarked(model, data, today);
  const en = buntyPrefs(data).lang === 'english';
  if (missing.length === 0) return null;
  const first = missing[0]!.date;
  const nudge = (
    <button
      style={{ '--i': 2 } as React.CSSProperties}
      onClick={() => onJump(first)}
      className="flex w-full items-center gap-3 rounded-[20px] bg-call/15 px-4 py-3 text-left transition-transform hover:-translate-y-0.5"
    >
      <span className="text-xl">📝</span>
      <span className="flex-1 text-sm">
        <b>{missing.length} past class{missing.length === 1 ? '' : 'es'}</b> not marked yet. Numbers are only as good as your marks.
      </span>
      <span className="text-xs font-bold tracking-wider uppercase">Fix →</span>
    </button>
  );
  if (missing.length < 10) return nudge;
  // Weeks with nothing marked: probably wasn't going (ADR 0061).
  const chip = 'flex-1 rounded-full px-3 py-2.5 text-[11px] font-black transition-transform duration-300 hover:-translate-y-0.5 active:scale-95';
  return (
    <div className="space-y-2">
      {nudge}
      <div className="flex gap-2">
        <button type="button" onClick={() => goStart(today, en)} className={`${chip} bg-indigo text-white`}>
          🚀 {en ? 'Didn’t go. Starting today' : 'Nahi gaya tha, aaj se start'}
        </button>
        <button type="button" onClick={() => goChill(en)} className={`${chip} bg-ink/8`}>
          😴 {en ? 'Not going. Chill mode' : 'Jaana nahi, chill mode'}
        </button>
      </div>
    </div>
  );
}

function DateStrip({ date, today, model, data, onPick }: { date: IsoDate; today: IsoDate; model: AttendanceModel; data: AppData; onPick: (d: IsoDate) => void }) {
  const start = addDays(date, -((weekdayOf(date) + 6) % 7)); // Monday of the selected week
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const rules = model.rules!;
  return (
    <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-2">
      <div className="flex items-center justify-between">
        <button aria-label="Previous week" onClick={() => onPick(addDays(date, -7))} className="grid size-9 place-items-center rounded-full bg-white/60 hover:bg-white">
          ‹
        </button>
        <button onClick={() => onPick(today)} className="text-sm font-black uppercase [font-stretch:115%]">
          {fmt(date)}
          {date !== today && <span className="ml-2 rounded-full bg-indigo px-2 py-0.5 text-[10px] text-white">Today →</span>}
        </button>
        <button aria-label="Next week" onClick={() => onPick(addDays(date, 7))} className="grid size-9 place-items-center rounded-full bg-white/60 hover:bg-white">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const info = classifyDay(d, rules, model.entries);
          const sessions = model.sessions.filter((s) => s.date === d);
          const marked = sessions.filter((s) => data.marks[sessionKey(s.date, s.slotId)]).length;
          const on = d === date;
          const off = !info.isWorkingDay;
          return (
            <button
              key={d}
              onClick={() => onPick(d)}
              aria-pressed={on}
              aria-label={`${fmt(d)}${info.entry ? `: ${info.entry.name}` : ''}`}
              className={`flex flex-col items-center gap-1 rounded-2xl py-2 transition-all duration-300 ${
                on ? 'scale-105 bg-ink text-white shadow-[0_10px_24px_rgb(11_11_11/0.2)]' : off ? 'text-mute/60' : 'bg-white/60 hover:bg-white'
              }`}
            >
              <span className="text-[10px] font-bold uppercase">{WEEKDAY_NAMES[weekdayOf(d)].slice(0, 2)}</span>
              <span className={`text-lg leading-none font-black tabular-nums ${d === today && !on ? 'text-indigo' : ''}`}>{Number(d.slice(8, 10))}</span>
              <span
                className={`size-1.5 rounded-full ${
                  info.status === 'holiday' || info.status === 'vacation'
                    ? 'bg-indigo'
                    : sessions.length === 0
                      ? 'bg-transparent'
                      : marked === sessions.length
                        ? on
                          ? 'bg-white'
                          : 'bg-ink'
                        : d < today
                          ? 'bg-call'
                          : on
                            ? 'bg-white/30'
                            : 'bg-ink/15'
                }`}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function DayView({ date, today, model, data, marked, plan }: { date: IsoDate; today: IsoDate; model: AttendanceModel; data: AppData; marked: BuntyMarked | null; plan: DaysPlan }) {
  const info = classifyDay(date, model.rules!, model.entries);
  // Classes Bunty just marked by voice light up for a moment (ADR 0040).
  const [flash, setFlash] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (!marked || Date.now() - marked.at > 2500) return;
    const keys = new Set(marked.keys.filter((k) => k.startsWith(date)));
    if (keys.size === 0) return;
    setFlash(keys);
    document.querySelector(`[data-session="${[...keys][0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const t = setTimeout(() => setFlash(new Set()), 2600);
    return () => clearTimeout(t);
  }, [marked, date]);
  const sessions = model.sessions.filter((s) => s.date === date);
  const subject = (id: string) => data.subjects.find((s) => s.id === id);
  const markOf = (s: PlannedSession) => data.marks[sessionKey(s.date, s.slotId)];
  const lang = buntyPrefs(data).lang;
  // Bunty's suggestion for each class not marked yet: from the week plan, or this day alone further ahead.
  const planned = plan.days.find((d) => d.date === date);
  const duty = dutyOn(data, date);
  const [dutyOpen, setDutyOpen] = useState(false);
  const dayRec = useMemo(() => dayRecommendation(model, data, date, today, duty ? [] : sessions.filter((s) => !markOf(s)), planned?.recommendation), [model, data, date, today, planned]);
  const verdictOf = (s: PlannedSession): Verdict | undefined => dayRec?.classes.find((c) => c.classId === s.slotId)?.verdict;
  const withAdvice = (advice: AppData['advice'], s: PlannedSession, m: Mark | null) => {
    const key = sessionKey(s.date, s.slotId);
    const next = { ...advice };
    const v = verdictOf(s);
    if (m === null) delete next[key];
    else if (v && !next[key]) next[key] = v;
    return next;
  };
  const isImportant = (s: PlannedSession) => data.important?.[sessionKey(s.date, s.slotId)] === true;
  const toggleImportant = (s: PlannedSession) =>
    updateData((d) => {
      const important = { ...d.important };
      const key = sessionKey(s.date, s.slotId);
      if (important[key]) delete important[key];
      else important[key] = true;
      return { ...d, important };
    });
  const tell = (r: SubjectReaction | undefined | null, before: AppData) => {
    if (!r) return;
    const line = reactionLine(r.reaction, r.name, lang);
    const after = readData();
    buntySay(line, line.tone === 'danger' || line.tone === 'warn' ? { action: { label: lang === 'english' ? 'Undo' : 'Undo kar', run: () => updateData((d) => undoChange(before, after, d)) } } : {});
  };
  const [swapOpen, setSwapOpen] = useState<string | null>(null);
  const away = teacherLeavesOn(data, date);
  const setMark = (s: PlannedSession, m: Mark | null) => {
    const reaction = reactionForMark(data, model, s, m, today);
    // "No class" may mean the teacher is away for longer (ADR 0057): one tap to add it.
    if (m === 'cancelled' && date <= today && !(data.teacherLeaves ?? []).some((l) => l.to > date && l.subjectIds.includes(s.subjectId))) {
      const who = subject(s.subjectId);
      setTimeout(
        () =>
          buntySay(
            {
              tone: 'ok',
              title: lang === 'english' ? `${who?.teacher ?? 'Teacher'} away for longer?` : `${who?.teacher ?? 'Sir/Ma’am'} aage bhi nahi aayenge?`,
              text: lang === 'english' ? 'Tell me the days and I drop their classes from the plan.' : 'Kitne din, bata de. Bunty unki classes plan se hata dega.',
            },
            { action: { label: lang === 'english' ? 'Add teacher leave' : 'Haan, add kar', run: () => window.location.assign(`/attendance/setup/calendar?teacher=${s.subjectId}&from=${addDays(date, 1)}`) } },
          ),
        900,
      );
    }
    const before = readData();
    updateData((d) => {
      const marks = { ...d.marks };
      const key = sessionKey(s.date, s.slotId);
      if (m === null) delete marks[key];
      else marks[key] = m;
      return { ...d, marks, advice: withAdvice(d.advice, s, m) };
    });
    tell(reaction, before);
  };
  const markAll = (m: Mark) => {
    const reactions = sessions.map((s) => reactionForMark(data, model, s, m, today)).filter((r): r is SubjectReaction => r !== null);
    const before = readData();
    updateData((d) => {
      const marks = { ...d.marks };
      let advice = d.advice;
      for (const s of sessions) {
        marks[sessionKey(s.date, s.slotId)] = m;
        advice = withAdvice(advice, s, m);
      }
      return { ...d, marks, advice };
    });
    tell(worst(reactions), before);
  };

  if (sessions.length === 0) {
    return (
      <section style={{ '--i': 4 } as React.CSSProperties} className="rounded-[24px] bg-indigo/10 p-6 text-center">
        <p className="text-4xl animate-bob">{info.status === 'holiday' ? '🪔' : info.status === 'exam-period' ? '📝' : info.status === 'outside-semester' ? '🌙' : '😴'}</p>
        <p className="mt-2 text-lg font-black uppercase [font-stretch:115%]">{info.entry?.name ?? (info.status === 'outside-semester' ? 'Outside the semester' : 'No classes')}</p>
        <p className="text-sm text-mute">{info.isWorkingDay ? (away.length ? 'The teachers are on leave, so nothing counts today.' : 'Nothing in your timetable for this day.') : 'Enjoy. This day does not count.'}</p>
        {away.length > 0 && <TeacherAwayNote data={data} away={away} />}
        <DayChange date={date} today={today} info={info} data={data} hasClasses={false} />
        <ExtraClassButton date={date} data={data} lang={lang} />
      </section>
    );
  }

  const canPlan = date >= today && !duty && sessions.some((s) => !markOf(s));
  const plannerModel = { ...model, inputs: planned ? { ...planned.before } : planningInputs(model, date) };
  const trip = leaveOn(data, date);

  return (
    <section style={{ '--i': 4 } as React.CSSProperties} className="space-y-4">
      {trip && date >= today && (
        <Link href="/attendance/leave" className="flex items-center gap-3 rounded-[20px] bg-indigo/10 px-4 py-3 text-sm transition-transform hover:-translate-y-0.5">
          <span className="text-2xl animate-bob">🏠</span>
          <span className="flex-1">
            <b>{trip.name}</b> is planned for this day. Bunty already counts these classes as bunked.
          </span>
          <span className="text-xs font-bold tracking-wider uppercase">Edit →</span>
        </Link>
      )}
      {duty && (
        <button type="button" onClick={() => setDutyOpen(true)} className="flex w-full items-center gap-3 rounded-[20px] bg-skip/12 px-4 py-3 text-left text-sm transition-transform animate-rise hover:-translate-y-0.5">
          <span className="text-2xl animate-bob">{dutyEmoji(duty.name)}</span>
          <span className="flex-1">
            <b>{duty.name}</b>:{' '}
            {duty.credit === 'attended'
              ? date <= today
                ? lang === 'english' ? 'attendance given for this day.' : 'is din ki attendance mil gayi.'
                : lang === 'english' ? 'attendance will be given. Nothing to decide.' : 'attendance milegi. Kuch decide nahi karna.'
              : lang === 'english' ? 'these classes go in as leave.' : 'ye classes leave mein.'}
          </span>
          <span className="text-xs font-bold tracking-wider uppercase">{lang === 'english' ? 'Edit' : 'Badlo'} →</span>
        </button>
      )}
      {dutyOpen && <DutySheet initial={duty ? { id: duty.id } : { from: date }} onClose={() => setDutyOpen(false)} />}
      {away.length > 0 && <TeacherAwayNote data={data} away={away} />}
      {canPlan && <Planner key={sessions.map((s) => (isImportant(s) ? 1 : 0)).join("")} sessions={sessions.filter((s) => !markOf(s))} model={plannerModel} data={data} />}

      <div>
        <h2 className="flex items-center justify-between text-[10px] font-bold tracking-[.3em] text-mute uppercase">
          <span>{date <= today ? 'Mark your classes' : 'Classes that day'}</span>
          <span>{sessions.filter((s) => markOf(s)).length}/{sessions.length} marked</span>
        </h2>
        <ul className="mt-3 space-y-2.5">
          {sessions.map((s, i) => {
            const sub = subject(s.subjectId);
            const input = model.inputs[s.subjectId];
            const sum = input ? summarise(input) : null;
            const bunksLeft = summarise(plannerModel.inputs[s.subjectId] ?? input!).safeSkips;
            const mark = markOf(s);
            return (
              <li
                key={s.slotId}
                data-session={sessionKey(s.date, s.slotId)}
                style={{ animationDelay: `${200 + i * 70}ms` }}
                className={`relative scroll-mt-24 overflow-hidden rounded-[22px] bg-bone-2 shadow-[0_1px_0_var(--color-line)] ${
                  flash.has(sessionKey(s.date, s.slotId)) ? 'animate-[buntyMark_1.4s_cubic-bezier(.16,1,.3,1)] outline-2 outline-indigo' : 'animate-rise'
                }`}
              >
                {flash.has(sessionKey(s.date, s.slotId)) && (
                  <span className="absolute top-2 right-12 z-10 rounded-full bg-indigo px-2.5 py-1 text-[10px] font-black tracking-wider text-white uppercase animate-pop" aria-live="polite">
                    🐓 Bunty marked
                  </span>
                )}
                <div className="flex items-center gap-3 p-4 pb-3">
                  <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: sub?.color }} />
                  <span className="w-[58px] shrink-0 text-[11px] leading-tight font-bold text-mute tabular-nums">
                    {to12h(s.start)}
                    <span className="block text-ink/30">{to12h(s.end)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="leading-tight font-bold">{sub?.name ?? 'Deleted subject'}</span>
                      {swappedFrom(data, s) && (
                        <span className="rounded-full bg-call/25 px-2 py-0.5 text-[9px] font-black tracking-wider text-[#8a5a00] uppercase">
                          🔁 {lang === 'english' ? 'instead of' : 'ki jagah'} {subject(swappedFrom(data, s)!)?.code || subject(swappedFrom(data, s)!)?.name}
                        </span>
                      )}
                      {s.slotId.startsWith('extra-') && (
                        <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-[9px] font-black tracking-wider text-indigo uppercase">
                          {data.extraClasses?.find((x) => extraSlotId(x.id) === s.slotId)?.label ?? 'Extra'}
                        </span>
                      )}
                      {!mark && verdictOf(s) && (
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-black tracking-[.1em] uppercase ${VERDICT[verdictOf(s)!].className}`} title="Bunty's suggestion">
                          🐓 {VERDICT[verdictOf(s)!].label}
                        </span>
                      )}
                    </span>
                    {sum && (
                      <span className="block text-xs text-mute">
                        {sum.percent === null ? 'No classes yet' : `${Math.floor(sum.percent)}%`} ·{' '}
                        {sub?.relaxed ? (
                          <b className="text-skip">😎 chill prof, not checked</b>
                        ) : sum.meetsMinimum ? (
                          `${bunksLeft} bunk${bunksLeft === 1 ? '' : 's'} left`
                        ) : (
                          <b className="text-must">{sum.classesToRecover === null ? 'can’t reach min' : `below min · go to next ${sum.classesToRecover}`}</b>
                        )}
                        {s.weight > 1 ? ` · counts ×${s.weight}` : ''}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwapOpen(swapOpen === s.slotId ? null : s.slotId)}
                    aria-expanded={swapOpen === s.slotId}
                    aria-label={lang === 'english' ? 'A different class happened in this slot' : 'Is slot mein koi aur class hui'}
                    title={lang === 'english' ? 'Swapped? A different class happened here' : 'Class badli? Is time koi aur class hui'}
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-base transition-all duration-300 hover:scale-110 ${swapOpen === s.slotId || swappedFrom(data, s) ? 'bg-call/25' : 'text-ink/25 grayscale hover:bg-ink/5 hover:grayscale-0'}`}
                  >
                    <span className={`inline-block transition-transform duration-500 ${swapOpen === s.slotId ? 'rotate-180' : ''}`}>🔁</span>
                  </button>
                  <button
                    onClick={() => toggleImportant(s)}
                    aria-pressed={isImportant(s)}
                    aria-label={isImportant(s) ? 'Unflag test or viva' : 'Flag a test or viva in this class'}
                    title="Test / viva / submission in this class"
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-base transition-all duration-300 hover:scale-110 ${
                      isImportant(s) ? 'bg-call/25 shadow-[0_0_0_2px_var(--color-call)] animate-pop' : 'text-ink/25 grayscale hover:bg-ink/5 hover:grayscale-0'
                    }`}
                  >
                    ⭐
                  </button>
                </div>
                {swapOpen === s.slotId && <SwapPanel s={s} day={sessions} data={data} lang={lang} onDone={() => setSwapOpen(null)} />}
                {isImportant(s) && <p className="-mt-1 px-4 pb-2 text-[11px] font-bold text-[#a86a00]">⭐ Test / viva today: Bunty says go</p>}
                {mark && data.advice?.[sessionKey(s.date, s.slotId)] && <AdviceNote advice={data.advice[sessionKey(s.date, s.slotId)]!} mark={mark} lang={lang} />}
                {s.slotId.startsWith('extra-') && (
                  <button
                    type="button"
                    onClick={() => removeExtra(s.slotId.slice(6), sessionKey(s.date, s.slotId))}
                    className="-mt-1 px-4 pb-2 text-[11px] font-bold text-mute underline decoration-dotted hover:text-must"
                  >
                    ✕ {lang === 'english' ? 'Remove this' : 'Ye hatao'}
                  </button>
                )}
                <div className="grid grid-cols-4 gap-1 border-t border-line p-1.5">
                  {MARKS.map((m) => {
                    const on = mark === m.value;
                    return (
                      <button
                        key={m.value}
                        onClick={() => setMark(s, on ? null : m.value)}
                        aria-pressed={on}
                        className={`flex h-10 items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-all duration-300 active:scale-95 ${
                          on ? `${m.on} scale-[1.03] shadow-sm` : 'text-mute hover:bg-ink/5 hover:text-ink'
                        }`}
                      >
                        <span className={on ? 'animate-pop' : ''}>{m.short}</span> {m.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        {date <= today && (
          <div className="mt-3 flex gap-2">
            <Button variant="soft" className="h-10 flex-1 text-[11px]" onClick={() => markAll('attended')}>
              ✓ Went to all
            </Button>
            <Button variant="soft" className="h-10 flex-1 text-[11px]" onClick={() => markAll('missed')}>
              ✗ Bunked all
            </Button>
          </div>
        )}
        <DayChange date={date} today={today} info={info} data={data} hasClasses {...(duty ? {} : { onDuty: () => setDutyOpen(true) })} />
        <ExtraClassButton date={date} data={data} lang={lang} />
      </div>
    </section>
  );
}

function removeExtra(id: string, key: string) {
  updateData((d) => {
    const { [key]: _m, ...marks } = d.marks;
    const { [key]: _a, ...advice } = d.advice ?? {};
    return { ...d, extraClasses: (d.extraClasses ?? []).filter((x) => x.id !== id), marks, advice };
  });
}

/** Bunty's suggestions for one day's unmarked classes (null for past days). */
function dayRecommendation(model: AttendanceModel, data: AppData, date: IsoDate, today: IsoDate, open: PlannedSession[], fromPlan?: DayRecommendation): DayRecommendation | null {
  if (fromPlan) return fromPlan;
  if (date < today || open.length === 0) return null;
  const inputs = planningInputs(model, date);
  const classes = open.filter((s) => inputs[s.subjectId] && inputs[s.subjectId]!.remaining >= s.weight).map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(data.important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) }));
  if (classes.length === 0) return null;
  return recommendDay(inputs, classes, { reserve: data.semester?.reserve ?? 2 });
}

/** Bunty's plan from today to the last class day: shared with the graph (lib/bunty-plan.ts). */
const useWeekPlan = useBuntyPlan;

/** After marking: what Bunty had suggested, and whether the student went with it (ADR 0042). */
function AdviceNote({ advice, mark, lang }: { advice: Verdict; mark: Mark; lang: BuntyLang }) {
  if (mark !== 'attended' && mark !== 'missed') return null;
  const en = lang === 'english';
  const went = mark === 'attended';
  const said = en ? `Bunty said ${VERDICT[advice].label.toLowerCase()}` : `Bunty: ${VERDICT[advice].label.toLowerCase()}`;
  const [tone, text] =
    advice === 'can-skip'
      ? went
        ? ['bg-skip/12 text-skip', en ? 'you went anyway. That bunk is saved for later 💪' : 'tu phir bhi gaya. Woh bunk baad ke liye bacha 💪']
        : ['bg-skip/12 text-skip', en ? 'you skipped, as planned ✓' : 'tune skip kiya, plan ke hisaab se ✓']
      : advice === 'must-go'
        ? went
          ? ['bg-skip/12 text-skip', en ? 'you went ✓' : 'tu gaya ✓']
          : ['bg-must/12 text-must', en ? 'you bunked. Go to the next ones ⚠' : 'tune bunk kiya. Agli classes mat chhodna ⚠']
        : went
          ? ['bg-call/15 text-[#a86a00]', en ? 'you went ✓' : 'tu gaya ✓']
          : ['bg-call/15 text-[#a86a00]', en ? 'you skipped. Used a spare bunk' : 'tune skip kiya. Ek bunk gaya'];
  return (
    <p className={`mx-4 mb-2 -mt-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold ${tone}`}>
      🐓 {said} · {text}
    </p>
  );
}

const EXTRA_KINDS = ['Extra class', 'Workshop', 'Seminar', 'Test', 'Other'] as const;

/** Anything outside the timetable that gave attendance: an extra class, a workshop… (ADR 0042, 0043). */
/** "Sharma sir on leave · DBMS doesn't count today" (ADR 0057). */
function TeacherAwayNote({ data, away }: { data: AppData; away: ReturnType<typeof teacherLeavesOn> }) {
  const names = (ids: readonly string[]) => ids.map((id) => data.subjects.find((s) => s.id === id)).filter(Boolean).map((s) => s!.code || s!.name).join(', ');
  return (
    <Link href="/attendance/setup/calendar#teacher" className="mt-3 flex items-center gap-3 rounded-[20px] bg-white/80 px-4 py-3 text-left text-sm shadow-sm transition-transform hover:-translate-y-0.5">
      <span className="text-2xl animate-bob">👨‍🏫</span>
      <span className="flex-1">
        {away.map((l) => (
          <span key={l.id} className="block">
            <b>{l.teacher ?? 'Teacher'}</b> on leave · {names(l.subjectIds)} doesn&apos;t count
          </span>
        ))}
      </span>
      <span className="text-xs font-bold tracking-wider uppercase">Edit →</span>
    </Link>
  );
}

/**
 * Class swap (ADR 0057): "is time pe kaunsi class hui?". The slot counts for the subject
 * actually taught; then Bunty offers the other half of a two-way swap on the same day.
 */
function SwapPanel({ s, day, data, lang, onDone }: { s: PlannedSession; day: PlannedSession[]; data: AppData; lang: BuntyLang; onDone: () => void }) {
  const en = lang === 'english';
  const key = sessionKey(s.date, s.slotId);
  const planned = data.slots.find((x) => x.id === s.slotId)?.subjectId ?? s.subjectId;
  const [gave, setGave] = useState<string | null>(null);
  const name = (id: string) => data.subjects.find((x) => x.id === id)?.code || data.subjects.find((x) => x.id === id)?.name || '?';
  const chip = 'rounded-full px-3 py-1.5 text-[11px] font-bold transition-all duration-300 active:scale-95';
  const setSwap = (k: string, subjectId: string | null, timetable: string) =>
    updateData((d) => {
      const swaps = { ...d.swaps };
      if (subjectId === null || subjectId === timetable) delete swaps[k];
      else swaps[k] = subjectId;
      return { ...d, swaps };
    });
  const pick = (id: string) => {
    setSwap(key, id, planned);
    if (id === planned) return onDone();
    setGave(planned);
  };
  // The other half: a slot the same day that went to the subject that lost this one.
  const others = gave ? day.filter((x) => x.slotId !== s.slotId && x.subjectId !== gave) : [];
  return (
    <div className="mx-3 mb-2 space-y-2.5 rounded-[18px] bg-call/10 p-3 animate-rise">
      {gave === null ? (
        <>
          <p className="text-[11px] font-bold text-ink/70">{en ? `Which class happened at ${to12h(s.start)}?` : `${to12h(s.start)} pe kaunsi class hui?`}</p>
          <div className="flex flex-wrap gap-1.5">
            {data.subjects
              .filter((x) => x.id !== s.subjectId && (!x.endedOn || x.endedOn >= s.date))
              .map((x) => (
                <button key={x.id} type="button" onClick={() => pick(x.id)} className={`${chip} bg-white text-ink hover:-translate-y-0.5`}>
                  <span className="mr-1 inline-block size-2 rounded-full" style={{ background: x.color }} />
                  {x.code || x.name}
                </button>
              ))}
            {s.subjectId !== planned && (
              <button type="button" onClick={() => pick(planned)} className={`${chip} bg-ink text-white`}>
                ↩ {name(planned)} ({en ? 'timetable' : 'timetable wala'})
              </button>
            )}
          </div>
          <p className="text-[10px] text-mute">{en ? 'It counts for that subject; mark it as usual. Changing every week? Edit the timetable instead.' : 'Ye us subject mein ginega, mark waise hi kar. Har hafte badla hai? Timetable mein badal.'}</p>
        </>
      ) : (
        <>
          <p className="text-[11px] font-bold text-ink/70">
            ✅ {en ? `Counted for ${name(s.subjectId)}.` : `${name(s.subjectId)} mein gina.`} {others.length > 0 && (en ? `Did ${name(gave)} happen in another slot today?` : `Aur ${name(gave)} aaj kisi aur slot mein hua?`)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {others.map((x) => (
              <button
                key={x.slotId}
                type="button"
                onClick={() => {
                  setSwap(sessionKey(x.date, x.slotId), gave, data.slots.find((y) => y.id === x.slotId)?.subjectId ?? x.subjectId);
                  onDone();
                }}
                className={`${chip} bg-white text-ink hover:-translate-y-0.5`}
              >
                {to12h(x.start)} · {name(x.subjectId)} → {name(gave)}
              </button>
            ))}
            <button type="button" onClick={onDone} className={`${chip} bg-ink text-white`}>
              {others.length ? (en ? 'No, done' : 'Nahi, ho gaya') : en ? 'Done' : 'Ho gaya'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ExtraClassButton({ date, data, lang }: { date: IsoDate; data: AppData; lang: BuntyLang }) {
  const [open, setOpen] = useState(false);
  const en = lang === 'english';
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [start, setStart] = useState('10:00');
  const [hours, setHours] = useState(1);
  const [weight, setWeight] = useState(1);
  const [label, setLabel] = useState<string | null>(null);
  if (data.subjects.length === 0 || (data.semester && (date < data.semester.start || date > data.semester.lastTeachingDay))) return null;
  const chip = 'rounded-full px-3 py-1.5 text-[11px] font-bold transition-all duration-300 active:scale-95';
  const end = (() => {
    const [h, m] = start.split(':').map(Number);
    const total = Math.min(23 * 60 + 59, (h ?? 0) * 60 + (m ?? 0) + hours * 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  })();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${chip} mt-3 bg-white/80 text-ink shadow-sm hover:-translate-y-0.5`}>
        ➕ {en ? 'Something extra? Class, workshop…' : 'Kuch extra hua? Class, workshop…'}
      </button>
    );
  }
  return (
    <div className="mt-3 space-y-3 rounded-[20px] bg-white/80 p-4 text-left shadow-sm animate-rise">
      <p className="text-[11px] font-bold tracking-[.2em] text-mute uppercase">{en ? 'Something extra' : 'Kuch extra'} · {fmt(date)}</p>
      <p className="-mb-1 text-[11px] text-mute">{en ? 'What was it? Optional, skip if unsure.' : 'Kya tha? Optional, pata nahi toh chhod de.'}</p>
      <div className="flex flex-wrap gap-1.5">
        {EXTRA_KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={label === k} onClick={() => setLabel(label === k ? null : k)} className={`${chip} ${label === k ? 'bg-indigo text-white' : 'bg-bone-2 text-mute hover:text-ink'}`}>
            {k}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-mute">{en ? 'Which subject got the attendance?' : 'Attendance kis subject mein lagi?'}</p>
      <div className="flex flex-wrap gap-1.5">
        {data.subjects.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={subjectId === s.id}
            onClick={() => setSubjectId(s.id)}
            className={`${chip} ${subjectId === s.id ? 'text-white' : 'bg-bone-2 text-ink'}`}
            style={subjectId === s.id ? { background: s.color } : undefined}
          >
            {s.code || s.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <label className="flex items-center gap-1.5">
          {en ? 'Starts' : 'Shuru'}
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="rounded-xl bg-bone-2 px-2 py-1.5" />
        </label>
        {[1, 2, 3].map((h) => (
          <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)} className={`${chip} ${hours === h ? 'bg-ink text-white' : 'bg-bone-2 text-mute'}`}>
            {h} {en ? (h === 1 ? 'hour' : 'hours') : 'ghanta'}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-mute">
        {en ? 'Counts as' : 'Kitni classes gine'}
        {[1, 2, 3].map((w) => (
          <button key={w} type="button" aria-pressed={weight === w} onClick={() => setWeight(w)} className={`${chip} ${weight === w ? 'bg-ink text-white' : 'bg-bone-2 text-mute'}`}>
            ×{w}
          </button>
        ))}
      </div>
      <p className="text-xs font-bold tabular-nums text-mute">
        {to12h(start)} – {to12h(end)}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Button
          variant="accent"
          className="h-10 min-w-0 px-3 text-[11px]"
          disabled={!subjectId}
          onClick={() => {
            if (!subjectId) return;
            updateData((d) => ({ ...d, extraClasses: [...(d.extraClasses ?? []), { id: newId('extra'), date, subjectId, start, end, weight, ...(label ? { label } : {}) }] }));
            setOpen(false);
          }}
        >
          {en ? 'Add' : 'Jod do'}
        </Button>
        <Button variant="soft" className="h-10 px-3 text-[11px]" onClick={() => setOpen(false)}>
          {en ? 'Cancel' : 'Rehne de'}
        </Button>
      </div>
    </div>
  );
}

/**
 * Bunty's plan for the next 7 days, plus every subject's numbers (ADR 0042). It updates the
 * moment a class is marked: go to a class he said you could skip, and that bunk is saved for later.
 */
type PlanRange = 'week' | 'month' | 'semester';

function sliceTotals(days: DaysPlan['days']) {
  let skip = 0;
  let go = 0;
  let must = 0;
  for (const d of days)
    for (const c of d.recommendation.classes) {
      const w = 1;
      if (c.recommend === 'skip') skip += w;
      else go += w;
      if (c.verdict === 'must-go') must += w;
    }
  return { skip, go, must };
}

function BuntyWeek({ plan: full, model, data, today, date, onPick }: { plan: DaysPlan; model: AttendanceModel; data: AppData; today: IsoDate; date: IsoDate; onPick: (d: IsoDate) => void }) {
  const lang = buntyPrefs(data).lang;
  const en = lang === 'english';
  const [range, setRange] = useState<PlanRange>('week');
  // Starts as a button; opens into Bunty's workspace (ADR 0043).
  const [open, setOpen] = useState(false);
  // Trips from the calendar that haven't ended yet, with how many classes they miss.
  const trips = (data.leaves ?? [])
    .filter((l) => l.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 3)
    .map((l) => ({
      ...l,
      in: Math.max(0, Math.round((Date.parse(l.from) - Date.parse(today)) / 86400000)),
      missed: model.sessions.reduce((n, s) => (s.date >= l.from && s.date <= l.to && s.date >= today && !data.marks[sessionKey(s.date, s.slotId)] ? n + 1 : n), 0),
    }));
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtSpan = (a: IsoDate, b: IsoDate) =>
    a === b ? `${Number(a.slice(8, 10))} ${MONS[Number(a.slice(5, 7)) - 1]}` : `${Number(a.slice(8, 10))} ${a.slice(5, 7) === b.slice(5, 7) ? '' : `${MONS[Number(a.slice(5, 7)) - 1]} `}– ${Number(b.slice(8, 10))} ${MONS[Number(b.slice(5, 7)) - 1]}`;
  const weekAhead = sliceTotals(full.days.filter((d) => d.date <= addDays(today, 6)));
  const endOf = range === 'week' ? addDays(today, 6) : range === 'month' ? `${today.slice(0, 7)}-31` : '9999-12-31';
  const days = full.days.filter((d) => d.date <= endOf);
  const sums = sliceTotals(days);
  const plan = { ...full, days, skipUnits: sums.skip, goUnits: sums.go, mustUnits: sums.must };
  // Month → week, Semester → month → week (ADR 0044): pick a week and see Bunty's day-by-day call.
  const [pickMonth, setPickMonth] = useState<string | null>(null);
  const [pickWeek, setPickWeek] = useState<IsoDate | null>(null);
  const monthsIn = [...new Set(full.days.map((d) => d.date.slice(0, 7)))];
  const curMonth = range === 'month' ? today.slice(0, 7) : pickMonth && monthsIn.includes(pickMonth) ? pickMonth : (monthsIn[0] ?? today.slice(0, 7));
  const weeksIn = (() => {
    const out: { from: IsoDate; days: DaysPlan['days'][number][]; skip: number; go: number; must: number }[] = [];
    for (const d of full.days) {
      if (d.date.slice(0, 7) !== curMonth) continue;
      const wk = addDays(d.date, -((weekdayOf(d.date) + 6) % 7));
      let w = out.find((x) => x.from === wk);
      if (!w) out.push((w = { from: wk, days: [], skip: 0, go: 0, must: 0 }));
      w.days.push(d);
      const s = sliceTotals([d]);
      w.skip += s.skip;
      w.go += s.go;
      w.must += s.must;
    }
    return out;
  })();
  const curWeek = weeksIn.find((w) => w.from === pickWeek) ?? weeksIn[0];
  const shown = range === 'week' ? days : (curWeek?.days ?? []);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monLabel = (m: string) => `${MON[Number(m.slice(5, 7)) - 1]} '${m.slice(2, 4)}`;
  const span = (w: { days: DaysPlan['days'] }) => {
    const a = w.days[0]!.date;
    const b = w.days.at(-1)!.date;
    return a === b ? `${Number(a.slice(8, 10))} ${MON[Number(a.slice(5, 7)) - 1]}` : `${Number(a.slice(8, 10))}–${Number(b.slice(8, 10))} ${MON[Number(b.slice(5, 7)) - 1]}`;
  };
  // So far this semester.
  const so = model.overall ? summarise(model.overall) : null;
  const bunked = model.sessions.reduce((n, s) => (s.date <= today && data.marks[sessionKey(s.date, s.slotId)] === 'missed' ? n + s.weight : n), 0);
  const label = range === 'week' ? (en ? 'Next 7 days' : 'Agle 7 din') : range === 'month' ? (en ? 'Rest of this month' : 'Is mahine') : en ? 'Rest of the semester' : 'Semester ke end tak';
  const name = (id: string) => data.subjects.find((s) => s.id === id)?.code || data.subjects.find((s) => s.id === id)?.name || id;
  const color = (id: string) => data.subjects.find((s) => s.id === id)?.color;
  const short = (d: IsoDate) => (d === today ? (en ? 'Today' : 'Aaj') : d === addDays(today, 1) ? (en ? 'Tomorrow' : 'Kal') : `${WEEKDAY_NAMES[weekdayOf(d)].slice(0, 3)} ${Number(d.slice(8, 10))}`);
  // Lenient subjects go last, on their own (ADR 0057).
  const rows = [...data.subjects.filter((s) => !s.relaxed), ...data.subjects.filter((s) => s.relaxed)]
    .map((s) => {
      const input = model.planInputs[s.id];
      if (!input) return null;
      const sum = summarise(input);
      const left = input.remaining;
      const over = isEnded(s, today);
      const free = !!s.relaxed && lenientAim(s) === 0;
      return { s, sum, left, bunks: sum.safeSkips, attend: Math.max(0, left - sum.safeSkips), over, free };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  // A trip inside the window explains the empty days (ADR 0048).
  const endShown = range === 'week' ? addDays(today, 6) : endOf;
  const tripIn = trips.find((l) => l.from <= endShown);
  const tripNote = tripIn ? `${/^\p{Extended_Pictographic}/u.test(tripIn.name) ? [...tripIn.name][0] : '🏠'} ${tripIn.name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')} ${fmtSpan(tripIn.from, tripIn.to)}` : '';
  const headline =
    plan.days.length === 0
      ? tripIn
        ? en
          ? `${label}: ${tripNote}. No other classes to plan.`
          : `${label}: ${tripNote}. Baaki koi class nahi.`
        : en
          ? `${label}: no classes to plan. Chill 😴`
          : `${label}: koi class nahi. Aaram kar 😴`
      : en
        ? `${label}: bunk ${plan.skipUnits} safely, go to ${plan.goUnits}.`
        : `${label}: ${plan.skipUnits} bunk safe hain, ${plan.goUnits} mein jaana.`;
  return (
    <section
      style={{ '--i': 2, ...guideSurface('bunty') } as React.CSSProperties}
      className={`relative overflow-hidden rounded-[28px] text-white transition-[box-shadow,transform] duration-500 ${open ? 'shadow-[0_24px_60px_color-mix(in_oklab,var(--guide)_35%,transparent)]' : 'hover:-translate-y-0.5 hover:shadow-[0_16px_40px_color-mix(in_oklab,var(--guide)_35%,transparent)]'}`}
    >
      <span className={`pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-[var(--guide)] opacity-30 blur-3xl transition-transform duration-700 ${open ? 'scale-150' : ''}`} />
      {/* The button: Bunty's week in one line. */}
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="group relative flex w-full items-center gap-3 p-4 text-left">
        <span className={`grid size-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-2xl transition-transform duration-500 ${open ? 'rotate-[-8deg] scale-110' : 'group-hover:rotate-[-8deg]'}`}>🐓</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold tracking-[.3em] text-white/50 uppercase">{en ? "Bunty's workspace" : 'Bunty ka workspace'}</span>
          <span className="block text-base leading-tight font-black">
            {en ? 'Plan · numbers · graph' : 'Plan · numbers · graph'}
          </span>
          <span className="mt-0.5 block text-[11px] text-white/60">
            {weekAhead.go + weekAhead.skip === 0
              ? trips[0] && trips[0].in <= 6
                ? en
                  ? 'This week: you’re away'
                  : 'Is hafte: tu bahar hai'
                : en
                  ? 'No classes this week'
                  : 'Is hafte koi class nahi'
              : en
                ? `This week: bunk ${weekAhead.skip}, go to ${weekAhead.go}`
                : `Is hafte: ${weekAhead.skip} bunk, ${weekAhead.go} mein jaana`}
            {weekAhead.must > 0 && <span className="text-[#ff9b9e]"> · 🔴 {weekAhead.must}</span>}
            {trips[0] && trips[0].in <= 21 && (
              <span className="text-white/80">
                {' '}
                · {/^\p{Extended_Pictographic}/u.test(trips[0].name) ? [...trips[0].name][0] : '🏠'} {trips[0].in === 0 ? (en ? 'today' : 'aaj') : en ? `in ${trips[0].in}d` : `${trips[0].in} din`}
              </span>
            )}
          </span>
        </span>
        <span className={`grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-500 ${open ? 'rotate-180' : 'group-hover:translate-y-0.5'}`}>⌄</span>
        {!open && <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 animate-[shine_4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent motion-reduce:hidden" />}
      </button>

      {/* The workspace: grows open smoothly (grid rows 0fr → 1fr) and zooms in. */}
      <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          <div className={`px-5 pb-5 transition-[opacity,transform] duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`} inert={!open}>
      <div className="relative">
        <p key={headline} className="text-lg leading-tight font-black animate-rise">{headline}</p>
        {plan.mustUnits > 0 && (
          <p className="mt-1 text-xs font-bold text-[#ff9b9e]">
            🔴 {plan.mustUnits} {en ? (plan.mustUnits === 1 ? 'class you should not miss' : 'classes you should not miss') : 'classes bilkul mat chhodna'}
          </p>
        )}
        <p className="mt-1 text-[10px] text-white/45">
          {en
            ? `Bunty spreads your bunks evenly and keeps ${data.semester?.reserve ?? 2} per subject aside for emergencies.`
            : `Bunty bunks ko poore semester mein baantta hai, aur har subject ke ${data.semester?.reserve ?? 2} emergency ke liye rakhta hai.`}
        </p>
      </div>

      {/* Trips coming up (ADR 0048): added in the calendar, analysed in Leave analysis. */}
      {trips.length > 0 && (
        <div className="relative mt-4 space-y-1.5">
          <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">{en ? 'Coming up' : 'Aane wala'}</p>
          {trips.map((l) => (
            <Link
              key={l.id}
              href={`/attendance/leave?trip=${l.id}`}
              className="group flex items-center gap-3 rounded-2xl bg-white/8 px-3 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/12"
            >
              <span className="text-xl">{/^\p{Extended_Pictographic}/u.test(l.name) ? [...l.name][0] : '🏠'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black">{l.name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')}</span>
                <span className="block text-[11px] text-white/60">
                  {fmtSpan(l.from, l.to)} · {l.in === 0 ? (en ? 'today' : 'aaj') : en ? `in ${l.in} day${l.in === 1 ? '' : 's'}` : `${l.in} din mein`} · {l.missed} {en ? 'classes missed' : 'classes chhootengi'}
                </span>
              </span>
              <span className="shrink-0 text-[10px] font-black tracking-wider text-[var(--guide)] uppercase">
                {en ? 'Learn more' : 'Detail'} <span className="inline-block transition-transform duration-300 group-hover:translate-x-0.5">→</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* So far: the numbers everything else is built on. */}
      <div className="relative mt-4 grid grid-cols-4 gap-1.5 text-center">
        {[
          { v: so?.percent === null || !so ? '—' : `${Math.floor(so.percent)}%`, l: en ? 'Overall' : 'Overall' },
          { v: model.overall ? `${model.overall.attended}/${model.overall.held}` : '—', l: en ? 'Went' : 'Gaya' },
          { v: String(bunked), l: en ? 'Bunked' : 'Bunk kiye' },
          { v: so ? String(summarise(model.planOverall!).safeSkips) : '—', l: en ? 'Bunks left' : 'Bunk baaki' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-white/8 px-1 py-2">
            <p key={x.v} className="text-base leading-none font-black tabular-nums animate-pop">{x.v}</p>
            <p className="mt-1 text-[9px] font-bold tracking-wider text-white/50 uppercase">{x.l}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-3 flex gap-1 rounded-full bg-white/8 p-1" role="tablist" aria-label="Plan for">
        {(['week', 'month', 'semester'] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={range === r}
            onClick={() => {
              setRange(r);
              setPickMonth(null);
              setPickWeek(null);
            }}
            className={`flex-1 rounded-full py-1.5 text-[10px] font-black tracking-wider uppercase transition-all duration-300 ${range === r ? 'bg-white text-ink' : 'text-white/60 hover:text-white'}`}
          >
            {r === 'week' ? (en ? 'Week' : 'Hafta') : r === 'month' ? (en ? 'Month' : 'Mahina') : 'Semester'}
          </button>
        ))}
      </div>

      {range !== 'week' && (
        <div className="relative mt-3 space-y-2">
          {range === 'semester' && monthsIn.length > 0 && (
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label={en ? 'Month' : 'Mahina'}>
              {monthsIn.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={m === curMonth}
                  onClick={() => {
                    setPickMonth(m);
                    setPickWeek(null);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black uppercase transition-all duration-300 active:scale-95 ${m === curMonth ? 'bg-[var(--guide)] text-white shadow-[0_6px_16px_color-mix(in_oklab,var(--guide)_40%,transparent)]' : 'bg-white/8 text-white/60 hover:text-white'}`}
                >
                  {monLabel(m)}
                </button>
              ))}
            </div>
          )}
          {weeksIn.length === 0 ? (
            <p className="px-1 text-xs text-white/50">{en ? 'No classes left this month.' : 'Is mahine koi class baaki nahi.'}</p>
          ) : (
            <div key={curMonth} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {weeksIn.map((w, i) => {
                const on = w.from === curWeek?.from;
                return (
                  <button
                    key={w.from}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPickWeek(w.from)}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className={`animate-rise rounded-2xl px-3 py-2 text-left transition-all duration-300 active:scale-95 ${on ? 'bg-white text-ink' : 'bg-white/8 hover:-translate-y-0.5 hover:bg-white/12'}`}
                  >
                    <span className="block text-[11px] font-black uppercase">
                      {en ? 'Week' : 'Hafta'} {i + 1}
                    </span>
                    <span className={`block text-[10px] ${on ? 'text-mute' : 'text-white/50'}`}>{span(w)}</span>
                    <span className="mt-1 block text-[10px] font-bold tabular-nums">
                      {en ? 'go' : 'jaa'} {w.go} · <span className={on ? 'text-skip' : 'text-[#7ee2a8]'}>bunk {w.skip}</span>
                      {w.must > 0 && <span className={on ? 'text-must' : 'text-[#ff9b9e]'}> · 🔴{w.must}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {shown.length > 0 && (
        <ul key={`${range}-${curMonth}-${curWeek?.from ?? ''}`} className="relative mt-4 space-y-1.5">
          {shown.map((d, i) => (
            <li key={d.date} style={{ animationDelay: `${i * 50}ms` }} className="animate-rise">
              <button
                type="button"
                onClick={() => onPick(d.date)}
                className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors duration-300 ${d.date === date ? 'bg-white/15' : 'hover:bg-white/8'}`}
              >
                <span className="w-[68px] shrink-0 text-xs font-black uppercase">{short(d.date)}</span>
                <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                  {d.recommendation.classes.map((c) => (
                    <span
                      key={c.classId}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${c.recommend === 'skip' ? 'bg-white/5 text-white/45 line-through decoration-white/40' : 'bg-white/12'}`}
                    >
                      <span className="size-1.5 rounded-full" style={{ background: color(c.subjectId) }} />
                      {name(c.subjectId)}
                      <span>{VERDICT[c.verdict].emoji}</span>
                    </span>
                  ))}
                </span>
                <span className="text-white/30 transition-transform duration-300 group-hover:translate-x-0.5">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="relative mt-2 px-1 text-[10px] text-white/45">{range !== 'week' ? <>{range === 'semester' ? (en ? 'Pick a month, then a week · ' : 'Mahina chun, phir hafta · ') : en ? 'Pick a week · ' : 'Hafta chun · '}</> : null}🟢 {en ? 'can skip' : 'skip kar sakta'} · 🟡 {en ? 'your call' : 'teri marzi'} · 🔴 {en ? 'must go' : 'jaana hi hai'} · {en ? 'struck out = Bunty says skip' : 'kata hua = Bunty bole skip'}</p>

      <div className="relative mt-4 rounded-2xl bg-white/6 p-3">
        <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">{en ? 'Every subject · till semester end' : 'Har subject · semester ke end tak'}</p>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-3 gap-y-1.5 text-xs">
          <span />
          <span className="text-right text-[9px] font-bold tracking-wider text-white/45 uppercase">{en ? 'Now' : 'Abhi'}</span>
          <span className="text-right text-[9px] font-bold tracking-wider text-[#7ee2a8] uppercase">{en ? 'Can bunk' : 'Bunk'}</span>
          <span className="text-right text-[9px] font-bold tracking-wider text-white/45 uppercase">{en ? 'Must attend' : 'Jaana hai'}</span>
          {rows.map(({ s, sum, left, bunks, attend, over, free }, i) => (
            <div key={s.id} className="contents">
              {s.relaxed && !rows[i - 1]?.s.relaxed && (
                <span className="col-span-4 mt-1.5 border-t border-white/10 pt-2 text-[9px] font-bold tracking-[.2em] text-white/45 uppercase">
                  😎 {en ? 'Lenient profs · on their own, not in overall' : 'Chill profs · alag hisaab, overall mein nahi'}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-1.5 font-bold">
                <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="truncate">{s.code || s.name}</span>
                {s.relaxed && !free && <span className="shrink-0 text-[9px] font-bold text-white/45">{lenientAim(s)}%</span>}
              </span>
              <span className={`text-right tabular-nums ${sum.meetsMinimum || free ? '' : 'font-black text-[#ff9b9e]'}`}>{sum.percent === null ? '—' : `${Math.floor(sum.percent)}%`}</span>
              <span key={`${s.id}-${bunks}`} className="text-right font-black text-[#7ee2a8] tabular-nums animate-pop">{over ? '🔒' : free ? '∞' : bunks}</span>
              <span className="text-right tabular-nums text-white/80">
                {over ? (en ? 'final' : 'final') : free ? '—' : `${attend}/${left}`}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-snug text-white/45">
          {en
            ? 'Updates the moment you mark. Go to a class Bunty said you could skip, and that bunk stays for later.'
            : 'Mark karte hi update hota hai. Jo class skip ho sakti thi usme gaya, toh woh bunk baad ke liye bacha.'}
        </p>
      </div>

      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <Link href="/attendance/graph" className="group flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-ink transition-transform duration-300 hover:-translate-y-0.5">
          <span className="text-xs font-black uppercase">📈 {en ? 'Graph & sheet' : 'Graph & sheet'}</span>
          <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
        </Link>
        <Link href="/attendance/leave" className="group flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 transition-transform duration-300 hover:-translate-y-0.5">
          <span className="text-xs font-black uppercase">🏠 {en ? 'Leave analysis' : 'Leave analysis'}</span>
          <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
        </Link>
      </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Anything can happen on a day (ADR 0041): the college shuts, a Saturday gets a class, you're
 * at a workshop. Changes made here are one-day calendar entries ("today-…") and can be changed back.
 */
function DayChange({ date, today, info, data, hasClasses, onDuty }: { date: IsoDate; today: IsoDate; info: ReturnType<typeof classifyDay>; data: AppData; hasClasses: boolean; onDuty?: () => void }) {
  const [picking, setPicking] = useState(false);
  const en = buntyPrefs(data).lang === 'english';
  const mine = data.entries.find((e) => e.id.startsWith('today-') && e.from === date && e.to === date);
  const thisDay = date === today ? (en ? 'today' : 'aaj') : en ? 'this day' : 'is din';
  if (info.status === 'outside-semester' || (date > today && !hasClasses && !mine)) return null;

  const put = (entry: StoredEntry) => updateData((d) => ({ ...d, entries: [...d.entries.filter((e) => !(e.id.startsWith('today-') && e.from === date)), entry] }));
  const undo = () => mine && updateData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== mine.id) }));
  const chip = 'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-bold tracking-wide uppercase transition-[transform,background-color] duration-300 active:scale-95';

  if (mine) {
    const holiday = mine.kind === 'holiday';
    return (
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-[18px] bg-white/70 px-3 py-2.5 text-left text-sm animate-rise">
        <span className="min-w-0 flex-1">
          {holiday ? '🪔 ' : '🏫 '}
          <b>{holiday ? (en ? `You marked ${thisDay} a holiday` : `Tune ${thisDay} chhutti mark kiya`) : en ? `Classes happened ${thisDay}` : `${thisDay} class hui`}</b>
          {!holiday && mine.followsWeekday !== undefined ? <span className="text-mute"> · {WEEKDAY_NAMES[mine.followsWeekday]} timetable</span> : null}
        </span>
        <button type="button" onClick={undo} className={`${chip} bg-ink text-white hover:scale-105`}>
          ↩ {en ? 'Change back' : 'Wapas badlo'}
        </button>
      </div>
    );
  }

  if (!hasClasses) {
    return picking ? (
      <div className="mt-4 space-y-2 animate-rise">
        <p className="text-[11px] font-bold tracking-[.2em] text-mute uppercase">{en ? 'Which day’s timetable ran?' : 'Kis din ka timetable chala?'}</p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {([1, 2, 3, 4, 5, 6] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                put({ id: newId('today'), kind: 'working-day', name: en ? 'Extra class day' : 'Extra class', from: date, to: date, source: 'manual', followsWeekday: w });
                setPicking(false);
              }}
              className={`${chip} bg-white text-ink hover:bg-indigo hover:text-white`}
            >
              {WEEKDAY_NAMES[w].slice(0, 3)}
            </button>
          ))}
          <button type="button" onClick={() => setPicking(false)} className={`${chip} text-mute hover:text-ink`}>
            {en ? 'Cancel' : 'Rehne de'}
          </button>
        </div>
      </div>
    ) : (
      <button type="button" onClick={() => setPicking(true)} className={`${chip} mt-4 bg-white text-ink shadow-sm hover:-translate-y-0.5`}>
        🏫 {en ? `Class happened ${thisDay}?` : `${thisDay} class hui thi?`}
      </button>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => put({ id: newId('today'), kind: 'holiday', name: en ? 'Holiday (marked on Today)' : 'Chhutti (Today se)', from: date, to: date, source: 'manual' })}
        className={`${chip} flex-1 justify-center bg-indigo/10 text-indigo hover:bg-indigo hover:text-white`}
      >
        🪔 {en ? 'Holiday' : 'Chhutti thi'}
      </button>
      {onDuty && (
        <button type="button" onClick={onDuty} className={`${chip} flex-1 justify-center bg-indigo/10 text-indigo hover:bg-indigo hover:text-white`}>
          🎓 {en ? 'Attendance given' : 'Attendance milegi'}
        </button>
      )}
    </div>
  );
}

/** Part-day planning (spec §4.3): pick which classes to go to, see what it does to each subject. */
function Planner({ sessions, model, data }: { sessions: PlannedSession[]; model: AttendanceModel; data: AppData }) {
  const reserve = data.semester?.reserve ?? 2;
  const important = data.important;
  const classes: DayClass[] = useMemo(
    () => sessions.map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) })),
    [sessions, important],
  );
  const rec = useMemo(() => recommendDay(model.inputs, classes, { reserve }), [model.inputs, classes, reserve]);
  const date = sessions[0]?.date;
  const saved = date ? data.dayPlans?.[date] : undefined;
  // A plan said to Bunty ("sirf third class jaunga") or tapped earlier wins over his suggestion.
  const [picked, setChoicesState] = useState<Record<string, Choice>>(() => ({ ...Object.fromEntries(rec.classes.map((c) => [c.classId, c.recommend])), ...saved }));
  // A class unmarked after this opened has no pick yet: Bunty's suggestion fills in.
  const choices: Record<string, Choice> = { ...Object.fromEntries(rec.classes.map((c) => [c.classId, c.recommend])), ...picked };
  const latest = useRef(choices);
  latest.current = choices;
  const setChoices = (next: Record<string, Choice> | ((x: Record<string, Choice>) => Record<string, Choice>)) => {
    const value = typeof next === 'function' ? next(latest.current) : next;
    latest.current = value;
    setChoicesState(value);
    if (date) updateData((d) => ({ ...d, dayPlans: { ...d.dayPlans, [date]: value } }));
  };
  const plan = planDay(model.inputs, classes, choices);
  const name = (id: string) => data.subjects.find((s) => s.id === id)?.code || data.subjects.find((s) => s.id === id)?.name || id;
  const going = classes.filter((c) => choices[c.id] === 'attend').length;
  const warn = plan.subjects.filter((s) => s.newlyInDanger);
  // Already below the line before today: not "safe", even if this plan doesn't cause it.
  const still = plan.subjects.filter((s) => s.inDanger && !s.newlyInDanger);
  const isRecommended = rec.classes.every((c) => choices[c.classId] === c.recommend);
  const top = rec.classes.find((c) => c.verdict === 'must-go') ?? rec.classes.find((c) => c.verdict === 'your-call') ?? rec.classes[0];
  const lang = buntyPrefs(data).lang;
  const toggle = (classId: string) => {
    const next: Choice = choices[classId] === 'attend' ? 'skip' : 'attend';
    setChoices((x) => ({ ...x, [classId]: next }));
    if (next !== 'skip') return;
    const c = classes.find((x) => x.id === classId)!;
    const base = model.inputs[c.subjectId];
    if (!base) return;
    // Count other classes of the same subject already set to skip today.
    const others = classes.filter((x) => x.id !== classId && x.subjectId === c.subjectId && choices[x.id] === 'skip').reduce((n, x) => n + (x.weight ?? 1), 0);
    const before = { ...base, held: base.held + others, remaining: Math.max(0, base.remaining - others) };
    const r = reactionForPlannedSkip(data, before, c.subjectId, c.weight ?? 1, c.important === true);
    if (!r) return;
    const line = reactionLine(r.reaction, r.name, lang);
    buntySay(line, line.tone === 'danger' || line.tone === 'warn' ? { action: { label: lang === 'english' ? "Okay, I'll go" : 'Theek hai, jaata hoon', run: () => setChoices((x) => ({ ...x, [classId]: 'attend' })) } } : {});
  };

  return (
    <div style={guideSurface('bunty')} className="space-y-3 rounded-[28px] p-4 text-white">
      <div className="flex items-start gap-3">
        <span className="text-2xl">🐓</span>
        <p className="flex-1 text-sm leading-snug font-semibold">
          {rec.wholeDayOff
            ? lang === 'english'
              ? 'Every class is skip-safe. Take the whole day off 😎'
              : 'Sab classes skip-safe hain. Poora din off le le 😎'
            : top
              ? buntySays(name(top.subjectId), top, lang)
              : ''}
        </p>
      </div>

      <p className="text-[10px] font-bold tracking-[.3em] text-white/50 uppercase">Plan the day · tap to switch</p>
      <ul className="space-y-1.5">
        {rec.classes.map((c, i) => {
          const s = sessions[i]!;
          const choice = choices[c.classId];
          const v = VERDICT[c.verdict];
          return (
            <li key={c.classId}>
              <button
                onClick={() => toggle(c.classId)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-all duration-300 ${
                  choice === 'attend' ? 'bg-white/12' : 'bg-transparent opacity-60 ring-1 ring-white/15'
                }`}
              >
                <span className="w-11 text-[11px] font-bold text-white/50 tabular-nums">{to12h(s.start).replace(/ [AP]M/, '')}</span>
                <span className="min-w-0 flex-1 line-clamp-2 leading-tight font-bold">{name(c.subjectId)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[9px] font-black tracking-[.12em] uppercase ${v.className}`}>{v.label}</span>
                <span
                  className={`w-[70px] rounded-full py-1 text-center text-[10px] font-black uppercase transition-colors ${
                    choice === 'attend' ? 'bg-white text-ink' : 'bg-white/10 text-white'
                  }`}
                >
                  {choice === 'attend' ? 'Going' : 'Skip'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="rounded-2xl bg-white/8 p-3 text-sm">
        <p className="font-bold">
          Going to {going} of {classes.length}.{' '}
          {warn.length === 0 && still.length === 0 ? (
            <span className="text-[#7ee2a8]">Every subject stays safe ✓</span>
          ) : warn.length === 0 ? (
            <span className="text-[#ffd27a]">
              {still.map((w) => name(w.subjectId)).join(', ')} {still.length === 1 ? 'is' : 'are'} still below target ({still.map((w) => `${Math.floor(w.after.percent ?? 0)}%`).join(', ')}) ⚠
            </span>
          ) : (
            <span className="text-[#ff9b9e]">
              {warn.map((w) => `${name(w.subjectId)} drops to ${Math.floor(w.after.percent ?? 0)}%`).join(', ')} ⚠
            </span>
          )}
        </p>
        <p className="mt-1 text-xs text-white/50">
          {plan.subjects
            .map((s) => `${name(s.subjectId)} ${Math.floor(s.before.percent ?? 100)}→${Math.floor(s.after.percent ?? 100)}%`)
            .join(' · ')}
        </p>
      </div>

      {!isRecommended && (
        <button
          onClick={() => {
            setChoicesState(Object.fromEntries(rec.classes.map((c) => [c.classId, c.recommend])));
            if (date) updateData((d) => {
              const { [date]: _gone, ...rest } = d.dayPlans ?? {};
              return { ...d, dayPlans: rest };
            });
          }}
          className="text-[11px] font-bold tracking-wider text-[#a99bff] uppercase hover:text-white"
        >
          ↺ Back to Bunty&apos;s plan
        </button>
      )}
    </div>
  );
}

/** "Is it a local holiday again?" in the week before last year's local holidays (ADR 0030). */
function LocalAsk({ data, today }: { data: AppData; today: IsoDate }) {
  const ask = localAsks(data, today)[0];
  if (!ask) return null;
  const en = buntyPrefs(data).lang === 'english';
  const when = ask.daysAway === 0 ? (en ? 'today' : 'aaj') : ask.daysAway === 1 ? (en ? 'tomorrow' : 'kal') : `${WEEKDAY_NAMES[weekdayOf(ask.from)]!.slice(0, 3)}, ${Number(ask.from.slice(8, 10))}/${Number(ask.from.slice(5, 7))}`;
  const answer = (yes: boolean) => {
    answerLocal(ask, yes);
    buntySay(
      yes
        ? { tone: 'cheer', title: en ? 'Holiday added 🎉' : 'Chhutti daal di 🎉', text: en ? `${when} is off. Your working days and safe bunks are updated.` : `${when} chhutti. Working days aur safe bunks update ho gaye.` }
        : { tone: 'ok', title: en ? 'Classes as usual 📚' : 'Class hai 📚', text: en ? 'Got it, nothing changes.' : 'Theek hai, kuch nahi badla.' },
    );
  };
  const lastYear = `${Number(ask.was.from.slice(8, 10))}/${Number(ask.was.from.slice(5, 7))}/${ask.was.from.slice(0, 4)}`;
  return (
    <section key={ask.key} className="relative overflow-hidden rounded-[24px] bg-indigo p-5 text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] animate-rise">
      <div className="pointer-events-none absolute -top-10 -right-8 text-[110px] opacity-15 animate-bob" aria-hidden>
        📌
      </div>
      <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">{en ? 'Local holiday?' : 'Local chhutti?'}</p>
      <p className="relative mt-1 text-lg leading-snug font-black">
        {en ? `Is ${when} “${ask.name}” again?` : `${when} “${ask.name}” ki chhutti hai kya is baar bhi?`}
      </p>
      <p className="relative mt-1 text-sm text-white/75">
        {en ? `Last time it was a holiday on ${lastYear}. Your answer changes your working days.` : `Pichli baar ${lastYear} ko chhutti thi. Tera jawab working days badal dega.`}
      </p>
      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => answer(true)}
          className="h-12 rounded-full bg-white px-2 text-[13px] font-black text-ink transition-transform hover:scale-[1.03] active:scale-95"
        >
          {en ? '🎉 Yes, holiday' : '🎉 Haan, chhutti'}
        </button>
        <button
          type="button"
          onClick={() => answer(false)}
          className="h-12 rounded-full px-2 text-[13px] font-black text-white ring-1 ring-white/50 transition-all hover:bg-white/10 active:scale-95"
        >
          {en ? '📚 No, classes' : '📚 Class hai'}
        </button>
      </div>
    </section>
  );
}

/** The end-sem trip home: when ticket booking opens for the safest travel day (spec §4.9). */

/** Everything Bunty can do, visible up front (founder: "I didn't even know that was clickable"). */
/**
 * "Bunty bahar bhi": the two ways Bunty reaches the student outside KYA KARU, right in his own
 * section so they're easy to find (founder, 2026-12-20): Telegram (ADR 0056) and the browser
 * extension (ADR 0051).
 */
function OutsideApp({ data }: { data: AppData }) {
  const ext = useBrowserBunty();
  const tg = data.telegram;
  const cards = [
    {
      href: '/attendance/telegram',
      icon: '✈️',
      title: 'Bunty on Telegram',
      does: 'Morning plan, trip reminder, tap-to-mark in the evening',
      status: tg?.connected ? '✓ Connected' : tg?.token ? 'Waiting for Start…' : 'Connect in 2 taps',
      on: !!tg?.connected,
      color: '#229ED9',
    },
    {
      href: '/me#bunty-extension',
      icon: '🧩',
      title: 'Browser extension',
      does: 'Pop-up reminders in Chrome & Edge, even with KYA KARU closed',
      status: ext.connected ? '✓ On in this browser' : 'See how to add it',
      on: ext.connected,
      color: '#ff6a2b',
    },
  ];
  return (
    <div className="space-y-2 pt-1">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Bunty outside the app</p>
      <div className={`grid gap-2.5 ${DOWNLOAD ? '' : 'grid-cols-2'}`}>
        {cards.filter((c) => !DOWNLOAD || c.href === '/attendance/telegram').map((c, i) => (
          <Link
            key={c.href}
            href={c.href}
            className="group relative overflow-hidden rounded-[20px] bg-ink p-3.5 text-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.2)]"
            style={{ background: `radial-gradient(120% 100% at 100% 0%, ${c.color}66, transparent 65%), #0b0b0b` }}
          >
            {/* soft glow that drifts on hover */}
            <span aria-hidden className="pointer-events-none absolute -right-8 -bottom-10 size-24 rounded-full opacity-30 blur-2xl transition-transform duration-700 group-hover:-translate-x-4 group-hover:-translate-y-3" style={{ background: c.color }} />
            <span className="relative flex items-center justify-between">
              <span className="grid size-9 place-items-center rounded-xl text-lg transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" style={{ background: c.color, animation: `float 4s ease-in-out ${i * 0.6}s infinite` }}>
                {c.icon}
              </span>
              <span className="text-white/50 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
            </span>
            <span className="relative mt-2.5 block text-sm leading-tight font-black [overflow-wrap:anywhere]">{c.title}</span>
            <span className="relative mt-0.5 line-clamp-3 block text-[11px] leading-snug text-white/60">{c.does}</span>
            <span className={`relative mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold ${c.on ? 'text-[#5ee0a0]' : 'text-white/85'}`}>
              {c.on && <span className="size-1.5 animate-pulse rounded-full bg-[#5ee0a0]" />}
              {c.status}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Tools({ data, model }: { data: AppData; model: AttendanceModel }) {
  const [settings, setSettings] = useState(false);
  const prefs = buntyPrefs(data);
  const booking = nextTripBooking(data, localToday());
  const cal = data.calendarExport;
  const calStale = useMemo(() => exportIsStale(data, model), [data, model]);
  // One job per tool (ADR 0049): a precise name, what it does, and its state right now.
  const upcomingTrips = (data.leaves ?? []).filter((l) => l.to >= localToday()).length;
  const tiles = [
    { href: '/attendance/setup/semester', emoji: '🎯', title: 'Dates & target', does: 'Semester dates, exam dates and your attendance target', status: data.semester ? `Classes till ${data.semester.endGuess ? '~' : ''}${data.semester.lastTeachingDay.slice(8, 10)}/${data.semester.lastTeachingDay.slice(5, 7)}` : 'Not set' },
    { href: '/attendance/setup/calendar', emoji: '🗓️', title: 'Holidays & exams', does: 'Exams, breaks, home trips, days off, local holidays', status: upcomingTrips ? `${upcomingTrips} trip${upcomingTrips === 1 ? '' : 's'} coming up` : 'No trips yet' },
    { href: '/attendance/leave', emoji: '🧳', title: 'Leave analysis', does: 'Is my trip safe? Better dates and when to book tickets', status: booking ? (booking.plan.status === 'open' ? 'Booking is open!' : `Booking in ${booking.plan.daysUntil} days`) : upcomingTrips ? 'Tap to check your trips' : 'Add a trip first' },
    { href: '/attendance/setup/subjects', emoji: '📚', title: 'Subjects', does: 'Your subjects, teachers and per-subject targets', status: `${data.subjects.length} subjects` },
    { href: '/attendance/setup/timetable', emoji: '⏰', title: 'Timetable', does: 'Which class is when. Add it from a photo or file', status: `${data.slots.filter((s) => isActiveSlot(s, localToday())).length} classes a week` },
    { href: '/attendance/chat', emoji: '🎤', title: 'Talk to Bunty', does: 'Mark classes or ask anything, by voice or typing', status: prefs.lang === 'english' ? 'Say it, he marks it' : 'Bol do, mark ho jayega' },
    { href: '/attendance/semesters', emoji: '🎓', title: 'My semesters', does: 'Every semester’s report, attendance sheet and graphs', status: `${data.history.length + (data.semester ? 1 : 0)} saved` },
    { href: '/attendance/calendar', emoji: '📆', title: 'Add to phone calendar', does: 'Classes, holidays and trips in Google, Apple or Outlook', status: !cal ? 'Not added' : calStale ? '⚠️ Changed: add again' : '✓ Added' },
  ];
  const modeLabel = prefs.mode === 'active' ? 'Always watching' : prefs.mode === 'asked' ? 'Only when asked' : 'Paused';
  return (
    <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-2.5">
      {!isChill(data, localToday()) && (
        <Link
          href="/attendance/graph"
          className="group flex items-center gap-3 rounded-[22px] bg-indigo p-4 text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] transition-all duration-500 hover:-translate-y-0.5"
        >
          <svg width="44" height="28" viewBox="0 0 44 28" aria-hidden className="shrink-0">
            <path d="M2 22 L12 16 L20 19 L30 8 L42 4" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" className="animate-[draw_1.2s_ease-out_both]" />
            <line x1="2" x2="42" y1="12" y2="12" stroke="white" strokeOpacity=".45" strokeDasharray="3 3" />
          </svg>
          <span className="flex-1">
            <span className="block text-lg leading-none font-black uppercase [font-stretch:120%]">Semester graph</span>
            <span className="text-xs text-white/70">Your rate vs your target, week by week</span>
          </span>
          <span className="text-xl transition-transform group-hover:translate-x-1">→</span>
        </Link>
      )}
      {booking && booking.plan.daysUntil <= 21 && (
        <Link
          href={`/attendance/leave?trip=${booking.trip.id}`}
          className="group flex items-center gap-3 rounded-[22px] bg-ink p-4 text-white transition-all duration-500 hover:-translate-y-0.5 animate-rise"
        >
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-none ${booking.plan.status === 'open' ? 'bg-skip animate-pulse' : 'bg-white/10'}`}>
            {booking.plan.status === 'open' ? <span className="text-xl">🎫</span> : <span className="text-lg font-black tabular-nums">{booking.plan.daysUntil}</span>}
          </span>
          <span className="flex-1">
            <span className="block text-base leading-tight font-black uppercase [font-stretch:115%]">{booking.plan.status === 'open' ? 'Book your ticket' : 'Ticket booking soon'}</span>
            <span className="text-xs text-white/70">
              {booking.plan.status === 'open' ? 'Booking is open' : `Opens in ${booking.plan.daysUntil} day${booking.plan.daysUntil === 1 ? '' : 's'}`} · {tripName(booking.trip)}, {booking.plan.travel.slice(8, 10)}/{booking.plan.travel.slice(5, 7)}
            </span>
          </span>
          <span className="text-xl transition-transform group-hover:translate-x-1">→</span>
        </Link>
      )}
      <p className="pt-1 text-[10px] font-bold tracking-[.3em] text-mute uppercase">
        Bunty&apos;s tools · <span className="sm:hidden">swipe →</span>
        <span className="hidden sm:inline">tap any</span>
      </p>
      {/* One swipeable row on phones so Today's classes stay near the top; a grid on wider screens. */}
      <div className="-mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-2 [&::-webkit-scrollbar]:hidden">
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group relative w-[9.5rem] shrink-0 snap-start overflow-hidden rounded-[20px] bg-bone-2 p-3.5 shadow-[0_1px_0_var(--color-line)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.08)] sm:w-auto"
          >
            <span className="block text-2xl transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6">{t.emoji}</span>
            <span className="mt-2 block pr-3 text-sm leading-tight font-black [overflow-wrap:anywhere]">{t.title}</span>
            <span className="mt-0.5 line-clamp-3 block text-[11px] leading-snug text-mute">{t.does}</span>
            <span className="mt-1.5 block text-[10px] font-bold text-indigo">{t.status}</span>
            <span className="absolute top-3 right-3 text-mute transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
          </Link>
        ))}
      </div>
      {TELEGRAM && <OutsideApp data={data} />}
      <button
        onClick={() => setSettings(true)}
        style={guideSurface('bunty')}
        className="group flex w-full items-center gap-3 rounded-[20px] p-3.5 text-left text-white transition-all duration-300 hover:-translate-y-0.5"
      >
        <span className="grid size-10 place-items-center rounded-full bg-white/10 text-2xl group-hover:animate-[wiggle_.6s_ease-in-out]">🐓</span>
        <span className="flex-1">
          <span className="block text-sm font-black">Bunty: {modeLabel}</span>
          <span className="text-[11px] text-white/60">{prefs.lang === 'english' ? 'Talks in English' : 'Hinglish mein baat karta hai'} · tap to change</span>
        </span>
        <span className={`size-2.5 rounded-full ${prefs.mode === 'active' ? 'bg-skip animate-pulse' : prefs.mode === 'asked' ? 'bg-call' : 'bg-white/30'}`} />
      </button>
      {settings && <BuntySettingsSheet onClose={() => setSettings(false)} />}
    </section>
  );
}
