'use client';

/**
 * Teacher on leave (ADR 0057): a teacher is away for some days, so their subjects' classes
 * don't happen and don't count, like a holiday for just those subjects. Picked by teacher
 * (every subject they teach) or by subject.
 */
import { useMemo, useState } from 'react';
import { addDays, type IsoDate } from '@kyakaru/core/calendar';
import { Button, Field, Sheet, inputClass } from '@/components/ui';
import { buildModel, localToday } from '@/lib/model';
import { newId, updateData, useAppData, type TeacherLeave } from '@/lib/store';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export interface TeacherLeaveDraft {
  readonly id?: string;
  readonly subjectIds?: readonly string[];
  readonly from?: IsoDate;
  readonly to?: IsoDate;
}

export function TeacherLeaveSheet({ initial, onClose }: { initial: TeacherLeaveDraft; onClose: () => void }) {
  const data = useAppData();
  const today = localToday();
  const saved = initial.id ? (data.teacherLeaves ?? []).find((l) => l.id === initial.id) : undefined;
  const [ids, setIds] = useState<string[]>([...(saved?.subjectIds ?? initial.subjectIds ?? [])]);
  const [from, setFrom] = useState<string>(saved?.from ?? initial.from ?? today);
  const [to, setTo] = useState<string>(saved?.to ?? initial.to ?? addDays(initial.from ?? today, 13));

  // Teachers by name, each with every subject they teach.
  const teachers = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of data.subjects) if (s.teacher?.trim()) m.set(s.teacher.trim(), [...(m.get(s.teacher.trim()) ?? []), s.id]);
    return [...m.entries()].map(([name, subjectIds]) => ({ name, subjectIds }));
  }, [data.subjects]);
  const teacherOf = (list: readonly string[]) => teachers.find((t) => t.subjectIds.length === list.length && t.subjectIds.every((id) => list.includes(id)))?.name;
  const toggle = (id: string) => setIds((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));

  const datesOk = ISO.test(from) && ISO.test(to) && to >= from;
  const ok = ids.length > 0 && datesOk;

  // How many classes this takes away: counted without this leave, inside its dates.
  const lost = useMemo(() => {
    if (!ok) return [];
    const without = { ...data, teacherLeaves: (data.teacherLeaves ?? []).filter((l) => l.id !== saved?.id) };
    const sessions = buildModel(without, today).sessions.filter((s) => s.date >= from && s.date <= to && ids.includes(s.subjectId));
    const by = new Map<string, number>();
    for (const s of sessions) by.set(s.subjectId, (by.get(s.subjectId) ?? 0) + 1);
    return [...by.entries()].map(([id, n]) => ({ name: data.subjects.find((x) => x.id === id)?.code || data.subjects.find((x) => x.id === id)?.name || '?', n }));
  }, [ok, data, saved?.id, today, from, to, ids]);

  const save = () => {
    const teacher = teacherOf(ids);
    const leave: TeacherLeave = { id: saved?.id ?? newId('tleave'), subjectIds: ids, from, to, ...(teacher ? { teacher } : {}) };
    updateData((d) => ({ ...d, teacherLeaves: [...(d.teacherLeaves ?? []).filter((l) => l.id !== leave.id), leave] }));
    onClose();
  };
  const remove = () => {
    if (!saved) return;
    updateData((d) => ({ ...d, teacherLeaves: (d.teacherLeaves ?? []).filter((l) => l.id !== saved.id) }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={saved ? 'Teacher on leave' : 'Teacher on leave 👨‍🏫'}
      footer={
        <>
          {saved && (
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
      <p className="text-sm text-mute">Their classes won&apos;t happen in these days, so they don&apos;t count. Like a holiday, but only for their subjects.</p>

      {teachers.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold tracking-[.25em] text-mute uppercase">Who&apos;s away</p>
          <div className="flex flex-wrap gap-1.5">
            {teachers.map((t) => {
              const on = teacherOf(ids) === t.name;
              return (
                <button
                  key={t.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setIds(on ? [] : [...t.subjectIds])}
                  className={`rounded-full px-3 py-2 text-xs font-black transition-all duration-300 active:scale-95 ${on ? 'bg-ink text-white shadow-[0_8px_18px_rgb(11_11_11/0.2)]' : 'bg-white text-ink/70 hover:text-ink'}`}
                >
                  👨‍🏫 {t.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-[10px] font-bold tracking-[.25em] text-mute uppercase">{teachers.length ? 'Or pick the subjects' : 'Which subjects'}</p>
        <div className="flex flex-wrap gap-1.5">
          {data.subjects.map((s) => {
            const on = ids.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all duration-300 active:scale-95 ${on ? 'bg-indigo text-white' : 'bg-white text-mute hover:text-ink'}`}
              >
                <span className="size-2 rounded-full" style={{ background: s.color }} />
                {s.code || s.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="From">{(id) => <input id={id} type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="To" error={ISO.test(from) && ISO.test(to) && to < from ? 'After the start' : null}>
          {(id) => <input id={id} type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[
          { l: '1 week', d: 6 },
          { l: '2 weeks', d: 13 },
          { l: '1 month', d: 29 },
        ].map((o) => (
          <button key={o.l} type="button" onClick={() => ISO.test(from) && setTo(addDays(from, o.d))} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-mute transition-colors hover:text-ink">
            {o.l}
          </button>
        ))}
      </div>

      {ok && (
        <p key={lost.map((x) => x.n).join()} className="rounded-2xl bg-white px-4 py-3 text-sm animate-rise">
          {lost.length === 0 ? (
            'No classes of theirs fall in these days.'
          ) : (
            <>
              <b>{lost.reduce((a, x) => a + x.n, 0)} classes</b> won&apos;t count: {lost.map((x) => `${x.name} ×${x.n}`).join(', ')}. Bunty re-plans the rest.
            </>
          )}
        </p>
      )}
    </Sheet>
  );
}
