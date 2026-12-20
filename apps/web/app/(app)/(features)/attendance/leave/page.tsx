'use client';

/**
 * Leave analysis (Phase 1 spec §4.6, ADR 0048, 0049). Trips are added in Holidays & exams;
 * this screen analyses them: what each one does to every subject, and if you're going
 * anyway, what to do before and after. "What if" dates and "how many days off" stay as
 * quick checks. All numbers come from core (`leaveImpact`, `bestDaysOff`, `paceFor`).
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  bestDaysOff,
  paceFor,
  leaveSessions,
  sessionKey,
  type LeaveImpact,
  type LeaveStatus,
  type LeaveVerdict,
} from '@kyakaru/core/attendance';
import { WEEKDAY_NAMES, addDays, weekdayOf, type IsoDate } from '@kyakaru/core/calendar';
import { Button, PageHeader, Segmented } from '@/components/ui';
import { TicketPlan } from '@/components/ticket-plan';
import { afterExams } from '@/components/exams-card';
import { buntyPrefs } from '@/lib/bunty';
import { localToday, useModel, type AttendanceModel } from '@/lib/model';
import { updateData, useAppData, useHydrated, type AppData, type PlannedLeave } from '@/lib/store';
import { examClash, impactOf, leaveOptions, otherPlanned } from '@/lib/trip-impact';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]!.slice(0, 3)}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const span = (from: IsoDate, to: IsoDate) =>
  from === to ? day(from) : from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8, 10))}–${short(to)}` : `${short(from)} – ${short(to)}`;
const pct = (p: number | null) => (p === null ? '—' : `${Math.floor(p)}%`);

const STATUS: Record<LeaveStatus, { label: string; chip: string; bar: string }> = {
  safe: { label: 'Safe', chip: 'bg-skip/15 text-skip', bar: 'bg-skip' },
  reserve: { label: 'Uses reserve', chip: 'bg-call/20 text-ink', bar: 'bg-call' },
  below: { label: 'Below for now', chip: 'bg-call/20 text-ink', bar: 'bg-call' },
  danger: { label: 'Goes red', chip: 'bg-must/15 text-must', bar: 'bg-must' },
  relaxed: { label: 'Chill prof', chip: 'bg-ink/8 text-mute', bar: 'bg-ink/40' },
};

const VERDICT: Record<LeaveVerdict, { emoji: string; hinglish: string; english: string }> = {
  go: { emoji: '🏠', hinglish: 'Ja, ghar ja! Sab safe hai', english: 'Go home, you’re safe' },
  careful: { emoji: '🎒', hinglish: 'Ja sakta hai, par sambhal ke', english: 'You can go, but carefully' },
  risky: { emoji: '🚫', hinglish: 'Ruk ja bhai, risky hai', english: 'Hold on, this is risky' },
};


export default function LeavePage() {
  return (
    <Suspense fallback={null}>
      <LeaveAnalysis />
    </Suspense>
  );
}

function LeaveAnalysis() {
  const params = useSearchParams();
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const model = useModel(data, today);
  // The trip being analysed, and other dates being tried for it (or for a new trip).
  const [pick, setPick] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ from: IsoDate; to: IsoDate } | null>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (!hydrated || opened.current) return;
    opened.current = true;
    const qFrom = params.get('from');
    const qTo = params.get('to');
    if (qFrom && /^\d{4}-\d{2}-\d{2}$/.test(qFrom)) {
      setPreview({ from: qFrom, to: qTo && /^\d{4}-\d{2}-\d{2}$/.test(qTo) && qTo >= qFrom ? qTo : qFrom });
      return;
    }
    const all = data.leaves ?? [];
    const first = all.find((l) => l.id === params.get('trip')) ?? all.filter((l) => l.to >= today).sort((a, b) => a.from.localeCompare(b.from))[0];
    if (first) setPick(first.id);
  }, [hydrated, data.leaves, params, today]);
  if (!hydrated) return null;

  const leaves = [...(data.leaves ?? [])].sort((a, b) => a.from.localeCompare(b.from));
  const trip = leaves.find((l) => l.id === pick) ?? null;
  const view = preview ?? (trip ? { from: trip.from, to: trip.to } : null);
  const addLink = `/attendance/setup/calendar?add=leave&from=${addDays(today, 1)}&ret=1`;
  const move = () => {
    if (!trip || !preview) return;
    updateData((d) => ({ ...d, leaves: (d.leaves ?? []).map((l) => (l.id === trip.id ? { ...l, from: preview.from, to: preview.to } : l)) }));
    setPreview(null);
  };

  const action = !view ? null : trip && preview ? (
    <div className="relative mt-5 grid gap-2">
      <button onClick={move} className="flex h-12 items-center justify-center rounded-full bg-indigo text-[12px] font-bold tracking-wider uppercase transition-all duration-300 hover:brightness-110 active:scale-[.97]">
        Move my trip to these dates ✓
      </button>
      <button onClick={() => setPreview(null)} className="text-[11px] font-bold text-white/60 hover:text-white">
        ← Back to my dates ({span(trip.from, trip.to)})
      </button>
    </div>
  ) : trip ? (
    <Link href={`/attendance/setup/calendar?edit=${trip.id}&ret=1`} className="relative mt-5 flex h-11 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold tracking-wider uppercase transition-colors duration-300 hover:bg-white/15">
      ✎ Change this trip in Holidays &amp; exams
    </Link>
  ) : (
    <Link href={`/attendance/setup/calendar?add=leave&from=${view.from}&to=${view.to}&ret=1`} className="relative mt-5 flex h-12 items-center justify-center rounded-full bg-indigo text-[12px] font-bold tracking-wider uppercase transition-all duration-300 hover:brightness-110">
      Add this trip in Holidays &amp; exams →
    </Link>
  );

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance"
          eyebrow="Attendance · with Bunty"
          title={
            <>
              Leave
              <br />
              analysis
            </>
          }
          action={<span className="mb-1 text-5xl animate-bob">🧳</span>}
        />
        <p className="mt-2 text-sm text-mute">
          Checks the trips and days off you added in Holidays &amp; exams: what each one does to your attendance, better dates if it&apos;s risky, and when to book tickets.
        </p>
      </div>

      {!model.ready ? (
        <section style={{ '--i': 1 } as React.CSSProperties} className="rounded-[24px] bg-ink p-6 text-white">
          <p className="text-lg font-black uppercase">Set up first</p>
          <p className="mt-1 text-sm text-white/70">Bunty needs your semester, subjects and timetable to know which classes a trip would miss.</p>
          <Link href="/attendance/setup" className="mt-4 inline-block">
            <Button variant="accent">Go to setup →</Button>
          </Link>
        </section>
      ) : (
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-x-8">
          <div className="space-y-3 lg:col-start-1 lg:row-start-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Your trips · tap one to analyse it</p>
              <Link href={addLink} className="shrink-0 rounded-full bg-indigo px-3 py-1.5 text-[11px] font-black text-white transition-transform duration-300 hover:-translate-y-0.5">
                + Add a trip
              </Link>
            </div>
            {leaves.length > 0 ? (
              <ul className="space-y-2">
                {leaves.map((l) => (
                  <TripRow
                    key={l.id}
                    l={l}
                    model={model}
                    data={data}
                    today={today}
                    on={pick === l.id && !preview}
                    onOpen={() => {
                      setPick(l.id);
                      setPreview(null);
                    }}
                  />
                ))}
              </ul>
            ) : (
              <Link href={addLink} className="block rounded-[20px] border-2 border-dashed border-ink/15 p-4 text-sm text-mute transition-colors hover:border-indigo hover:text-ink">
                No trips yet. Add one in Holidays &amp; exams (going home, a trip, a wedding) and Bunty analyses it here →
              </Link>
            )}
          </div>

          <div className="order-2 space-y-4 lg:sticky lg:top-10 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            {view ? (
              <>
                {preview && (
                  <p className="rounded-2xl bg-indigo/10 px-3.5 py-2 text-xs font-semibold">
                    {trip ? `Trying other dates for “${clean(trip.name)}”: ${span(preview.from, preview.to)}` : `Trying ${span(preview.from, preview.to)} (not in your calendar yet)`}
                  </p>
                )}
                <Result key={`${view.from}|${view.to}`} model={model} data={data} today={today} from={view.from} to={view.to} exceptId={trip?.id ?? null} action={action} />
                {trip && !preview && <BetterDates trip={trip} model={model} data={data} today={today} onTry={setPreview} />}
                {view.to >= today && !(trip && /🤒/.test(trip.name)) && (
                  <TicketPlan go={view.from} back={view.to > view.from ? view.to : null} data={data} today={today} en={buntyPrefs(data).lang === 'english'} />
                )}
              </>
            ) : (
              <p className="rounded-[24px] bg-bone-2 p-5 text-sm text-mute">Pick a trip, or a day from &ldquo;How many days can I take off?&rdquo;, to see Bunty&apos;s analysis.</p>
            )}
          </div>

          <div className="order-3 space-y-5 lg:order-none lg:col-start-1 lg:row-start-2">
            <ExamsEnd data={data} today={today} onTry={(r) => {
              setPick(null);
              setPreview(r);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }} />
            <DaysOff
              model={model}
              data={data}
              today={today}
              onPick={(d) => {
                setPick(null);
                setPreview({ from: d, to: d });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}

/**
 * When exams likely end, and so the best day to leave (ADR 0049). Seniors' and past date sheets
 * are uploaded from here: the more Bunty has, the better his guess.
 */
