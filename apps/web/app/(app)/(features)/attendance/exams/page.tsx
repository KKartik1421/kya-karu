'use client';

/**
 * Seniors' date sheets (Phase 1 spec §4.9, ADR 0006, 0029, 0049). One job: collect seniors'
 * and your own past date sheets so Bunty can guess this semester's exam dates. Your real exam
 * dates are set in Dates & target; going home is a trip in Holidays & exams, and tickets are in
 * Leave analysis. The guess comes from core (`predictExams`) and is always a window, never a promise.
 */
import Link from 'next/link';
import { useMemo, useRef, useState, useEffect } from 'react';
import {
  WEEKDAY_NAMES,
  addDays,
  compareDates,
  paperDates,
  predictExams,
  toDayNumber,
  weekdayOf,
  type Confidence,
  type DateWindow,
  type ExamKind,
  type ExamPaper,
  type ExamPrediction,
  type ExamSchedule,
  type ExamSource,
  type IsoDate,
} from '@kyakaru/core/calendar';
import { AiKeySheet } from '@/components/ai-key-sheet';
import { Button, Field, PageHeader, Segmented, Sheet, Stepper, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { buntyPrefs } from '@/lib/bunty';
import { countFreePhoto, freePhotosUsed, keyComesFirst, ownKeyForRequest } from '@/lib/ai-key';
import { examSchedules, nextExamKind, papersFromRows, papersFromText, yearHint } from '@/lib/exams';
import { localToday } from '@/lib/model';
import { ACCEPT, importFile } from '@/lib/photo/files';
import { readOnPhone } from '@/lib/photo/ocr';
import type { ExtractedExams, PhotoError } from '@/lib/photo/schema';
import { type Shared, useSharedHandoff } from '@/lib/shared-file';
import { newId, updateData, useAppData, useHydrated, type AppData } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const day = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]!.slice(0, 3)}, ${short(d)}`;
const span = (w: DateWindow) => (w.from === w.to ? day(w.from) : w.from.slice(0, 7) === w.to.slice(0, 7) ? `${Number(w.from.slice(8, 10))}–${short(w.to)}` : `${short(w.from)} – ${short(w.to)}`);
const daysBetween = (a: IsoDate, b: IsoDate) => toDayNumber(b) - toDayNumber(a);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

const CONFIDENCE: Record<Confidence, { label: string; chip: string; hi: string; en: string }> = {
  official: { label: 'Official dates', chip: 'bg-skip text-white', hi: 'Official date sheet aa gayi ✅', en: 'The official date sheet is out ✅' },
  high: { label: 'Good guess', chip: 'bg-white text-ink', hi: 'Pichle saalon ka pattern ek jaisa hai 👍', en: 'Past years agree with each other 👍' },
  medium: { label: 'Rough guess', chip: 'bg-call text-ink', hi: 'Andaaza hai, thoda idhar udhar ho sakta hai', en: 'A rough guess: it can move a few days' },
  low: { label: 'Early guess', chip: 'bg-white/20 text-white', hi: 'Abhi kam data hai, ek aur schedule daal de toh pakka hoga', en: 'Not much to go on yet: add another schedule to sharpen it' },
};

const SOURCE: Record<ExamSource, string> = { senior: 'Seniors’', own: 'Mine (past)', official: 'This sem (official)' };

export default function ExamsPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const [kindChoice, setKind] = useState<ExamKind | null>(null);
  const [editing, setEditing] = useState<ExamSchedule | 'new' | null>(null);
  const [shared, setShared] = useState<Shared | null>(null);
  // Shared from WhatsApp / Gallery / Files (ADR 0034): open a new schedule with it.
  useSharedHandoff((s) => {
    setShared(s);
    setEditing('new');
  });
  const kind = kindChoice ?? (hydrated ? nextExamKind(data, today) : 'end');
  // Bunty's guess from clues only (seniors' and past schedules), not from the dates you set.
  const prediction = useMemo(() => {
    if (!hydrated || !data.semester) return null;
    const clues = examSchedules({ ...data, entries: data.entries.filter((e) => e.kind !== 'exam-period') }).filter((s) => s.source !== 'official');
    return predictExams(clues, { start: data.semester.start, lastTeachingDay: data.semester.lastTeachingDay }, kind);
  }, [data, kind, hydrated]);
  if (!hydrated) return null;

  const en = buntyPrefs(data).lang === 'english';
  const schedules = examSchedules(data).filter((s) => s.kind === kind && s.source !== 'official' && !s.id.startsWith('rough-'));
  const remove = async (s: ExamSchedule) => {
    if (!(await askFirst(`Delete “${s.label}”? Bunty stops using it for predictions.`))) return;
    updateData((d) => ({ ...d, exams: (d.exams ?? []).filter((x) => x.id !== s.id) }));
  };

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance/leave"
          eyebrow="Bunty's exam guess"
          title={
            <>
              Seniors&apos;
              <br />
              date sheets
            </>
          }
          action={<span className="mb-1 text-5xl animate-bob">🔮</span>}
        />
        <p className="mt-2 text-sm text-mute">
          Add your seniors&apos; (or your own past) date sheets. Bunty lines them up with this semester and guesses your exam dates. Your real exam dates go in{' '}
          <Link href="/attendance/setup/semester#exams" className="font-bold text-indigo underline-offset-2 hover:underline">
            Dates &amp; target
          </Link>
          .
        </p>
      </div>

      {!data.semester ? (
        <section style={{ '--i': 1 } as React.CSSProperties} className="rounded-[24px] bg-ink p-6 text-white">
          <p className="text-lg font-black uppercase">Set up first</p>
          <p className="mt-1 text-sm text-white/70">Bunty needs your semester dates to line exams up with them.</p>
          <Link href="/attendance/setup/semester" className="mt-4 inline-block">
            <Button variant="accent">Set semester dates →</Button>
          </Link>
        </section>
      ) : (
        <>
          <div style={{ '--i': 1 } as React.CSSProperties}>
            <Segmented
              label="Which exams"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'mid', label: '📝 Mid-sem' },
                { value: 'end', label: '🎓 End-sem' },
              ]}
            />
          </div>

          <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
            <div className="space-y-5">
              {prediction ? (
                <>
                  <PredictionCard p={prediction} kind={kind} data={data} today={today} en={en} />
                  {prediction.guess.length > 0 && <OrderCard p={prediction} en={en} />}
                </>
              ) : (
                <section style={{ '--i': 2 } as React.CSSProperties} className="rounded-[24px] bg-ink p-6 text-white">
                  <p className="text-4xl">🔮</p>
                  <p className="mt-3 text-xl font-black uppercase [font-stretch:125%]">{en ? 'Give Bunty a past schedule' : 'Bunty ko ek purana schedule de'}</p>
                  <p className="mt-2 text-sm text-white/70">
                    {en
                      ? `Add a senior’s ${kind === 'mid' ? 'mid-sem' : 'end-sem'} date sheet, or your own from a past semester. Bunty lines it up with this semester and guesses your exam dates.`
                      : `Senior ki ${kind === 'mid' ? 'mid-sem' : 'end-sem'} date sheet daal, ya apne pichle sem ki. Bunty is sem ke hisaab se exam dates ka andaaza laga dega.`}
                  </p>
                  <Button variant="accent" className="mt-5" onClick={() => setEditing('new')}>
                    + Add a schedule
                  </Button>
                </section>
              )}
            </div>

            <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">What Bunty predicts from</p>
                  <h2 className="text-xl font-black uppercase [font-stretch:125%]">Schedules</h2>
                </div>
                <Button variant="ink" className="h-10 px-4" onClick={() => setEditing('new')}>
                  + Add
                </Button>
              </div>
              {schedules.length === 0 && <p className="rounded-[20px] border border-dashed border-line p-4 text-sm text-mute">No {kind === 'mid' ? 'mid-sem' : 'end-sem'} schedules yet.</p>}
              <ul className="space-y-2">
                {schedules.map((s) => {
                  const dates = paperDates(s.papers);
                  const fixed = s.id.startsWith('hist-') || s.id.startsWith('cal-');
                  return (
                    <li key={s.id} className="group rounded-[20px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] transition-transform hover:-translate-y-0.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="line-clamp-2 leading-tight font-black">{s.label}</p>
                          <p className="mt-0.5 text-xs text-mute">
                            {dates.length ? span({ from: dates[0]!, to: dates[dates.length - 1]! }) : '—'}
                            {' · '}
                            {s.rangeOnly ? (s.paperCount ? plural(s.paperCount, 'paper') : 'dates only') : plural(dates.length, 'exam day')}
                            {s.gap !== undefined ? ` · ${s.gap} day gap` : ''}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase ${s.source === 'official' ? 'bg-skip/15 text-skip' : 'bg-indigo/10 text-indigo'}`}>
                          {SOURCE[s.source]}
                        </span>
                      </div>
                      {fixed ? (
                        <p className="mt-2 text-[11px] text-mute">From your {s.id.startsWith('hist-') ? 'past semester’s' : ''} calendar. Change it there.</p>
                      ) : (
                        <div className="mt-3 flex gap-2">
                          <Button variant="soft" className="h-9 px-4 text-[11px]" onClick={() => setEditing(s)}>
                            Edit
                          </Button>
                          <Button variant="danger" className="h-9 px-4 text-[11px]" onClick={() => remove(s)}>
                            Delete
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-mute">
                {en
                  ? 'Get your seniors’ date sheets on WhatsApp and add them here. They stay on your phone; nothing is shared.'
                  : 'Seniors se WhatsApp pe date sheet maang aur yahan daal. Sab tere phone pe rehta hai, kisi ke saath share nahi hota.'}
              </p>
            </section>
          </div>
        </>
      )}

      {editing && <ScheduleEditor key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} kind={kind} data={data} today={today} shared={editing === 'new' ? shared : null} onClose={() => (setEditing(null), setShared(null))} />}
    </main>
  );
}

