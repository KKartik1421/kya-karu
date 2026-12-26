'use client';

/**
 * Semester breaks, set in Dates & target → Dates (ADR 0050). Up to two (the break before and
 * after the semester, or winter and summer). Holidays & exams shows them, read-only.
 */
import { useState } from 'react';
import { addDays, roughWeekRange, type IsoDate, type RoughDate, type RoughWeek } from '@kyakaru/core/calendar';
import { Button, Field, Segmented, Sheet, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { localToday } from '@/lib/model';
import { newId, updateData, useAppData, type StoredEntry } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const range = (a: IsoDate, b: IsoDate) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);
const LENGTHS = [1, 2, 3, 4, 6, 8];
const WEEKS: { value: RoughWeek; label: string }[] = [
  { value: 1, label: '1st week' },
  { value: 2, label: '2nd week' },
  { value: 3, label: '3rd week' },
  { value: 4, label: '4th week' },
  { value: 'last', label: 'Last week' },
];
export const MAX_BREAKS = 2;

export function BreaksCard() {
  const data = useAppData();
  const [open, setOpen] = useState<StoredEntry | 'new' | null>(null);
  const breaks = data.entries.filter((e) => e.kind === 'vacation').sort((a, b) => a.from.localeCompare(b.from));
  return (
    <section id="breaks" className="scroll-mt-24 space-y-2.5 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <div>
        <p className="text-base font-black uppercase [font-stretch:115%]">🏖️ Semester breaks</p>
        <p className="text-xs text-mute">Up to {MAX_BREAKS}: the break before and after this semester. No classes, nothing counts. Roughly is fine.</p>
      </div>
      {breaks.map((b) => (
        <div key={b.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 p-3 animate-rise">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 text-sm font-black">
              {b.name || 'Semester break'}
              {b.roughStart && <span className="rounded-full bg-call/25 px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase">rough</span>}
            </p>
            <p className="text-xs text-mute">{range(b.from, b.to)}</p>
          </div>
          <button type="button" onClick={() => setOpen(b)} className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-300 hover:-translate-y-0.5">
            Change
          </button>
        </div>
      ))}
      {breaks.length < MAX_BREAKS && (
        <button
          type="button"
          onClick={() => setOpen('new')}
          className="group flex w-full items-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 p-3 text-sm font-bold text-mute transition-colors duration-300 hover:border-indigo hover:text-ink"
        >
          <span className="grid size-7 place-items-center rounded-full bg-indigo text-white transition-transform duration-300 group-hover:rotate-90">+</span>
          Add a semester break
        </button>
      )}
      {open && <BreakSheet key={open === 'new' ? 'new' : open.id} existing={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function BreakSheet({ existing, onClose }: { existing: StoredEntry | null; onClose: () => void }) {
  const data = useAppData();
  const sem = data.semester;
  const today = localToday();
  const start0 = existing?.from ?? (sem ? addDays(sem.lastTeachingDay, 21) : today);
  const [name, setName] = useState(existing?.name ?? '');
  const [rough, setRough] = useState<RoughDate | null>(existing?.roughStart ?? null);
  const [from, setFrom] = useState<IsoDate>(start0);
  const [to, setTo] = useState<IsoDate>(existing?.to ?? addDays(start0, 13));
  const [weeks, setWeeks] = useState(() => Math.max(1, Math.round((Date.parse(existing?.to ?? addDays(start0, 13)) - Date.parse(start0)) / 604800000 + 1 / 7)));
  const span = rough ? { from: roughWeekRange(rough).from, to: addDays(roughWeekRange(rough).from, weeks * 7 - 1) } : { from, to };
  const ok = span.to >= span.from;

  const save = () => {
    const entry: StoredEntry = {
      id: existing?.id ?? newId('cal'),
      kind: 'vacation',
      name: name.trim() || 'Semester break',
      from: span.from,
      to: span.to,
      source: 'manual',
      ...(rough ? { roughStart: rough } : {}),
    };
    updateData((d) => ({ ...d, entries: [...d.entries.filter((e) => e.id !== entry.id), entry] }));
    onClose();
  };
  const remove = async () => {
    if (!existing || !(await askFirst(`Delete “${existing.name || 'Semester break'}”?`))) return;
    updateData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== existing.id) }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={existing ? 'Semester break' : 'Add a semester break'}
      footer={
        <>
          {existing && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" hint="Optional">
          {(id) => <input id={id} className={inputClass} placeholder="e.g. Winter break, Summer break" value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Segmented<'exact' | 'rough'>
          label="How sure are you?"
          size="sm"
          value={rough ? 'rough' : 'exact'}
          options={[
            { value: 'exact', label: 'I know the dates' },
            { value: 'rough', label: 'Roughly' },
          ]}
          onChange={(v) => setRough(v === 'rough' ? { month: from.slice(0, 7), week: 1 } : null)}
        />
        {rough ? (
          <div className="space-y-3 rounded-2xl bg-white/60 p-3.5">
            <Field label="Starts around">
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
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Break starts">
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
                    setTo(addDays(v, weeks * 7 - 1));
                  }}
                />
              )}
            </Field>
            <Field label="Break ends" error={ok ? null : 'Must be after the start'}>
              {(id) => <input id={id} type="date" className={inputClass} value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />}
            </Field>
          </div>
        )}
        <Field label="About how long">
          {() => (
            <div className="flex flex-wrap gap-1.5">
              {LENGTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={weeks === w}
                  onClick={() => {
                    setWeeks(w);
                    if (!rough) setTo(addDays(from, w * 7 - 1));
                  }}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${weeks === w ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
                >
                  {w} week{w === 1 ? '' : 's'}
                </button>
              ))}
            </div>
          )}
        </Field>
        <p className="text-xs text-mute">That&apos;s {range(span.from, span.to)}. It shows in Holidays &amp; exams; change it only here.</p>
      </div>
    </Sheet>
  );
}
