'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  WEEKDAY_NAMES,
  isValidTime,
  nextPeriod,
  periodIssues,
  periodsCovered,
  slotClashes,
  slotsOn,
  sortPeriods,
  to12h,
  toMinutes,
  type Period,
  type Weekday,
} from '@kyakaru/core/calendar';
import { ExamTimetable } from '@/components/exam-timetable';
import { Button, Field, PageHeader, Segmented, Sheet, Stepper, Toggle, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { addDays } from '@kyakaru/core/calendar';
import { localToday } from '@/lib/model';
import { editSlot, isActiveSlot, newId, resumeSlot, retireSlots, updateData, useAppData, useHydrated, type AppData, type ClassSlot, type Subject } from '@/lib/store';

const DAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6];
const short = (d: Weekday) => WEEKDAY_NAMES[d].slice(0, 3);

function todayWeekday(): Weekday {
  const d = new Date().getDay() as Weekday;
  return d === 0 ? 1 : d;
}

export default function TimetablePage() {
  const all = useAppData();
  // Only classes still running: ones ended by a mid-semester change keep their records but leave the editor.
  const today = localToday();
  const data = useMemo<AppData>(() => ({ ...all, slots: all.slots.filter((s) => isActiveSlot(s, today)) }), [all, today]);
  const hydrated = useHydrated();
  const [tab, setTab] = useState<'subjects' | 'week' | 'periods' | 'exams'>(() => (typeof window !== 'undefined' && window.location.hash === '#exams' ? 'exams' : 'subjects'));
  const [day, setDay] = useState<Weekday>(todayWeekday);
  const [editing, setEditing] = useState<{ slot: ClassSlot | null; start: string; end: string; weekday: Weekday } | null>(null);
  const [copying, setCopying] = useState(false);

  if (!hydrated) return null;

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance/setup"
          eyebrow="Step 3 of 4"
          title="Timetable"
          action={
            <Link
              href="/attendance/setup/photo"
              aria-label="Fill from a photo or file"
              className="group inline-flex shrink-0 items-center gap-1.5 rounded-full bg-indigo px-3.5 py-2.5 text-xs font-black text-white uppercase shadow-[0_10px_24px_rgb(91_61_245/0.3)] transition-transform hover:-translate-y-0.5"
            >
              <span className="transition-transform group-hover:scale-125">📷</span>
              <span className="hidden 2xl:inline">Photo or file</span>
            </Link>
          }
        />
      </div>

      <div style={{ '--i': 1 } as React.CSSProperties}>
        <Segmented
          label="View"
          value={tab}
          options={[
            { value: 'subjects', label: '📚 By subject' },
            { value: 'week', label: '📅 By day' },
            { value: 'periods', label: '⏰ Periods' },
            { value: 'exams', label: '📝 Exams' },
          ]}
          onChange={setTab}
        />
      </div>

      {tab === 'exams' ? (
        <div style={{ '--i': 2 } as React.CSSProperties}>
          <ExamTimetable data={all} />
        </div>
      ) : data.subjects.length === 0 && tab !== 'periods' ? (
        <Link
          href="/attendance/setup/subjects"
          style={{ '--i': 2 } as React.CSSProperties}
          className="flex flex-col items-center gap-2 rounded-[24px] border-2 border-dashed border-ink/15 px-6 py-10 text-center transition-colors hover:border-indigo hover:bg-indigo/5"
        >
          <span className="text-4xl animate-bob">📚</span>
          <span className="font-bold">Add your subjects first</span>
          <span className="text-xs text-mute">Then put them into the week here.</span>
        </Link>
      ) : tab === 'subjects' ? (
        <div style={{ '--i': 2 } as React.CSSProperties}>
          <SubjectWeek data={data} onEdit={(slot) => setEditing({ slot, start: slot.start, end: slot.end, weekday: slot.weekday })} />
        </div>
      ) : tab === 'week' ? (
        <>
          <div style={{ '--i': 2 } as React.CSSProperties}>
            <WeekGlance data={data} day={day} onPick={setDay} />
          </div>
          <div style={{ '--i': 3 } as React.CSSProperties}>
            <DayEditor
              data={data}
              day={day}
              onAdd={(start, end) => setEditing({ slot: null, start, end, weekday: day })}
              onEdit={(slot) => setEditing({ slot, start: slot.start, end: slot.end, weekday: slot.weekday })}
              onCopy={() => setCopying(true)}
            />
          </div>
        </>
      ) : (
        <div style={{ '--i': 2 } as React.CSSProperties}>
          <PeriodsEditor periods={data.periods} />
        </div>
      )}

      {editing && <SlotSheet key={editing.slot?.id ?? 'new'} data={data} initial={editing} onClose={() => setEditing(null)} />}
      {copying && <CopyDaySheet data={data} from={day} onClose={() => setCopying(false)} />}
    </main>
  );
}