// ---------------------------------------------------------------------------------------

function PredictionCard({ p, kind, data, today, en }: { p: ExamPrediction; kind: ExamKind; data: AppData; today: IsoDate; en: boolean }) {
  const c = CONFIDENCE[p.confidence];
  const sem = data.semester!;
  const anchor = kind === 'end' ? sem.lastTeachingDay : sem.start;
  const toStart = daysBetween(today, p.start.from);
  return (
    <section style={{ '--i': 2 } as React.CSSProperties} className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-[0_20px_50px_rgb(11_11_11/0.25)]">
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-indigo/40 blur-3xl animate-[pulse_6s_ease-in-out_infinite]" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-full px-3 py-1 text-[10px] font-black tracking-wider uppercase ${c.chip}`}>{c.label}</span>
          {p.basis > 0 && <span className="text-[11px] text-white/60">{en ? `From ${plural(p.basis, 'past schedule')}` : `${p.basis} purane schedule se`}</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">{en ? 'First paper' : 'Pehla paper'}</p>
            <p className="mt-1 text-2xl leading-tight font-black">{span(p.start)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">{en ? 'Last paper' : 'Aakhri paper'}</p>
            <p className="mt-1 text-2xl leading-tight font-black">{span(p.end)}</p>
          </div>
        </div>
        {toStart > 0 && (
          <p className="mt-3 text-sm text-white/80">
            ⏳ <b className="text-white">{toStart}</b> {en ? `days to go${p.start.from !== p.start.to ? ' (earliest)' : ''}` : `din bache${p.start.from !== p.start.to ? ' (jaldi se jaldi)' : ''}`}
          </p>
        )}
        <Timeline p={p} anchor={anchor} anchorLabel={kind === 'end' ? (en ? 'Last class' : 'Aakhri class') : en ? 'Classes began' : 'Sem shuru'} today={today} en={en} />
        <div className="mt-4 flex flex-wrap gap-2 text-[12px]">
          {p.papers !== null && <span className="rounded-full bg-white/10 px-3 py-1.5">📝 {plural(p.papers, 'paper')}</span>}
          {p.gap && (
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              ↔ {en ? `usually ${p.gap.typical} day${p.gap.typical === 1 ? '' : 's'} apart` : `aam taur pe ${p.gap.typical} din ka fark`}
            </span>
          )}
          {kind === 'end' && p.prep.max > 0 && (
            <span className="rounded-full bg-white/10 px-3 py-1.5">📚 {en ? `prep leave ${p.prep.min === p.prep.max ? p.prep.min : `${p.prep.min}–${p.prep.max}`} days` : `${p.prep.min === p.prep.max ? p.prep.min : `${p.prep.min}–${p.prep.max}`} din ki PL`}</span>
          )}
        </div>
        <p className="mt-4 rounded-2xl bg-white/8 p-3 text-[13px] leading-snug text-white/85">
          🐓 {en ? c.en : c.hi}.{' '}
          {p.confidence === 'official'
            ? p.offBy !== undefined
              ? p.offBy === 0
                ? en
                  ? 'Bunty’s prediction was spot on 🎯'
                  : 'Bunty ka andaaza ekdum sahi tha 🎯'
                : en
                  ? `Bunty’s prediction was off by ${plural(p.offBy, 'day')}: re-check your ticket.`
                  : `Bunty ${p.offBy} din se chook gaya: apna ticket check kar le.`
              : ''
            : en
              ? 'It’s only a prediction: colleges can change dates, so keep tickets cancellable until the official date sheet is out.'
              : 'Ye sirf andaaza hai: college kabhi bhi dates badal sakta hai, toh official date sheet aane tak cancel hone wala ticket le.'}
        </p>
      </div>
    </section>
  );
}

/**
 * Anchor → exams → go home → back, as a dated step list (ADR 0048): every step says its date
 * (or date range, when it's a guess) and how far away it is, with a "today" marker in between.
 */
function Timeline({ p, anchor, anchorLabel, today, en }: { p: ExamPrediction; anchor: IsoDate; anchorLabel: string; today: IsoDate; en: boolean }) {
  const guess = p.confidence !== 'official';
  const when = (w: DateWindow) => {
    const a = daysBetween(today, w.from);
    const b = daysBetween(today, w.to);
    if (b < 0) return 'done';
    if (a <= 0 && b >= 0) return 'now';
    if (!en) return a === b ? `${a} din mein` : `${a}–${b} din mein`;
    return a === b ? `in ${a} day${a === 1 ? '' : 's'}` : `in ${a}–${b} days`;
  };
  const steps: { key: string; icon: string; label: string; w: DateWindow; dot: string; note?: string }[] = [
    { key: 'anchor', icon: '🏫', label: anchorLabel, w: { from: anchor, to: anchor }, dot: 'bg-white' },
    { key: 'first', icon: '📝', label: en ? (guess ? 'First paper · likely between' : 'First paper') : guess ? 'Pehla paper · shayad' : 'Pehla paper', w: p.start, dot: 'bg-indigo-soft' },
    { key: 'last', icon: '🏁', label: en ? (guess ? 'Last paper · likely between' : 'Last paper') : guess ? 'Aakhri paper · shayad' : 'Aakhri paper', w: p.end, dot: 'bg-indigo-soft' },
  ];
  const todayAt = steps.findIndex((s) => compareDates(s.w.from, today) > 0);
  return (
    <ol className="relative mt-5 space-y-0">
      {steps.map((s, i) => {
        const range = s.w.from !== s.w.to;
        const st = when(s.w);
        return (
          <li key={s.key} style={{ animationDelay: `${i * 80}ms` }} className="animate-rise">
            {i === todayAt && (
              <div className="flex items-center gap-2 py-1 pl-[18px]">
                <span className="h-px flex-1 bg-white/40" />
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black tracking-wider text-ink uppercase">{en ? 'Today' : 'Aaj'} · {short(today)}</span>
                <span className="h-px flex-1 bg-white/40" />
              </div>
            )}
            <div className="relative flex items-start gap-3 pb-3">
              {i < steps.length - 1 && <span className="absolute top-6 bottom-0 left-[13px] w-px bg-white/15" />}
              <span className={`relative mt-1 grid size-[27px] shrink-0 place-items-center rounded-full text-sm ${st === 'done' ? 'bg-white/10 opacity-50' : 'bg-white/10'}`}>
                {s.icon}
                <span className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-ink ${s.dot}`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold tracking-[.2em] text-white/50 uppercase">{s.label}</p>
                <p className={`text-base leading-tight font-black ${st === 'done' ? 'text-white/50' : ''}`}>
                  {range ? `${short(s.w.from)} – ${short(s.w.to)}` : short(s.w.from)}
                </p>
                {s.note && <p className="text-[11px] text-white/45">{s.note}</p>}
              </div>
              <span className={`mt-1 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${st === 'now' ? 'bg-white text-ink' : st === 'done' ? 'text-white/40' : 'bg-white/10 text-white/80'}`}>
                {st === 'now' ? (en ? 'now' : 'abhi') : st === 'done' && !en ? 'ho gaya' : st}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}




/** The most class days at the end of the semester that can be skipped and still be safe (up to 3). */

function OrderCard({ p, en }: { p: ExamPrediction; en: boolean }) {
  return (
    <section style={{ '--i': 5 } as React.CSSProperties} className="rounded-[24px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">
        {p.confidence === 'official' ? (en ? 'Your date sheet' : 'Teri date sheet') : en ? 'If it goes like last time' : 'Agar pichli baar jaisa hua'}
      </p>
      <ol className="mt-3 space-y-1.5">
        {p.guess.map((g, i) => (
          <li key={`${i}-${g.date}`} className="flex items-baseline justify-between gap-3 text-sm animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <span className="min-w-0 line-clamp-2 leading-tight font-semibold">{g.subject}</span>
            <span className={`shrink-0 tabular-nums ${p.confidence === 'official' ? 'font-bold' : 'text-mute'}`}>
              {p.confidence === 'official' ? '' : '~'}
              {day(g.date)}
            </span>
          </li>
        ))}
      </ol>
      {p.gap && p.gap.typical >= 4 && (
        <p className="mt-3 text-xs text-mute">
          {en ? `Papers are usually ${p.gap.typical} days apart. Going home in between is possible but risky if a date moves.` : `Papers mein aam taur pe ${p.gap.typical} din ka gap. Beech mein ghar ja sakta hai, par date badli toh risky.`}
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------------------
// Adding or editing a schedule: Bunty's quick questions, or the full list of papers
// from a photo, a file, pasted text or typing.

type Mode = 'quick' | 'papers';
const PHOTO_ERROR: Partial<Record<PhotoError | 'no-table' | 'unsupported' | 'old-excel' | 'broken', string>> = {
  'not-configured': 'The free reader couldn’t make that photo out. Try a straighter, brighter one, add your own AI key (Gemini’s is free), or fill it in quickly.',
  'own-key-bad': 'Your AI key didn’t work. Check it, or fill it in another way.',
  'own-key-credit': 'Your AI key is out of credit.',
  busy: 'The AI is busy right now. Try again in a minute.',
  offline: 'No internet right now 📴 The free reader couldn’t make that photo out, or isn’t saved on this phone yet. Paste, files and quick fill work offline.',
  unreadable: 'I couldn’t read an exam schedule in that. Try a straighter, brighter photo.',
  'no-table': 'I couldn’t find exam dates in that file.',
  unsupported: 'I can’t read that kind of file. Use a photo, PDF, Excel, Word or CSV.',
  'old-excel': 'That’s an old .xls file: save it as .xlsx or CSV first.',
  broken: 'I couldn’t open that file.',
};

function ScheduleEditor({
  initial,
  kind: defaultKind,
  data,
  today,
  shared,
  onClose,
}: {
  initial: ExamSchedule | null;
  kind: ExamKind;
  data: AppData;
  today: IsoDate;
  shared?: Shared | null;
  onClose: () => void;
}) {
  const sem = data.semester!;
  const [source, setSource] = useState<ExamSource>(initial?.source ?? 'senior');
  const [kind, setKind] = useState<ExamKind>(initial?.kind ?? defaultKind);
  const defaultAnchor = (k: ExamKind) => addDays(k === 'end' ? sem.lastTeachingDay : sem.start, -364);
  const [label, setLabel] = useState(initial?.label ?? '');
  const [anchor, setAnchor] = useState<IsoDate>(initial?.anchor ?? defaultAnchor(initial?.kind ?? defaultKind));
  const [mode, setMode] = useState<Mode>(initial ? (initial.rangeOnly ? 'quick' : 'papers') : 'quick');
  const dates = initial ? paperDates(initial.papers) : [];
  const [first, setFirst] = useState<IsoDate>(dates[0] ?? addDays(anchor, kind === 'end' ? 7 : 50));
  const [last, setLast] = useState<IsoDate>(dates[dates.length - 1] ?? addDays(anchor, kind === 'end' ? 16 : 55));
  const [count, setCount] = useState(initial?.paperCount ?? 5);
  const [gap, setGap] = useState(initial?.gap ?? 1);
  const [nextStart, setNextStart] = useState<IsoDate | ''>(initial?.nextStart ?? '');
  const [papers, setPapers] = useState<ExamPaper[]>(initial && !initial.rangeOnly ? [...initial.papers] : []);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  /** The photo the free reader read, in case the student wants an AI to try it instead. */
  const [lastPhoto, setLastPhoto] = useState<File | null>(null);

  const official = source === 'official';
  const year = yearHint(official ? sem.lastTeachingDay : anchor, today);
  const changeKind = (k: ExamKind) => {
    setKind(k);
    if (!initial) setAnchor(defaultAnchor(k));
  };

  const take = (found: ExamPaper[], how: string) => {
    if (found.length === 0) return setMessage('I couldn’t find any exam dates in that. Check it, or fill it in quickly.');
    setPapers(found);
    setMode('papers');
    setMessage(`✓ Found ${plural(found.length, 'paper')} ${how}. Check the dates below before saving.`);
  };

  const pick = async (f: File, ai = false) => {
    setBusy(true);
    setMessage(null);
    try {
      const got = await importFile(f, 'exams');
      if (got.kind === 'error') return setMessage(PHOTO_ERROR[got.error] ?? 'I couldn’t open that file.');
      if (got.kind === 'table') return take(papersFromRows(got.rows, year), `in your ${got.source} file (read on your phone, no AI)`);
      if (!ai && !keyComesFirst()) {
        const found = papersFromRows((await readOnPhone(got.canvas)) ?? [], year);
        if (found.length > 1) {
          setLastPhoto(f);
          return take(found, `in the ${got.source} (read free on your phone)`);
        }
      }
      setLastPhoto(null);
      if (!navigator.onLine) return setMessage(PHOTO_ERROR.offline ?? 'No internet.');
      const res = await fetch('/api/timetable-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ doc: 'exams', image: got.data, mediaType: 'image/jpeg', own: ownKeyForRequest(), freeUsed: freePhotosUsed() }),
      });
      const body = (await res.json().catch(() => ({ error: 'failed' }))) as Partial<ExtractedExams> & { error?: PhotoError; reader?: string };
      if (!res.ok || body.error) {
        setMessage(PHOTO_ERROR[body.error ?? 'failed'] ?? 'Something went wrong. Try again in a minute.');
        if (body.error === 'not-configured' || body.error === 'own-key-bad' || body.error === 'own-key-credit') setKeyOpen(true);
        return;
      }
      if (body.reader === 'kyakaru' || body.reader === 'kyakaru-free') countFreePhoto();
      if (body.kind === 'mid' || body.kind === 'end') changeKind(body.kind);
      const fixed = (body.papers ?? []).map((p) => ({ date: p.date.startsWith('0000') ? `${year}${p.date.slice(4)}` : p.date, subject: p.subject || 'Paper', ...(p.time ? { time: p.time } : {}) }));
      take(fixed.filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.date)), `in the photo (read with AI)${body.note ? `. ${body.note}` : ''}`);
    } catch {
      setMessage('Something went wrong. Try again in a minute.');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };

  const valid = mode === 'quick' ? first && last && first <= last : papers.length > 0 && papers.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.date));
  const save = () => {
    const sorted = [...papers].sort((a, b) => compareDates(a.date, b.date));
    const schedule: ExamSchedule = {
      id: initial?.id ?? newId('exam'),
      label: label.trim() || (official ? `This sem ${kind === 'mid' ? 'mid-sem' : 'end-sem'} (official)` : `${SOURCE[source]} ${kind === 'mid' ? 'mid-sem' : 'end-sem'} ${anchor.slice(0, 4)}`),
      source,
      kind,
      ...(official ? {} : { anchor }),
      ...(mode === 'quick'
        ? { papers: first === last ? [{ date: first, subject: 'Exams' }] : [{ date: first, subject: 'First paper' }, { date: last, subject: 'Last paper' }], rangeOnly: true, paperCount: count, gap }
        : { papers: sorted }),
      ...(kind === 'end' && !official && nextStart ? { nextStart } : {}),
    };
    updateData((d) => ({ ...d, exams: [...(d.exams ?? []).filter((x) => x.id !== schedule.id), schedule] }));
    onClose();
  };

  // A shared file is read straight away; shared text goes into the paste box.
  const usedShared = useRef(false);
  useEffect(() => {
    if (!shared || usedShared.current) return;
    usedShared.current = true;
    setMode('papers');
    if (shared.file) void pick(shared.file);
    else if (shared.text) setPaste(shared.text);
  }, [shared]);

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={initial ? 'Edit schedule' : 'Add a schedule'}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" className="flex-1" disabled={!valid || busy} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <Field label="Whose schedule?">
          {() => (
            <Segmented
              size="sm"
              label="Whose schedule"
              value={source}
              onChange={setSource}
              options={[
                { value: 'senior', label: 'Seniors’' },
                { value: 'own', label: 'Mine (past)' },
              ]}
            />
          )}
        </Field>
        <Field label="Mid-sem or end-sem?">
          {() => (
            <Segmented
              size="sm"
              label="Mid-sem or end-sem"
              value={kind}
              onChange={changeKind}
              options={[
                { value: 'mid', label: '📝 Mid-sem' },
                { value: 'end', label: '🎓 End-sem' },
              ]}
            />
          )}
        </Field>
        {!official && (
          <Field
            label={kind === 'end' ? 'Last class day that semester' : 'When classes started that semester'}
            hint={kind === 'end' ? 'Bunty measures how long after the last class the exams began. A rough date is fine.' : 'Bunty measures how far into the semester the mid-sems came. A rough date is fine.'}
          >
            {(id) => <input id={id} type="date" className={inputClass} value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} />}
          </Field>
        )}

        <div className="rounded-[20px] border border-dashed border-indigo/40 bg-indigo/5 p-3">
          <p className="text-[10px] font-bold tracking-[.22em] text-indigo uppercase">Got the date sheet?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="accent" className="h-10 px-4 text-[11px]" disabled={busy} onClick={() => file.current?.click()}>
              {busy ? 'Reading…' : '📷 Photo or file'}
            </Button>
            <Button variant="soft" className="h-10 px-4 text-[11px]" onClick={() => setMode('papers')}>
              ✍️ Type papers
            </Button>
          </div>
          <input ref={file} type="file" accept={ACCEPT} className="hidden" onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])} />
          <textarea
            className={`${inputClass} mt-2 h-20 resize-none py-2 text-[13px]`}
            placeholder={'Or paste the WhatsApp message:\n12/05 Tue – OS\n14/05 Thu – DBMS'}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
          />
          {paste.trim() && (
            <Button variant="ink" className="mt-2 h-9 px-4 text-[11px]" onClick={() => take(papersFromText(paste, year), 'in the text')}>
              Read pasted text
            </Button>
          )}
          <p className="mt-2 text-[11px] text-mute">Everything is read on your phone for free. Only a photo it can’t read goes to an AI.</p>
        </div>

        {message && <p className="rounded-2xl bg-white/70 p-3 text-sm animate-rise">{message}</p>}
        {lastPhoto && !busy && (
          <button onClick={() => void pick(lastPhoto, true)} className="text-xs font-bold text-indigo hover:underline">
            ✨ Lots wrong? Read it with AI
          </button>
        )}

        <Segmented
          size="sm"
          label="How to fill it in"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'quick', label: '⚡ Quick: just tell Bunty' },
            { value: 'papers', label: `📋 Every paper${papers.length ? ` (${papers.length})` : ''}` },
          ]}
        />

        {mode === 'quick' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="First paper">{(id) => <input id={id} type="date" className={inputClass} value={first} onChange={(e) => e.target.value && (setFirst(e.target.value), e.target.value > last && setLast(e.target.value))} />}</Field>
              <Field label="Last paper">{(id) => <input id={id} type="date" className={inputClass} value={last} min={first} onChange={(e) => e.target.value && setLast(e.target.value)} />}</Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="How many papers?">{() => <Stepper label="papers" value={count} min={1} max={15} onChange={setCount} />}</Field>
              <Field label="Days off between" hint={gap === 0 ? 'Back to back' : `${gap} day${gap === 1 ? '' : 's'} free between papers`}>
                {() => <Stepper label="days off between papers" value={gap} min={0} max={10} onChange={setGap} />}
              </Field>
            </div>
          </div>
        ) : (
          <PaperList papers={papers} onChange={setPapers} defaultDate={first} />
        )}

        {kind === 'end' && !official && (
          <Field label="Next semester’s classes started (optional)" hint="Tells Bunty how long the vacation was, for your trip back.">
            {(id) => <input id={id} type="date" className={inputClass} value={nextStart} onChange={(e) => setNextStart(e.target.value)} />}
          </Field>
        )}
        <Field label="Name (optional)">
          {(id) => <input id={id} className={inputClass} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="Rahul bhaiya’s date sheet" />}
        </Field>
      </Sheet>
      {keyOpen && <AiKeySheet onClose={() => setKeyOpen(false)} />}
    </>
  );
}

function PaperList({ papers, onChange, defaultDate }: { papers: ExamPaper[]; onChange: (p: ExamPaper[]) => void; defaultDate: IsoDate }) {
  const set = (i: number, patch: Partial<ExamPaper>) => onChange(papers.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const add = () => onChange([...papers, { date: papers.length ? addDays(papers[papers.length - 1]!.date, 2) : defaultDate, subject: '' }]);
  return (
    <div className="space-y-2">
      {papers.map((p, i) => (
        <div key={i} className="grid grid-cols-[9.75rem_minmax(0,1fr)_2.25rem] items-center gap-1.5 animate-rise">
          <input type="date" aria-label={`Paper ${i + 1} date`} className={`${inputClass} px-2 text-[13px]`} value={p.date} onChange={(e) => e.target.value && set(i, { date: e.target.value })} />
          <input aria-label={`Paper ${i + 1} subject`} className={`${inputClass} px-3 text-[13px]`} value={p.subject} placeholder="Subject" onChange={(e) => set(i, { subject: e.target.value })} />
          <button
            type="button"
            aria-label={`Remove paper ${i + 1}`}
            onClick={() => onChange(papers.filter((_, j) => j !== i))}
            className="grid size-9 place-items-center rounded-full bg-must/10 text-must transition-transform hover:rotate-90"
          >
            ×
          </button>
        </div>
      ))}
      <Button variant="soft" className="h-10 w-full text-[11px]" onClick={add}>
        + Add a paper
      </Button>
    </div>
  );
}
