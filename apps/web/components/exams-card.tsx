'use client';

/**
 * Exams live in Dates & target (ADR 0049, 0050): mid-sems (1, 2…), end-sems, lab exams or any
 * other exam, each given roughly
 * ("3rd week of Feb, about 2 weeks"), as a start–end range, or paper by paper from the
 * date sheet. Bunty says whether it matches his guess from seniors' and past schedules.
 * Going home afterwards is a trip, added in Holidays & exams; this card only links there.
 */
import Link from 'next/link';
import { useState } from 'react';
import { addDays, compareDates, predictExams, roughWeekRange, type ExamPaper, type IsoDate, type RoughDate, type RoughWeek } from '@kyakaru/core/calendar';
import { Button, Field, Segmented, Sheet, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { EXAM_TYPE, examKindOf, examLabel, examList, examSchedules, examPrediction } from '@/lib/exams';
import { localToday } from '@/lib/model';
import { newId, updateData, useAppData, type AppData, type ExamType, type StoredEntry } from '@/lib/store';

type Kind = 'mid' | 'end';
const TYPES: ExamType[] = ['mid', 'end', 'lab', 'other'];
const TYPE_HINT: Record<ExamType, string> = {
  mid: 'Mid-sem 1, Mid-sem 2: add each one',
  end: 'The big ones at the end',
  lab: 'Practicals and vivas',
  other: 'Class test week, re-exam, anything',
};
type Mode = 'rough' | 'range' | 'sheet';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const d = (x: IsoDate) => `${Number(x.slice(8, 10))} ${MONTHS[Number(x.slice(5, 7)) - 1]}`;
const range = (a: IsoDate, b: IsoDate) => (a === b ? d(a) : `${d(a)} – ${d(b)}`);
const daysBetween = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const LABEL: Record<ExamType, string> = { mid: 'Mid-sem exams', end: 'End-sem exams', lab: 'Lab exams', other: 'Exam' };
const WEEKS: { value: RoughWeek; label: string }[] = [
  { value: 1, label: '1st week' },
  { value: 2, label: '2nd week' },
  { value: 3, label: '3rd week' },
  { value: 4, label: '4th week' },
  { value: 'last', label: 'Last week' },
];

export function examEntry(data: AppData, kind: Kind): StoredEntry | undefined {
  const sem = data.semester;
  // Mid/end only (lab and other exams never stand in), the latest-ending one of that kind.
  return data.entries
    .filter((e) => e.kind === 'exam-period' && (!e.examKind || e.examKind === 'mid' || e.examKind === 'end') && (sem ? examKindOf(e, sem.lastTeachingDay) : (e.examKind ?? 'end')) === kind)
    .sort((a, b) => b.to.localeCompare(a.to))[0];
}

/**
 * When exams end and the day to leave after them (ADR 0049). Your own exam dates win, even
 * rough ones; Bunty's guess from seniors' sheets fills in only when you haven't set any.
 */
export function afterExams(data: AppData, kind: Kind): { end: { from: IsoDate; to: IsoDate }; leaveOn: { from: IsoDate; to: IsoDate }; source: 'sheet' | 'yours' | 'rough' | 'guess' } | null {
  const e = examEntry(data, kind);
  if (e) {
    const day = addDays(e.to, 1);
    return { end: { from: e.to, to: e.to }, leaveOn: { from: day, to: day }, source: e.papers?.length ? 'sheet' : e.roughStart ? 'rough' : 'yours' };
  }
  const p = examPrediction(data, kind);
  return p ? { end: p.end, leaveOn: p.leaveOn, source: 'guess' } : null;
}

/** Bunty's guess from seniors' and past schedules only: what he'd say without your dates. */
export function buntyGuess(data: AppData, kind: Kind) {
  const sem = data.semester;
  if (!sem) return null;
  const clues = examSchedules({ ...data, entries: data.entries.filter((e) => e.kind !== 'exam-period') }).filter((s) => s.source !== 'official');
  const p = predictExams(clues, { start: sem.start, lastTeachingDay: sem.lastTeachingDay }, kind);
  return p ? { start: p.start, end: p.end, basis: p.basis } : null;
}

export function ExamsCard() {
  const data = useAppData();
  const [open, setOpen] = useState<{ kind: ExamType; entry?: StoredEntry } | null>(null);
  const [picking, setPicking] = useState(false);
  const list = examList(data);
  const today = localToday();
  return (
    <section id="exams" className="scroll-mt-24 space-y-2.5 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <div>
        <p className="text-base font-black uppercase [font-stretch:115%]">📝 Exam dates</p>
        <p className="text-xs text-mute">
          Mid-sems, end-sems, lab exams, anything. Not sure yet? Guess the month and week. Got the date sheet? Put in every paper. They show in{' '}
          <Link href="/attendance/setup/timetable#exams" className="font-bold text-indigo underline-offset-2 hover:underline">
            Timetable → Exams
          </Link>{' '}
          and count as days off in Holidays &amp; exams.
        </p>
      </div>
      {list.map((x) => {
        const tag = x.papers?.length ? 'date sheet' : x.roughStart ? 'rough' : 'confirmed';
        const past = x.to < today;
        return (
          <div key={x.id} className={`rounded-2xl bg-white/70 p-3 animate-rise ${past ? 'opacity-60' : ''}`}>
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink/5 text-lg">{EXAM_TYPE[x.kind].emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-black [overflow-wrap:anywhere]">{examLabel(x, list)}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase ${tag === 'rough' ? 'bg-call/25' : 'bg-skip/20'}`}>{tag}</span>
                </span>
                <span className="block text-xs text-mute">
                  {range(x.from, x.to)}
                  {x.papers?.length ? ` · ${x.papers.length} paper${x.papers.length === 1 ? '' : 's'}` : x.paperCount ? ` · ~${x.paperCount} paper${x.paperCount === 1 ? '' : 's'}` : ''}
                  {past ? ' · done' : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setOpen({ kind: x.kind, entry: x.entry })}
                className="shrink-0 rounded-full bg-ink/8 px-3 py-1.5 text-[11px] font-black tracking-wider uppercase transition-all duration-300 hover:-translate-y-0.5 hover:bg-ink hover:text-white"
              >
                Change
              </button>
            </div>
          </div>
        );
      })}
      {(['mid', 'end'] as const)
        .filter((k) => !list.some((x) => x.kind === k))
        .map((k) => {
          const g = buntyGuess(data, k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => setOpen({ kind: k })}
              className="group flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-ink/15 p-3 text-left transition-colors duration-300 hover:border-indigo"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo/10 text-lg transition-transform duration-500 group-hover:-rotate-6">{EXAM_TYPE[k].emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">{k === 'mid' ? 'Mid-sem exams' : 'End-sem exams'}: not set</span>
                <span className="block text-xs text-mute">{g ? `🐓 Bunty guesses ${range(g.start.from, g.end.to)}. Tap to set yours.` : 'Tap to guess roughly or set exact dates.'}</span>
              </span>
              <span className="shrink-0 rounded-full bg-indigo px-3 py-1.5 text-[11px] font-black tracking-wider text-white uppercase shadow-[0_8px_20px_rgb(91_61_245/0.3)]">Set</span>
            </button>
          );
        })}
      {picking ? (
        <div className="grid grid-cols-2 gap-2 animate-rise">
          {TYPES.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setPicking(false);
                setOpen({ kind: k });
              }}
              className="group flex flex-col gap-1 rounded-2xl bg-white/80 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgb(11_11_11/0.08)]"
            >
              <span className="text-xl transition-transform duration-500 group-hover:-rotate-6">{EXAM_TYPE[k].emoji}</span>
              <span className="text-sm font-black">{k === 'other' ? 'Other exam' : EXAM_TYPE[k].label}</span>
              <span className="text-[11px] leading-snug text-mute">{TYPE_HINT[k]}</span>
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="group flex w-full items-center gap-2 rounded-2xl p-2 text-sm font-bold text-mute transition-colors duration-300 hover:text-ink"
        >
          <span className="grid size-7 place-items-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:rotate-90">+</span>
          Add an exam: mid-sem 2, lab exams, anything
        </button>
      )}
      {open && <ExamSheet key={open.entry?.id ?? open.kind} kind={open.kind} existing={open.entry} onClose={() => setOpen(null)} />}
    </section>
  );
}

function ExamSheet({ kind, existing, onClose }: { kind: ExamType; existing?: StoredEntry; onClose: () => void }) {
  const data = useAppData();
  const sem = data.semester;
  const theory = kind === 'mid' || kind === 'end';
  // A second mid-sem gets no guess (Bunty's guess is for the first): only the first of a kind does.
  const firstOfKind = !data.entries.some((e) => e.kind === 'exam-period' && e.id !== existing?.id && e.examKind === kind);
  const guess = theory && firstOfKind ? buntyGuess(data, kind) : null;
  const today = localToday();
  const lastMid = examList(data).filter((x) => x.kind === 'mid' && x.id !== existing?.id).pop();
  const fallbackStart =
    guess?.start.from ??
    (kind === 'end'
      ? addDays(sem?.lastTeachingDay ?? today, 7)
      : kind === 'lab'
        ? addDays(sem?.lastTeachingDay ?? today, -6)
        : kind === 'mid'
          ? lastMid
            ? addDays(lastMid.to, 42)
            : addDays(sem?.start ?? today, 56)
          : addDays(today, 14));
  const [name, setName] = useState(existing?.name && !/^(mid|end)-sem exams?( \d)?$|^lab exams$/i.test(existing.name) ? existing.name : '');
  const fallbackEnd = guess?.end.to ?? addDays(fallbackStart, 10);

  const [mode, setMode] = useState<Mode>(existing?.papers?.length ? 'sheet' : existing?.roughStart ? 'rough' : existing ? 'range' : 'rough');
  const [rough, setRough] = useState<RoughDate>(existing?.roughStart ?? { month: fallbackStart.slice(0, 7), week: weekOf(fallbackStart) });
  const [weeks, setWeeks] = useState(() => Math.max(1, Math.min(4, Math.round((daysBetween(existing?.from ?? fallbackStart, existing?.to ?? fallbackEnd) + 1) / 7) || 1)));
  const [from, setFrom] = useState<IsoDate>(existing?.from ?? fallbackStart);
  const [to, setTo] = useState<IsoDate>(existing?.to ?? fallbackEnd);
  const [count, setCount] = useState(() => existing?.paperCount ?? existing?.papers?.length ?? Math.max(1, data.subjects.filter((s) => (kind === 'lab' ? s.type === 'lab' : s.type !== 'lab')).length || 5));
  const [papers, setPapers] = useState<{ subject: string; date: IsoDate | '' }[]>(() => {
    if (existing?.papers?.length) return existing.papers.map((p) => ({ subject: p.subject, date: p.date }));
    return data.subjects.filter((s) => (kind === 'lab' ? s.type === 'lab' : s.type !== 'lab')).map((s) => ({ subject: s.code || s.name, date: '' as const }));
  });

  // What this sheet would save, for the check and the save button.
  const roughR = roughWeekRange(rough);
  const span: { from: IsoDate; to: IsoDate } | null =
    mode === 'rough'
      ? { from: roughR.from, to: addDays(roughR.from, weeks * 7 - 1) }
      : mode === 'range'
        ? from && to && to >= from
          ? { from, to }
          : null
        : (() => {
            const ds = papers.map((p) => p.date).filter((x): x is IsoDate => !!x).sort();
            return ds.length ? { from: ds[0]!, to: ds[ds.length - 1]! } : null;
          })();

  const check = (() => {
    if (!guess || !span || mode === 'rough') return null;
    const off = (x: IsoDate, w: { from: IsoDate; to: IsoDate }) => (x < w.from ? daysBetween(x, w.from) : x > w.to ? daysBetween(w.to, x) : 0);
    const a = off(span.from, guess.start);
    const b = off(span.to, guess.end);
    if (a === 0 && b === 0) return { ok: true, text: '✓ Matches Bunty’s guess' };
    const late = span.to > guess.end.to;
    return { ok: false, text: `Bunty guessed the last paper ${range(guess.end.from, guess.end.to)}. Yours is ${Math.max(a, b)} day${Math.max(a, b) === 1 ? '' : 's'} ${late ? 'later' : 'earlier'}. Your dates win.` };
  })();

  const save = () => {
    if (!span) return;
    const id = existing?.id ?? newId('cal');
    const done = mode === 'sheet' ? papers.filter((p): p is { subject: string; date: IsoDate } => !!p.date).map((p): ExamPaper => ({ subject: p.subject.trim() || 'Paper', date: p.date })) : [];
    const entry: StoredEntry = {
      id,
      kind: 'exam-period',
      name: name.trim() || (kind === 'other' ? 'Exams' : LABEL[kind]),
      from: span.from,
      to: span.to,
      source: 'college',
      examKind: kind,
      ...(mode === 'rough' ? { roughStart: rough } : {}),
      ...(mode === 'sheet' ? { papers: done } : { paperCount: count }),
    };
    updateData((dd) => ({
      ...dd,
      entries: [...dd.entries.filter((e) => e.id !== id), entry],
      // A trip home after these exams moves with them: it still starts the day after the last paper.
      leaves: (dd.leaves ?? []).map((l) => {
        if (l.afterExam !== id) return l;
        const len = daysBetween(l.from, l.to);
        const start = addDays(span.to, 1);
        return { ...l, from: start, to: addDays(start, len) };
      }),
    }));
    onClose();
  };
  const remove = async () => {
    if (!existing || !(await askFirst(`Delete “${existing.name || LABEL[kind]}”? A trip home after them stays, unlinked.`))) return;
    updateData((dd) => ({
      ...dd,
      entries: dd.entries.filter((e) => e.id !== existing.id),
      leaves: (dd.leaves ?? []).map((l) => (l.afterExam === existing.id ? { id: l.id, name: l.name, from: l.from, to: l.to } : l)),
    }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${EXAM_TYPE[kind].emoji} ${existing ? (existing.name || LABEL[kind]) : kind === 'other' ? 'Another exam' : LABEL[kind]}`}
      footer={
        <>
          {existing && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!span} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Field label={kind === 'other' ? 'What exam is it?' : 'Name'} hint={kind === 'other' ? undefined : 'Optional, e.g. Mid-sem 2'}>
        {(id) => (
          <input
            id={id}
            className={inputClass}
            placeholder={kind === 'other' ? 'e.g. Class test week, Re-exam' : kind === 'lab' ? 'e.g. Lab exams, Vivas' : kind === 'mid' ? (firstOfKind ? 'e.g. Mid-sem 1' : 'e.g. Mid-sem 2') : 'e.g. End-sem exams'}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      {theory && firstOfKind && (
      <div className="rounded-2xl bg-indigo/10 px-3.5 py-2.5 text-xs leading-snug text-ink/80">
        🐓{' '}
        {guess ? (
          <>
            Bunty&apos;s guess: first paper {range(guess.start.from, guess.start.to)}, last paper {range(guess.end.from, guess.end.to)}
            {guess.basis ? ` (from ${guess.basis} past schedule${guess.basis === 1 ? '' : 's'})` : ''}.
          </>
        ) : (
          <>Bunty has no seniors&apos; or past schedules yet, so no guess.</>
        )}{' '}
        <Link href="/attendance/exams" className="font-bold text-indigo underline-offset-2 hover:underline">
          Add seniors&apos; date sheets →
        </Link>
      </div>
      )}
      <Segmented<Mode>
        label="How sure are you?"
        size="sm"
        value={mode}
        options={[
          { value: 'rough', label: 'Roughly' },
          { value: 'range', label: 'Start–end' },
          { value: 'sheet', label: 'Each paper' },
        ]}
        onChange={setMode}
      />

      {mode === 'rough' && (
        <div className="space-y-3 rounded-2xl bg-white/60 p-3.5">
          <Field label="Exams start around">
            {(id) => <input id={id} type="month" className={inputClass} value={rough.month} onChange={(e) => e.target.value && setRough({ ...rough, month: e.target.value })} />}
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {WEEKS.map((w) => (
              <button
                key={String(w.value)}
                type="button"
                aria-pressed={rough.week === w.value}
                onClick={() => setRough({ ...rough, week: w.value })}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${rough.week === w.value ? 'bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <Field label="Lasts about">
            {() => (
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4].map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={weeks === w}
                    onClick={() => setWeeks(w)}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${weeks === w ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
                  >
                    {w} week{w === 1 ? '' : 's'}
                  </button>
                ))}
              </div>
            )}
          </Field>
          <PaperCount value={count} onChange={setCount} />
          {span && <p className="text-xs text-mute">Bunty takes {range(span.from, span.to)}, {count} paper{count === 1 ? '' : 's'}. Switch to each paper&apos;s date when the date sheet is out.</p>}
        </div>
      )}

      {mode === 'range' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="First paper">
            {(id) => (
              <input
                id={id}
                type="date"
                className={inputClass}
                value={from}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setFrom(v);
                  if (v > to) setTo(v);
                }}
              />
            )}
          </Field>
          <Field label="Last paper">{(id) => <input id={id} type="date" className={inputClass} value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />}</Field>
          <div className="col-span-2">
            <PaperCount value={count} onChange={setCount} />
          </div>
        </div>
      )}

      {mode === 'sheet' && (
        <div className="space-y-2">
          <p className="text-xs text-mute">One row per paper. Leave a date empty if that subject has no paper.</p>
          {papers.map((p, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
              <input
                aria-label="Subject"
                className={inputClass}
                value={p.subject}
                onChange={(e) => setPapers(papers.map((x, j) => (j === i ? { ...x, subject: e.target.value } : x)))}
              />
              <input
                aria-label={`${p.subject} paper date`}
                type="date"
                className={inputClass}
                value={p.date}
                onChange={(e) => setPapers(papers.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))}
              />
              <button type="button" aria-label={`Remove ${p.subject}`} onClick={() => setPapers(papers.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-full text-mute hover:bg-must/10 hover:text-must">
                ✕
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setPapers([...papers, { subject: '', date: '' }])} className="rounded-full bg-ink/5 px-3 py-1.5 text-xs font-bold text-mute hover:text-ink">
            + Add a paper
          </button>
          {span && <p className="text-xs text-mute">First paper {d(span.from)}, last paper {d(span.to)}.</p>}
        </div>
      )}

      {check && <p className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${check.ok ? 'bg-skip/15 text-ink' : 'bg-call/20 text-ink'}`}>{check.text}</p>}
    </Sheet>
  );
}

/** How many papers: a guess is fine (ADR 0049). */
function PaperCount({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <Field label="How many papers">
      {() => (
        <div className="flex items-center gap-2">
          {[-1, 1].map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d < 0 ? 'One paper fewer' : 'One paper more'}
              onClick={() => onChange(Math.max(1, Math.min(15, value + d)))}
              className="grid size-9 place-items-center rounded-full bg-white/80 text-lg font-black transition-transform duration-200 hover:scale-110 active:scale-95"
              style={{ order: d < 0 ? 0 : 2 }}
            >
              {d < 0 ? '−' : '+'}
            </button>
          ))}
          <span className="order-1 w-14 text-center text-xl font-black tabular-nums">{value}</span>
        </div>
      )}
    </Field>
  );
}

function weekOf(date: IsoDate): RoughWeek {
  const day = Number(date.slice(8, 10));
  return day <= 7 ? 1 : day <= 14 ? 2 : day <= 21 ? 3 : day <= 28 ? 4 : 'last';
}