/* ------------------------------------------------------------------ by subject */

/** The first free period on a day, so a ticked day gets a sensible time to start from. */
function freeTime(data: AppData, day: Weekday): { start: string; end: string } {
  const taken = slotsOn(data.slots, day);
  const free = sortPeriods(data.periods).find(
    (p) => !p.isBreak && isValidTime(p.start) && isValidTime(p.end) && !taken.some((s) => toMinutes(s.start) < toMinutes(p.end) && toMinutes(p.start) < toMinutes(s.end)),
  );
  if (free) return { start: free.start, end: free.end };
  const last = taken.at(-1)?.end ?? '09:00';
  return { start: last, end: `${String(Math.min(23, Number(last.slice(0, 2)) + 1)).padStart(2, '0')}${last.slice(2)}` };
}

/**
 * Subjects are already there from step 2: tick the days each one runs and set its time
 * (DBMS: Mon, Wed, Fri at 9:00). Ticking a day drops it into the first free period;
 * tap the time to change it.
 */
function SubjectWeek({ data, onEdit }: { data: AppData; onEdit: (slot: ClassSlot) => void }) {
  const toggle = (subjectId: string, day: Weekday, on: boolean) => {
    if (on) {
      const time = freeTime(data, day);
      updateData((d) => ({ ...d, slots: resumeSlot(d, { id: newId('slot'), subjectId, weekday: day, ...time }, localToday()) }));
    } else {
      const ids = new Set(data.slots.filter((s) => s.subjectId === subjectId && s.weekday === day).map((s) => s.id));
      // Past marks stay: the class just stops from today (same as deleting it by day).
      updateData((d) => ({ ...d, slots: retireSlots(d, ids, addDays(localToday(), -1)) }));
    }
  };
  return (
    <div className="space-y-3">
      <p className="px-1 text-sm text-mute">Tick the days each subject runs, then tap a time to set it. A day can have the same subject twice: add it from “By day”.</p>
      <ul className="space-y-3">
        {data.subjects.map((s, i) => {
          const mine = data.slots.filter((x) => x.subjectId === s.id).sort((a, b) => a.weekday - b.weekday || toMinutes(a.start) - toMinutes(b.start));
          return (
            <li key={s.id} style={{ animationDelay: `${i * 50}ms` }} className="relative overflow-hidden rounded-[22px] bg-bone-2 p-4 pl-5 shadow-[0_1px_0_var(--color-line)] animate-rise">
              <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: s.color }} />
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 leading-tight font-bold">
                  {s.name}
                  {s.teacher && <span className="ml-1.5 text-xs font-semibold text-mute">· {s.teacher}</span>}
                </p>
                <span className="shrink-0 text-[11px] font-bold tracking-wider text-mute uppercase">{mine.length}×/week</span>
              </div>
              <div className="mt-3 grid grid-cols-6 gap-1.5" role="group" aria-label={`Days for ${s.name}`}>
                {DAYS.map((d) => {
                  const on = mine.some((x) => x.weekday === d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(s.id, d, !on)}
                      className={`h-10 rounded-xl text-xs font-black uppercase transition-all duration-300 active:scale-95 ${on ? 'text-white shadow-sm' : 'bg-white/70 text-mute hover:text-ink'}`}
                      style={on ? { background: s.color } : undefined}
                    >
                      {short(d)}
                    </button>
                  );
                })}
              </div>
              {mine.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {mine.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => onEdit(x)}
                      className="group inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold shadow-[0_1px_0_var(--color-line)] transition-transform hover:-translate-y-0.5"
                    >
                      <span className="text-mute">{short(x.weekday)}</span>
                      {to12h(x.start)}–{to12h(x.end)}
                      <span className="text-mute transition-transform group-hover:rotate-12">✎</span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ week at a glance */

function WeekGlance({ data, day, onPick }: { data: AppData; day: Weekday; onPick: (d: Weekday) => void }) {
  const periods = sortPeriods(data.periods).filter((p) => !p.isBreak);
  const colorOf = (id: string) => data.subjects.find((s) => s.id === id)?.color ?? '#999';
  return (
    <div className="rounded-[24px] bg-ink p-3 text-white">
      <div className="grid grid-cols-6 gap-1.5">
        {DAYS.map((d) => {
          const on = d === day;
          const slots = slotsOn(data.slots, d);
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              aria-pressed={on}
              aria-label={`${WEEKDAY_NAMES[d]}: ${slots.length} classes`}
              className={`group rounded-2xl p-1.5 transition-all duration-300 ${on ? 'bg-white/15 ring-1 ring-white/40' : 'hover:bg-white/5'}`}
            >
              <span className={`block text-center text-[10px] font-black tracking-[.15em] uppercase ${on ? 'text-white' : 'text-white/50'}`}>{short(d)}</span>
              <span className="mt-1.5 flex flex-col gap-[3px]">
                {periods.map((p) => {
                  const slot = slots.find((s) => toMinutes(s.start) < toMinutes(p.end) && toMinutes(p.start) < toMinutes(s.end));
                  return (
                    <span
                      key={p.id}
                      className="block h-2 rounded-[3px] transition-transform duration-300 group-hover:scale-x-105"
                      style={{ background: slot ? colorOf(slot.subjectId) : 'rgb(255 255 255 / 0.08)' }}
                    />
                  );
                })}
              </span>
              <span className={`mt-1.5 block text-center text-[10px] font-bold tabular-nums ${on ? 'text-[#a99bff]' : 'text-white/40'}`}>{slots.length}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ one day */

type Row =
  | { kind: 'class'; slot: ClassSlot; key: string; start: number }
  | { kind: 'free'; period: Period; key: string; start: number }
  | { kind: 'break'; period: Period; key: string; start: number };

function dayRows(data: AppData, day: Weekday): Row[] {
  const slots = slotsOn(data.slots, day);
  const rows: Row[] = slots.map((slot) => ({ kind: 'class', slot, key: slot.id, start: toMinutes(slot.start) }));
  for (const p of sortPeriods(data.periods)) {
    if (!isValidTime(p.start) || !isValidTime(p.end)) continue;
    const taken = slots.some((s) => toMinutes(s.start) < toMinutes(p.end) && toMinutes(p.start) < toMinutes(s.end));
    if (taken) continue;
    rows.push({ kind: p.isBreak ? 'break' : 'free', period: p, key: p.id, start: toMinutes(p.start) });
  }
  return rows.sort((a, b) => a.start - b.start);
}

function DayEditor({
  data,
  day,
  onAdd,
  onEdit,
  onCopy,
}: {
  data: AppData;
  day: Weekday;
  onAdd: (start: string, end: string) => void;
  onEdit: (slot: ClassSlot) => void;
  onCopy: () => void;
}) {
  const rows = dayRows(data, day);
  const clashIds = new Set(slotClashes(data.slots.filter((s) => s.weekday === day)).flatMap(([a, b]) => [a.id, b.id]));
  const subject = (id: string) => data.subjects.find((s) => s.id === id);
  const count = data.slots.filter((s) => s.weekday === day).length;

  return (
    <section key={day} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-xl font-black uppercase [font-stretch:115%] animate-rise">{WEEKDAY_NAMES[day]}</h2>
        <div className="flex shrink-0 gap-1.5">
          {count > 0 && (
            <button onClick={onCopy} className="whitespace-nowrap rounded-full bg-white/60 px-3 py-2 text-[11px] font-bold tracking-wider uppercase transition-colors hover:bg-white">
              ⧉ Copy day
            </button>
          )}
          <button
            onClick={() => {
              const last = slotsOn(data.slots, day).at(-1);
              const start = last ? last.end : '09:00';
              const end = `${String(Math.min(23, Number(start.slice(0, 2)) + 1)).padStart(2, '0')}${start.slice(2)}`;
              onAdd(start, end);
            }}
            className="whitespace-nowrap rounded-full bg-indigo px-3 py-2 text-[11px] font-bold tracking-wider text-white uppercase transition-transform hover:scale-105 active:scale-95"
          >
            + Class
          </button>
        </div>
      </div>

      <ol className="space-y-2">
        {rows.map((row, i) => {
          if (row.kind === 'break') {
            return (
              <li key={row.key} className="flex items-center gap-3 px-2 py-0.5 text-[10px] font-bold tracking-[.25em] text-mute uppercase">
                <span className="h-px flex-1 bg-line" />
                {row.period.label ?? 'Break'} · {to12h(row.period.start)}
                <span className="h-px flex-1 bg-line" />
              </li>
            );
          }
          if (row.kind === 'free') {
            return (
              <li key={row.key} style={{ animationDelay: `${i * 40}ms` }} className="animate-rise">
                <button
                  onClick={() => onAdd(row.period.start, row.period.end)}
                  className="group flex w-full items-center gap-3 rounded-[20px] border border-dashed border-ink/15 px-4 py-3 text-left transition-all duration-300 hover:border-indigo hover:bg-indigo/5"
                >
                  <TimeCol start={row.period.start} end={row.period.end} />
                  <span className="flex-1 text-sm text-mute">
                    <span className="font-bold text-ink/40">{row.period.label}</span> · free
                  </span>
                  <span className="grid size-8 place-items-center rounded-full bg-ink/5 text-lg text-mute transition-all group-hover:rotate-90 group-hover:bg-indigo group-hover:text-white">+</span>
                </button>
              </li>
            );
          }
          const s = subject(row.slot.subjectId);
          const covered = periodsCovered(data.periods, row.slot.start, row.slot.end);
          const clash = clashIds.has(row.slot.id);
          return (
            <li key={row.key} style={{ animationDelay: `${i * 40}ms` }} className="animate-rise">
              <button
                onClick={() => onEdit(row.slot)}
                className="group relative flex w-full items-center gap-3 overflow-hidden rounded-[20px] bg-bone-2 px-4 py-3 text-left shadow-[0_1px_0_var(--color-line)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.08)]"
                style={{ minHeight: `${Math.max(1, covered.length) * 56}px` }}
              >
                <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: s?.color }} />
                <TimeCol start={row.slot.start} end={row.slot.end} />
                <span className="min-w-0 flex-1">
                  <span className="block leading-tight font-bold">{s?.name ?? 'Deleted subject'}</span>
                  <span className="block text-xs text-mute">
                    {[covered.length > 1 ? covered.map((p) => p.label).join('–') : covered[0]?.label, row.slot.room, (row.slot.weight ?? 1) > 1 ? `counts ×${row.slot.weight}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {clash && <span className="mt-1 inline-block rounded-full bg-must/10 px-2 py-0.5 text-[10px] font-bold text-must">Overlaps another class</span>}
                </span>
                <span className="text-mute opacity-0 transition-opacity group-hover:opacity-100">✎</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TimeCol({ start, end }: { start: string; end: string }) {
  return (
    <span className="w-[62px] shrink-0 text-[11px] leading-tight font-bold text-mute tabular-nums">
      {to12h(start)}
      <span className="block text-ink/30">{to12h(end)}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ add / edit a class */

function SlotSheet({
  data,
  initial,
  onClose,
}: {
  data: AppData;
  initial: { slot: ClassSlot | null; start: string; end: string; weekday: Weekday };
  onClose: () => void;
}) {
  const editing = initial.slot;
  const [subjectId, setSubjectId] = useState(editing?.subjectId ?? data.subjects[0]?.id ?? '');
  const [weekday, setWeekday] = useState<Weekday>(initial.weekday);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [room, setRoom] = useState(editing?.room ?? '');
  const subject: Subject | undefined = data.subjects.find((s) => s.id === subjectId);
  const timesOk = isValidTime(start) && isValidTime(end) && toMinutes(end) > toMinutes(start);
  const covered = timesOk ? periodsCovered(data.periods, start, end).length : 0;
  // Most colleges count a lab once, however long it runs (ADR 0026).
  const suggestedWeight = 1;
  const [weight, setWeight] = useState<number | null>(editing?.weight ?? null);
  const effectiveWeight = weight ?? suggestedWeight;

  const draft: ClassSlot = {
    id: editing?.id ?? newId('slot'),
    subjectId,
    weekday,
    start,
    end,
    ...(effectiveWeight !== 1 ? { weight: effectiveWeight } : {}),
    ...(room.trim() ? { room: room.trim() } : {}),
    // Keep a mid-semester start date, or the class would reach back into old weeks.
    ...(editing?.validFrom ? { validFrom: editing.validFrom } : {}),
  };
  const clash = timesOk
    ? slotClashes([...data.slots.filter((s) => s.id !== draft.id), draft]).find(([a, b]) => a.id === draft.id || b.id === draft.id)
    : undefined;
  const clashWith = clash ? (clash[0].id === draft.id ? clash[1] : clash[0]) : undefined;

  const periodChips = sortPeriods(data.periods).filter((p) => !p.isBreak && isValidTime(p.start) && isValidTime(p.end));

  const save = () => {
    updateData((d) => ({ ...d, slots: editing ? editSlot(d, editing.id, draft, localToday()) : [...d.slots, draft] }));
    onClose();
  };
  const remove = async () => {
    if (!editing || !(await askFirst(`Remove ${subject?.name ?? 'this class'} on ${WEEKDAY_NAMES[editing.weekday]} at ${to12h(editing.start)}?`, 'Yes, remove'))) return;
    updateData((d) => ({ ...d, slots: retireSlots(d, new Set([editing.id]), addDays(localToday(), -1)) }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={editing ? 'Edit class' : 'Add class'}
      footer={
        <>
          {editing && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!subjectId || !timesOk} onClick={save}>
            {editing ? 'Save' : 'Add to timetable'}
          </Button>
        </>
      }
    >
      <Field label="Subject">
        {() => (
          <div className="flex flex-wrap gap-2">
            {data.subjects.map((s) => {
              const on = s.id === subjectId;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSubjectId(s.id)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-bold transition-all duration-300 ${
                    on ? 'scale-105 border-transparent text-white shadow-[0_8px_20px_rgb(11_11_11/0.15)]' : 'border-line bg-white/60 hover:bg-white'
                  }`}
                  style={on ? { background: s.color } : undefined}
                >
                  {!on && <span className="size-2.5 rounded-full" style={{ background: s.color }} />}
                  {s.code || s.name}
                </button>
              );
            })}
            <Link href="/attendance/setup/subjects" className="rounded-full border border-dashed border-ink/20 px-3 py-2 text-sm font-bold text-mute hover:text-ink">
              + New
            </Link>
          </div>
        )}
      </Field>

      <Field label="Day">
        {() => <Segmented label="Day" size="sm" value={weekday} options={DAYS.map((d) => ({ value: d, label: short(d) }))} onChange={setWeekday} />}
      </Field>

      <Field label="Quick pick a period" hint="Tap one, or tap two to cover several (labs).">
        {() => (
          <div className="flex flex-wrap gap-1.5">
            {periodChips.map((p) => {
              const inside = timesOk && toMinutes(p.start) >= toMinutes(start) && toMinutes(p.end) <= toMinutes(end);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (timesOk && toMinutes(p.start) === toMinutes(end)) setEnd(p.end);
                    else if (timesOk && toMinutes(p.end) === toMinutes(start)) setStart(p.start);
                    else {
                      setStart(p.start);
                      setEnd(p.end);
                    }
                  }}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all ${inside ? 'bg-ink text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
                >
                  {p.label}
                  <span className="ml-1 font-semibold opacity-60">{to12h(p.start).replace(' AM', '').replace(' PM', '')}</span>
                </button>
              );
            })}
          </div>
        )}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts">{(id) => <input id={id} type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
        <Field label="Ends" error={isValidTime(start) && isValidTime(end) && !timesOk ? 'Must end after it starts' : null}>
          {(id) => <input id={id} type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Room (optional)">{(id) => <input id={id} className={inputClass} placeholder="LT-2" value={room} onChange={(e) => setRoom(e.target.value)} />}</Field>
        <Field label="Counts as" hint={subject?.type === 'lab' && covered > 1 ? 'A lab usually counts once. Raise it if your college counts every hour.' : 'classes in attendance'}>
          {() => <Stepper label="Counts as" value={effectiveWeight} min={1} max={6} onChange={setWeight} />}
        </Field>
      </div>

      {editing && Object.keys(data.marks).some((k) => k.endsWith(`|${editing.id}`)) && (editing.weekday !== weekday || editing.subjectId !== subjectId) && (
        <p className="rounded-2xl bg-indigo/10 px-4 py-3 text-sm font-semibold">Counts from now on. Past weeks stay the way you marked them.</p>
      )}
      {clashWith && (
        <p className="rounded-2xl bg-must/10 px-4 py-3 text-sm font-semibold text-must">
          Overlaps {data.subjects.find((s) => s.id === clashWith.subjectId)?.name ?? 'another class'} ({to12h(clashWith.start)}–{to12h(clashWith.end)}). You can still save it.
        </p>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ copy a day */

function CopyDaySheet({ data, from, onClose }: { data: AppData; from: Weekday; onClose: () => void }) {
  const [targets, setTargets] = useState<Weekday[]>([]);
  const [replace, setReplace] = useState(true);
  const source = data.slots.filter((s) => s.weekday === from && isActiveSlot(s, localToday()));
  const copy = () => {
    updateData((d) => {
      const today = localToday();
      const replaced = new Set(d.slots.filter((s) => targets.includes(s.weekday) && isActiveSlot(s, today)).map((s) => s.id));
      const kept = replace ? retireSlots(d, replaced, addDays(today, -1)) : d.slots;
      // Days that already have attendance keep their past weeks; the copies start after them.
      const copies = targets.flatMap((t) => {
        const last = kept.filter((s) => replace && s.weekday === t && s.validTo).map((s) => s.validTo!).sort().at(-1);
        return source.map((s) => ({ ...s, id: newId('slot'), weekday: t, ...(last ? { validFrom: addDays(last, 1) } : {}) }));
      });
      return { ...d, slots: [...kept, ...copies] };
    });
    onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Copy ${short(from)}`}
      footer={
        <Button variant="accent" className="flex-1" disabled={targets.length === 0} onClick={copy}>
          Copy {source.length} class{source.length === 1 ? '' : 'es'}
        </Button>
      }
    >
      <p className="text-sm text-mute">Same classes on other days? Pick them.</p>
      <div className="grid grid-cols-5 gap-2">
        {DAYS.filter((d) => d !== from).map((d) => {
          const on = targets.includes(d);
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              onClick={() => setTargets((t) => (on ? t.filter((x) => x !== d) : [...t, d]))}
              className={`h-12 rounded-2xl text-xs font-black uppercase transition-all ${on ? 'scale-105 bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
            >
              {short(d)}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 p-4">
        <div>
          <p className="font-bold">Replace what&apos;s there</p>
          <p className="text-xs text-mute">Off = add on top of their current classes.</p>
        </div>
        <Toggle label="Replace" checked={replace} onChange={setReplace} />
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ period timings */

function PeriodsEditor({ periods }: { periods: readonly Period[] }) {
  const sorted = useMemo(() => sortPeriods(periods.filter((p) => isValidTime(p.start))).concat(periods.filter((p) => !isValidTime(p.start))), [periods]);
  const issues = periodIssues(periods);
  const problem = (id: string) =>
    issues.find((i) => ('periodId' in i ? i.periodId === id : i.periodIds.includes(id)));
  const setPeriod = (id: string, change: Partial<Period>) =>
    updateData((d) => ({ ...d, periods: d.periods.map((p) => (p.id === id ? { ...p, ...change } : p)) }));

  return (
    <section className="space-y-3">
      <p className="text-sm text-mute">Your college&apos;s bell timings. Classes snap to these, and breaks show in the day view.</p>
      <ol className="space-y-2">
        {sorted.map((p, i) => {
          const issue = problem(p.id);
          return (
            <li
              key={p.id}
              style={{ animationDelay: `${i * 35}ms` }}
              className={`rounded-[20px] p-3 animate-rise ${p.isBreak ? 'bg-ink/5' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)]'}`}
            >
              <div className="flex items-center gap-2">
                <input
                  aria-label="Label"
                  className="h-10 w-[88px] shrink-0 rounded-xl bg-white/70 px-2 text-center text-sm font-black uppercase outline-none focus:ring-2 focus:ring-indigo"
                  value={p.label ?? ''}
                  onChange={(e) => setPeriod(p.id, { label: e.target.value })}
                />
                <label className="flex flex-1 items-center gap-2 text-xs font-semibold text-mute">
                  <Toggle label="Break" checked={!!p.isBreak} onChange={(v) => setPeriod(p.id, { isBreak: v })} />
                  Break
                </label>
                <button
                  aria-label={`Delete ${p.label}`}
                  onClick={() => updateData((d) => ({ ...d, periods: d.periods.filter((x) => x.id !== p.id) }))}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-mute transition-colors hover:bg-must/10 hover:text-must"
                >
                  🗑
                </button>
              </div>
              <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  aria-label={`${p.label} starts`}
                  type="time"
                  className="h-11 w-full rounded-xl bg-white/70 px-3 text-[15px] font-bold outline-none focus:ring-2 focus:ring-indigo"
                  value={p.start}
                  onChange={(e) => setPeriod(p.id, { start: e.target.value })}
                />
                <span className="text-mute">→</span>
                <input
                  aria-label={`${p.label} ends`}
                  type="time"
                  className="h-11 w-full rounded-xl bg-white/70 px-3 text-[15px] font-bold outline-none focus:ring-2 focus:ring-indigo"
                  value={p.end}
                  onChange={(e) => setPeriod(p.id, { end: e.target.value })}
                />
              </div>
              {issue && (
                <p className="mt-2 pl-1 text-xs font-bold text-must">
                  {issue.kind === 'bad-time' ? 'Check the time' : issue.kind === 'ends-before-start' ? 'Ends before it starts' : 'Overlaps another period'}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex gap-2">
        <Button variant="ink" className="flex-1" onClick={() => updateData((d) => ({ ...d, periods: [...d.periods, nextPeriod(d.periods, newId('p'))] }))}>
          + Period
        </Button>
        <Button
          variant="soft"
          onClick={() =>
            updateData((d) => {
              const last = sortPeriods(d.periods).at(-1);
              const start = last?.end ?? '12:30';
              const end = isValidTime(start) ? `${String(Math.min(23, Number(start.slice(0, 2)) + 1)).padStart(2, '0')}${start.slice(2)}` : '13:30';
              return { ...d, periods: [...d.periods, { id: newId('b'), label: 'Lunch', start, end, isBreak: true }] };
            })
          }
        >
          + Break
        </Button>
      </div>
    </section>
  );
}