function ExamsEnd({ data, today, onTry }: { data: AppData; today: IsoDate; onTry: (r: { from: IsoDate; to: IsoDate }) => void }) {
  const clues = (data.exams ?? []).length;
  const rows = (['mid', 'end'] as const).flatMap((kind) => {
    const p = afterExams(data, kind);
    return p && p.leaveOn.to >= today ? [{ kind, p }] : [];
  });
  return (
    <section className="rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">After exams</p>
      <p className="mt-1 text-sm font-semibold">When can I leave after exams?</p>
      {rows.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {rows.map(({ kind, p }) => {
            const basis = p.source === 'guess' ? 'Bunty’s guess from seniors’ sheets' : p.source === 'rough' ? 'from your rough exam dates' : 'day after your last paper';
            return (
              <li key={kind}>
                <button
                  onClick={() => onTry({ from: p.leaveOn.from, to: p.leaveOn.from })}
                  className="group flex w-full items-center gap-3 rounded-2xl bg-white/70 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-white"
                >
                  <span className="text-2xl">{kind === 'mid' ? '📝' : '🎓'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black">
                      {kind === 'mid' ? 'Mid-sems' : 'End-sems'} end {span(p.end.from, p.end.to)}
                    </span>
                    <span className="block text-xs text-mute">
                      Leave {span(p.leaveOn.from, p.leaveOn.to)} · {basis}
                    </span>
                  </span>
                  <span className="text-mute transition-transform duration-300 group-hover:translate-x-0.5">→</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-mute">Set your exam dates (rough is fine) or add a senior&apos;s date sheet, and Bunty tells you the day to leave.</p>
      )}
      <Link
        href="/attendance/exams"
        className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-dashed border-ink/15 p-3 transition-colors duration-300 hover:border-indigo"
      >
        <span className="text-2xl">🔮</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black">Seniors&apos; &amp; past date sheets</span>
          <span className="block text-xs text-mute">{clues ? `${clues} added · add more to sharpen Bunty's guess` : 'Upload a photo or file: Bunty predicts when your exams end'}</span>
        </span>
        <span className="text-mute">→</span>
      </Link>
    </section>
  );
}

const clean = (name: string) => name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '') || 'Trip';

/**
 * Better dates for a risky trip (ADR 0049): the same trip moved up to a week either way, or
 * cut short, ranked by Bunty's verdict, then classes missed, then how little it moves.
 */
function BetterDates({ trip, model, data, today, onTry }: { trip: PlannedLeave; model: AttendanceModel; data: AppData; today: IsoDate; onTry: (r: { from: IsoDate; to: IsoDate }) => void }) {
  const en = buntyPrefs(data).lang === 'english';
  const ideas = useMemo(() => {
    const now = impactOf(model, data, today, trip.from, trip.to, trip.id);
    if (now.verdict === 'go' && !examClash(data, trip.from, trip.to)) return [];
    const len = Math.round((Date.parse(trip.to) - Date.parse(trip.from)) / 86400000);
    const rank = { go: 0, careful: 1, risky: 2 } as const;
    const ok = (from: IsoDate, to: IsoDate) => from > today && !examClash(data, from, to);
    const at = (from: IsoDate, to: IsoDate, label: string, moved: number) => ({ from, to, label, moved, impact: impactOf(model, data, today, from, to, trip.id) });
    const better = (c: { impact: { verdict: keyof typeof rank; classes: number } }) =>
      rank[c.impact.verdict] < rank[now.verdict] || (c.impact.verdict === now.verdict && c.impact.classes <= now.classes * 0.8);
    // 1) The same trip, moved up to two weeks either way: same days at home, fewer classes missed.
    const moves: ReturnType<typeof at>[] = [];
    for (let k = -14; k <= 14; k++) {
      if (k === 0) continue;
      const from = addDays(trip.from, k);
      const to = addDays(trip.to, k);
      if (!ok(from, to)) continue;
      moves.push(at(from, to, k < 0 ? (en ? `${-k} day${k === -1 ? '' : 's'} earlier` : `${-k} din pehle`) : en ? `${k} day${k === 1 ? '' : 's'} later` : `${k} din baad`, Math.abs(k)));
    }
    const bestMoves = moves.filter(better).sort((a, b) => rank[a.impact.verdict] - rank[b.impact.verdict] || a.impact.classes - b.impact.classes || a.moved - b.moved).slice(0, 2);
    // 2) The smallest cut that actually helps.
    let cut: ReturnType<typeof at> | null = null;
    for (let k = 1; k <= len && !cut; k++) {
      const c = at(trip.from, addDays(trip.to, -k), en ? `${k} day${k === 1 ? '' : 's'} shorter` : `${k} din chhota`, k);
      if (ok(c.from, c.to) && better(c)) cut = c;
    }
    return [...bestMoves, ...(cut ? [cut] : [])];
  }, [model, data, today, trip, en]);
  if (ideas.length === 0) return null;
  return (
    <div className="rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">{en ? 'Better dates' : 'Behtar dates'}</p>
      <p className="mt-1 text-sm font-semibold">{en ? 'Bunty’s picks for the same trip. Tap one to see it.' : 'Isi trip ke liye Bunty ki dates. Tap karke dekh.'}</p>
      <ul className="mt-3 space-y-2">
        {ideas.map((c, i) => (
          <li key={`${c.from}|${c.to}`} style={{ animationDelay: `${i * 70}ms` }} className="animate-rise">
            <button
              onClick={() => onTry({ from: c.from, to: c.to })}
              className="group flex w-full items-center gap-3 rounded-2xl bg-white/70 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-white"
            >
              <span className={`size-2.5 shrink-0 rounded-full ${c.impact.verdict === 'go' ? 'bg-skip' : c.impact.verdict === 'careful' ? 'bg-call' : 'bg-must'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">{span(c.from, c.to)}</span>
                <span className="block text-xs text-mute">
                  {c.label} · {c.impact.classes} {en ? 'classes missed' : 'classes chhootengi'} · {VERDICT[c.impact.verdict].emoji} {en ? VERDICT[c.impact.verdict].english : VERDICT[c.impact.verdict].hinglish}
                </span>
              </span>
              <span className="text-mute transition-transform duration-300 group-hover:translate-x-0.5">→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}




function useImpact(model: AttendanceModel, data: AppData, today: IsoDate, from: IsoDate, to: IsoDate, exceptId: string | null): LeaveImpact {
  return useMemo(() => impactOf(model, data, today, from, to, exceptId), [model, data, today, from, to, exceptId]);
}

function Result({
  model,
  data,
  today,
  from,
  to,
  exceptId,
  action,
}: {
  model: AttendanceModel;
  data: AppData;
  today: IsoDate;
  from: IsoDate;
  to: IsoDate;
  exceptId: string | null;
  action: React.ReactNode;
}) {
  const impact = useImpact(model, data, today, from, to, exceptId);
  const editingId = exceptId;
  const en = buntyPrefs(data).lang === 'english';
  const subject = (id: string) => data.subjects.find((s) => s.id === id);
  const v = VERDICT[impact.verdict];
  const red = impact.subjects.filter((s) => s.status === 'danger');
  const past = to < today;

  if (past || impact.classes === 0) {
    return (
      <section style={{ '--i': 2 } as React.CSSProperties} className="rounded-[28px] bg-indigo/10 p-6 text-center lg:sticky lg:top-10">
        <p className="text-5xl animate-bob">{past ? '⏪' : '😎'}</p>
        <p className="mt-3 text-xl font-black uppercase [font-stretch:115%]">{past ? 'Those dates are over' : 'No classes to miss'}</p>
        <p className="mt-1 text-sm text-mute">
          {past
            ? 'Mark what happened on the Today screen instead.'
            : `${span(from, to)} has no classes left in your timetable (holidays, Sundays, or outside the semester). Go, enjoy!`}
        </p>
      </section>
    );
  }

  const line = (() => {
    if (impact.verdict === 'risky') {
      const names = red.map((s) => subject(s.subjectId)?.code || subject(s.subjectId)?.name || 'a subject').join(', ');
      return en
        ? `${names} can’t reach your target after this, even if you attend every class after. Shorten the trip or skip a different day.`
        : `${names} iske baad target tak nahi pahunchega, chahe baad mein saari classes jaa. Trip chhoti kar ya koi aur din dekh.`;
    }
    if (impact.verdict === 'careful') {
      return en
        ? 'You can still finish every subject above your target, but some will be low when you’re back. Don’t fall sick after this 🤒'
        : 'Har subject end tak target ke upar aa sakta hai, par wapas aake kuch neeche honge. Iske baad bimaar mat padna 🤒';
    }
    return en ? 'Every subject stays comfortably above your target. Pack your bag 🎒' : 'Saare subjects aaram se target ke upar. Bag pack kar 🎒';
  })();

  return (
    <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-4 lg:sticky lg:top-10">
      <div
        className={`relative overflow-hidden rounded-[28px] p-5 text-white animate-pop ${
          impact.verdict === 'go' ? 'bg-ink' : impact.verdict === 'careful' ? 'bg-ink' : 'bg-[#2a0d10]'
        }`}
      >
        <div
          className={`pointer-events-none absolute -top-12 -right-12 size-44 rounded-full blur-3xl ${
            impact.verdict === 'go' ? 'bg-skip/40' : impact.verdict === 'careful' ? 'bg-call/40' : 'bg-must/50'
          }`}
        />
        <div className="relative flex items-start gap-3">
          <span className="text-4xl animate-bob">{v.emoji}</span>
          <div className="flex-1">
            <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">{span(from, to)} · 🐓 Bunty says</p>
            <p className="mt-1 text-2xl leading-[1] font-black uppercase [font-stretch:120%]">{en ? v.english : v.hinglish}</p>
            <p className="mt-2 text-sm leading-snug text-white/80">{line}</p>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2 text-center">
          <Stat value={String(impact.classes)} label={`class${impact.classes === 1 ? '' : 'es'} missed`} />
          <Stat value={String(impact.days.length)} label={`class day${impact.days.length === 1 ? '' : 's'}`} />
          <Stat value={`${pct(impact.overallBefore.percent)}→${pct(impact.overallAfter.percent)}`} label="overall" small />
        </div>
        {action}
      </div>

      <div className="rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
        <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Every subject you’d miss</p>
        <ul className="mt-3 space-y-3">
          {impact.subjects.map((s, i) => {
            const sub = subject(s.subjectId);
            const st = STATUS[s.status];
            const before = s.before.percent ?? 100;
            const after = s.after.percent ?? 100;
            const target = model.inputs[s.subjectId]?.minPercent ?? 75;
            return (
              <li key={s.subjectId} style={{ animationDelay: `${120 + i * 70}ms` }} className="animate-rise">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: sub?.color }} />
                  <span className="min-w-0 flex-1 line-clamp-2 leading-tight text-sm font-bold">{sub?.name ?? 'Subject'}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${st.chip}`}>{st.label}</span>
                </div>
                <div className="relative mt-2 h-2 rounded-full bg-ink/8">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-ink/15" style={{ width: `${before}%` }} />
                  <div className={`absolute inset-y-0 left-0 origin-left rounded-full animate-fill ${st.bar}`} style={{ width: `${after}%` }} />
                  <div className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: `${target}%` }} title={`Target ${target}%`} />
                </div>
                <p className="mt-1.5 text-xs text-mute">
                  Miss {s.classes} class{s.classes === 1 ? '' : 'es'} · {pct(s.before.percent)} → <b className="text-ink">{pct(s.after.percent)}</b>
                  {s.status === 'relaxed'
                    ? ' · not checked'
                    : s.status === 'danger'
                      ? ` · can’t reach ${target}% by the end`
                      : !s.after.meetsMinimum && s.after.classesToRecover
                        ? ` · then go to the next ${s.after.classesToRecover} in a row`
                        : ` · ${s.after.safeSkips} bunk${s.after.safeSkips === 1 ? '' : 's'} left after`}
                </p>
              </li>
            );
          })}
        </ul>
        <details className="group mt-4 rounded-2xl bg-white/50 px-3 py-2 text-xs">
          <summary className="cursor-pointer font-bold text-mute marker:content-none">
            <span className="inline-block transition-transform group-open:rotate-90">›</span> Classes day by day
          </summary>
          <ul className="mt-2 space-y-1">
            {impact.days.map((d) => (
              <li key={d} className="flex gap-2">
                <span className="w-24 shrink-0 font-bold">{day(d)}</span>
                <span className="text-mute">
                  {leaveSessions(model.sessions, data.marks, { from: d, to: d }, today)
                    .map((s) => subject(s.subjectId)?.code || subject(s.subjectId)?.name)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <GoingAnyway model={model} data={data} today={today} from={from} to={to} exceptId={editingId} impact={impact} en={en} />
    </section>
  );
}

/** Exams (entered, else Bunty's guess) that overlap the trip, if any. */

/**
 * "Tickets booked? Going anyway?" (ADR 0048): the nearest change that makes the trip safe,
 * what to attend before leaving, and what each hit subject needs after you're back.
 */
function GoingAnyway({ model, data, today, from, to, exceptId, impact, en }: { model: AttendanceModel; data: AppData; today: IsoDate; from: IsoDate; to: IsoDate; exceptId: string | null; impact: LeaveImpact; en: boolean }) {
  const subject = (id: string) => data.subjects.find((s) => s.id === id);
  const nameOf = (id: string) => subject(id)?.code || subject(id)?.name || 'Subject';
  const hit = impact.subjects.filter((s) => s.status !== 'safe' && s.status !== 'relaxed');

  // Smallest change that makes it better: come back earlier, or leave later.
  const fix = useMemo(() => {
    if (impact.verdict === 'go') return null;
    const rank = { go: 0, careful: 1, risky: 2 } as const;
    const n = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    for (let k = 1; k <= n; k++) {
      const back = impactOf(model, data, today, from, addDays(to, -k), exceptId);
      if (rank[back.verdict] < rank[impact.verdict]) return { kind: 'back' as const, days: k, date: addDays(to, -k), verdict: back.verdict };
      const late = impactOf(model, data, today, addDays(from, k), to, exceptId);
      if (rank[late.verdict] < rank[impact.verdict]) return { kind: 'late' as const, days: k, date: addDays(from, k), verdict: late.verdict };
    }
    return null;
  }, [model, data, today, from, to, exceptId, impact.verdict]);

  // Classes of hit subjects between now and leaving.
  const before = useMemo(() => {
    const ids = new Set(hit.map((s) => s.subjectId));
    const out: Record<string, number> = {};
    for (const s of model.sessions) {
      if (s.date < today || s.date >= from || !ids.has(s.subjectId) || data.marks[sessionKey(s.date, s.slotId)]) continue;
      out[s.subjectId] = (out[s.subjectId] ?? 0) + 1;
    }
    return out;
  }, [model.sessions, data.marks, today, from, hit]);

  // After the trip: how much of what's left each hit subject needs.
  const after = hit.map((s) => {
    const input = model.inputs[s.subjectId];
    if (!input) return null;
    const left = Math.max(0, input.remaining - s.classes);
    const target = input.minPercent;
    const inp = { ...input, attended: input.attended, held: input.held + s.classes, remaining: left };
    const p = paceFor(inp, target);
    return { s, left, target, p };
  });

  if (impact.verdict === 'go' && hit.length === 0 && !examClash(data, from, to)) {
    return (
      <div className="rounded-[24px] bg-skip/10 p-4 text-sm">
        <p className="font-black uppercase">{en ? 'Nothing to fix' : 'Kuch karna nahi hai'} ✓</p>
        <p className="mt-1 text-mute">{en ? 'Every subject stays safe. Just mark the trip days as you go.' : 'Sab safe hai. Bas trip ke din mark kar dena.'}</p>
      </div>
    );
  }

  const tips: { icon: string; title: string; body: string }[] = [];
  const clash = examClash(data, from, to);
  if (clash) {
    tips.push({
      icon: '⚠️',
      title: clash.guess ? (en ? `${clash.label} may fall in your trip` : `${clash.label} trip ke beech aa sakte hain`) : en ? `Your trip overlaps ${clash.label}` : `Trip ${clash.label} se takra raha hai`,
      body: clash.guess
        ? en
          ? `Bunty’s guess is ${span(clash.from, clash.to)}. Keep the ticket cancellable until the date sheet is out, and set the real dates in Dates & target.`
          : `Bunty ka andaaza ${span(clash.from, clash.to)} hai. Date sheet aane tak cancel hone wala ticket rakh, aur asli dates Dates & target mein daal.`
        : en
          ? `Exams are ${span(clash.from, clash.to)}. Missing a paper is far worse than missing classes: move the trip.`
          : `Exams ${span(clash.from, clash.to)} hain. Paper chhootna class se kahin bura hai: trip aage-peeche kar.`,
    });
  }
  if (fix) {
    tips.push({
      icon: '✂️',
      title: fix.kind === 'back' ? (en ? `Come back ${fix.days} day${fix.days === 1 ? '' : 's'} earlier` : `${fix.days} din pehle wapas aa`) : en ? `Leave ${fix.days} day${fix.days === 1 ? '' : 's'} later` : `${fix.days} din baad nikal`,
      body:
        (fix.kind === 'back' ? (en ? `Last day away ${day(fix.date)}` : `Last day ${day(fix.date)}`) : en ? `Leave on ${day(fix.date)}` : `${day(fix.date)} ko nikal`) +
        (fix.verdict === 'go' ? (en ? ' and every subject is safe.' : ', sab safe ho jaayega.') : en ? ' and nothing goes red.' : ', koi subject red nahi hoga.'),
    });
  }
  const beforeList = Object.entries(before);
  if (beforeList.length) {
    tips.push({
      icon: '🎯',
      title: en ? 'Before you leave: no bunks' : 'Jaane se pehle: koi bunk nahi',
      body: beforeList.map(([id, n]) => `${nameOf(id)} ${n}`).join(' · ') + (en ? ' classes left before you go. Attend all of them.' : ' classes bachi hain jaane se pehle. Sab attend kar.'),
    });
  }
  for (const a of after) {
    if (!a) continue;
    const { s, left, target, p } = a;
    tips.push(
      !p.reachable
        ? {
            icon: '🚨',
            title: en ? `${nameOf(s.subjectId)} can’t reach ${target}%` : `${nameOf(s.subjectId)} ${target}% tak nahi jaayega`,
            body: en
              ? `Best you can still get is ${pct(s.after.bestPossiblePercent)}. Talk to the teacher before you go, or ask about approved leave.`
              : `Best ab bhi ${pct(s.after.bestPossiblePercent)} hai. Jaane se pehle teacher se baat kar, ya approved leave pooch.`,
          }
        : {
            icon: '📚',
            title: en ? `After: ${nameOf(s.subjectId)}, go to ${p.mustAttend} of ${left}` : `Wapas aake: ${nameOf(s.subjectId)} ki ${left} mein se ${p.mustAttend} jaana`,
            body:
              (en ? `That's ${Math.ceil(p.requiredRate ?? 0)}% of what's left, to finish at ${target}%.` : `Matlab bachi hui ka ${Math.ceil(p.requiredRate ?? 0)}%, ${target}% pe khatam karne ke liye.`) +
              (s.after.classesToRecover ? (en ? ` Back above ${target}% after ${s.after.classesToRecover} in a row.` : ` Lagatar ${s.after.classesToRecover} jaake ${target}% ke upar.`) : ''),
          },
    );
  }
  if ((data.semester?.excused ?? 'excluded') === 'excluded') {
    tips.push({
      icon: '📝',
      title: en ? 'Got approved leave?' : 'Approved leave mili?',
      body: en
        ? 'For a medical, family function or duty leave your college accepts, mark those days as Leave on Today. They won’t count against you.'
        : 'Medical, function ya duty leave college maanta hai toh Today pe un dino ko Leave mark kar. Woh count nahi hoga.',
    });
  }

  return (
    <div className="rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">{en ? 'Tickets booked? Going anyway?' : 'Ticket book ho gaya? Jaana hi hai?'}</p>
      <p className="mt-1 text-sm font-semibold">{en ? 'Here’s how to make it work:' : 'Aise sambhal:'}</p>
      <ol className="mt-3 space-y-2">
        {tips.map((tip, i) => (
          <li key={tip.title} style={{ animationDelay: `${i * 70}ms` }} className="flex gap-3 rounded-2xl bg-white/60 p-3 animate-rise">
            <span className="text-xl">{tip.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm leading-tight font-black">{tip.title}</span>
              <span className="mt-0.5 block text-xs text-mute">{tip.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Stat({ value, label, small = false }: { value: string; label: string; small?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/8 px-2 py-3">
      <p className={`leading-none font-black tabular-nums ${small ? 'text-base' : 'text-3xl'}`}>{value}</p>
      <p className="mt-1 text-[10px] font-bold tracking-wider text-white/55 uppercase">{label}</p>
    </div>
  );
}


function TripRow({ l, model, data, today, on, onOpen }: { l: PlannedLeave; model: AttendanceModel; data: AppData; today: IsoDate; on: boolean; onOpen: () => void }) {
  const impact = useImpact(model, data, today, l.from, l.to, l.id);
  const done = l.to < today;
  const dot = done ? 'bg-ink/20' : impact.verdict === 'go' ? 'bg-skip' : impact.verdict === 'careful' ? 'bg-call' : 'bg-must';
  return (
    <li className={`rounded-[20px] transition-all duration-300 ${on ? 'bg-ink text-white' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)] hover:-translate-y-0.5'} ${done ? 'opacity-60' : ''}`}>
      <button onClick={onOpen} className="flex w-full min-w-0 items-center gap-3 p-3 text-left">
        <span className="text-2xl">{/^\p{Extended_Pictographic}/u.test(l.name) ? [...l.name][0] : '🏠'}</span>
        <span className="min-w-0 flex-1">
          <span className="block line-clamp-2 leading-tight text-sm font-black">{clean(l.name)}</span>
          <span className={`block text-xs ${on ? 'text-white/60' : 'text-mute'}`}>
            {span(l.from, l.to)} · {done ? 'done' : `${impact.classes} class${impact.classes === 1 ? '' : 'es'}`}
          </span>
        </span>
        <span className={`ml-auto size-2.5 shrink-0 rounded-full ${dot}`} />
      </button>
    </li>
  );
}

type Window = 'month' | 'next' | 'sem';

function DaysOff({ model, data, today, onPick }: { model: AttendanceModel; data: AppData; today: IsoDate; onPick: (d: IsoDate) => void }) {
  const [win, setWin] = useState<Window>('month');
  const end = model.rules!.lastTeachingDay;
  /** First day of the month after `d`'s month. */
  const monthEnd = (d: IsoDate): IsoDate => {
    const y = Number(d.slice(0, 4));
    const m = Number(d.slice(5, 7));
    return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  };
  const thisMonthEnd = addDays(monthEnd(today), -1);
  const nextStart = addDays(thisMonthEnd, 1);
  const nextEnd = addDays(monthEnd(nextStart), -1);
  const range =
    win === 'month' ? { from: today, to: thisMonthEnd } : win === 'next' ? { from: nextStart, to: nextEnd } : { from: today, to: end };
  const label = win === 'month' ? MONTHS[Number(today.slice(5, 7)) - 1] : win === 'next' ? MONTHS[Number(nextStart.slice(5, 7)) - 1] : 'the semester';

  const result = useMemo(() => {
    const planned = new Set(otherPlanned(model, data, today, null).map((s) => sessionKey(s.date, s.slotId)));
    const base = model.planInputs;
    const open = model.sessions.filter((s) => !planned.has(sessionKey(s.date, s.slotId)));
    return bestDaysOff(base, open, data.marks, range, today, leaveOptions(data));
  }, [model, data, today, range.from, range.to]);

  const n = result.dates.length;
  return (
    <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-3 rounded-[24px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">How many days can I take off?</p>
      <Segmented<Window>
        label="Which period"
        size="sm"
        value={win}
        onChange={setWin}
        options={[
          { value: 'month', label: `Rest of ${MONTHS[Number(today.slice(5, 7)) - 1]}` },
          { value: 'next', label: MONTHS[Number(nextStart.slice(5, 7)) - 1]! },
          { value: 'sem', label: 'Whole sem' },
        ]}
      />
      <div className="flex items-end gap-3">
        <p key={`${win}${n}`} className="text-[56px] leading-none font-black text-indigo tabular-nums animate-pop">
          {n}
        </p>
        <p className="pb-1.5 text-sm leading-tight">
          <b>day{n === 1 ? '' : 's'} off</b> in {label}
          <span className="block text-xs text-mute">
            out of {result.classDays} class day{result.classDays === 1 ? '' : 's'} · keeps {data.semester?.reserve ?? 2} emergency bunks in every subject
          </span>
        </p>
      </div>
      {n > 0 ? (
        <>
          <p className="text-xs font-semibold">Best days (lightest first, tap one to plan it):</p>
          <div className="flex flex-wrap gap-1.5">
            {result.dates.slice(0, 24).map((d, i) => (
              <button
                key={d}
                onClick={() => onPick(d)}
                style={{ animationDelay: `${i * 40}ms` }}
                className="rounded-full bg-skip/12 px-3 py-1.5 text-xs font-bold text-ink transition-all duration-300 animate-rise hover:-translate-y-0.5 hover:bg-skip hover:text-white"
              >
                {day(d)}
              </button>
            ))}
            {n > 24 && <span className="px-2 py-1.5 text-xs text-mute">+{n - 24} more</span>}
          </div>
          <p className="text-[11px] text-mute">These are separate days, not one long trip. Taking all of them uses up every spare bunk.</p>
        </>
      ) : (
        <p className="rounded-2xl bg-call/15 px-3 py-2 text-xs">
          {result.classDays === 0 ? 'No class days left in this period.' : 'No whole day is free without eating your emergency bunks. Try skipping single classes on the Today screen instead.'}
        </p>
      )}
    </section>
  );
}
