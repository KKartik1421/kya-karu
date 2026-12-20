'use client';

import { useState } from 'react';
import { localToday, overallTarget, subjectMin, subjectTarget } from '@/lib/model';
import { Button, Card, Eyebrow, Field, PageHeader, Segmented, Sheet, Toggle, inputClass } from '@/components/ui';
import { SUBJECT_COLORS, isActiveSlot, newId, updateData, useAppData, useHydrated, type Subject, type SubjectType } from '@/lib/store';

const TYPE_LABEL: Record<SubjectType, string> = { theory: 'Theory', lab: 'Lab', tutorial: 'Tutorial' };

export default function SubjectsPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const [editing, setEditing] = useState<Subject | 'new' | null>(null);

  const classCount = (id: string) => data.slots.filter((s) => s.subjectId === id && isActiveSlot(s, localToday())).length;

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance/setup"
          eyebrow="Step 2 of 4"
          title="Subjects"
          action={
            <Button variant="accent" className="h-11 px-4" onClick={() => setEditing('new')}>
              + Add
            </Button>
          }
        />
      </div>

      {hydrated && data.subjects.length === 0 && (
        <button
          style={{ '--i': 1 } as React.CSSProperties}
          onClick={() => setEditing('new')}
          className="flex w-full flex-col items-center gap-2 rounded-[24px] border-2 border-dashed border-ink/15 px-6 py-10 text-center transition-colors hover:border-indigo hover:bg-indigo/5"
        >
          <span className="text-4xl animate-bob">📚</span>
          <span className="font-bold">Add your first subject</span>
          <span className="text-xs text-mute">DBMS, OS, Maths, labs… each one gets its own attendance.</span>
        </button>
      )}

      <ul className="space-y-2.5">
        {data.subjects.map((s, i) => (
          <li key={s.id} style={{ '--i': i + 1 } as React.CSSProperties}>
            <button
              onClick={() => setEditing(s)}
              className="group flex w-full items-center gap-3 rounded-[22px] bg-bone-2 p-3.5 text-left shadow-[0_1px_0_var(--color-line)] transition-all duration-300 hover:-translate-y-0.5 active:scale-[.99]"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-[11px] font-black text-white" style={{ background: s.color }}>
                {(s.code || s.name).replace(/\s+/g, '').slice(0, 4).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block leading-tight font-bold">{s.name}</span>
                <span className="block text-xs text-mute">
                  {s.teacher ? `${s.teacher} · ` : ''}
                  {TYPE_LABEL[s.type]} · min {subjectMin(data, s)}%{s.target !== undefined ? ` · my target ${subjectTarget(data, s)}%` : ''} · {classCount(s.id)} class{classCount(s.id) === 1 ? '' : 'es'}/week
                  {s.baseline ? ` · from ${s.baseline.attended}/${s.baseline.held}` : ''}
                </span>
                {s.relaxed && <span className="mt-1 inline-block rounded-full bg-skip/15 px-2 py-0.5 text-[10px] font-bold text-skip">😎 Chill prof · attendance not checked</span>}
              </span>
              <span className="text-mute transition-transform group-hover:translate-x-0.5">✎</span>
            </button>
          </li>
        ))}
      </ul>

      {editing && (
        <SubjectSheet
          subject={editing === 'new' ? null : editing}
          defaultMin={data.semester?.minPercent ?? 75}
          defaultTarget={overallTarget(data)}
          usedColors={data.subjects.map((s) => s.color)}
          classCount={editing === 'new' ? 0 : classCount(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}

function SubjectSheet({
  subject,
  defaultMin,
  defaultTarget,
  usedColors,
  classCount,
  onClose,
}: {
  subject: Subject | null;
  defaultMin: number;
  defaultTarget: number;
  usedColors: string[];
  classCount: number;
  onClose: () => void;
}) {
  const [name, setName] = useState(subject?.name ?? '');
  const [code, setCode] = useState(subject?.code ?? '');
  const [type, setType] = useState<SubjectType>(subject?.type ?? 'theory');
  const [color, setColor] = useState(subject?.color ?? SUBJECT_COLORS.find((c) => !usedColors.includes(c)) ?? SUBJECT_COLORS[0]);
  const [ownMin, setOwnMin] = useState<number | null>(subject?.minPercent ?? null);
  const [teacher, setTeacher] = useState(subject?.teacher ?? '');
  const [ownTarget, setOwnTarget] = useState<number | null>(subject?.target ?? null);
  const [midSem, setMidSem] = useState(!!subject?.baseline);
  const [relaxed, setRelaxed] = useState(!!subject?.relaxed);
  const [relaxedInOverall, setRelaxedInOverall] = useState(!!subject?.relaxedInOverall);
  const [attended, setAttended] = useState(subject?.baseline?.attended ?? 0);
  const [held, setHeld] = useState(subject?.baseline?.held ?? 0);
  const [asOf, setAsOf] = useState(subject?.baseline?.asOf ?? localToday());

  const baselineOk = !midSem || (Number.isInteger(attended) && Number.isInteger(held) && attended >= 0 && held >= attended && !!asOf);
  const minOk = ownMin === null || (Number.isInteger(ownMin) && ownMin >= 1 && ownMin <= 100);
  const targetOk = ownTarget === null || (Number.isInteger(ownTarget) && ownTarget >= 1 && ownTarget <= 100);
  const ok = name.trim().length > 0 && baselineOk && minOk && targetOk;

  const save = () => {
    const next: Subject = {
      id: subject?.id ?? newId('sub'),
      name: name.trim(),
      ...(code.trim() ? { code: code.trim() } : {}),
      type,
      color,
      ...(ownMin !== null ? { minPercent: ownMin } : {}),
      ...(teacher.trim() ? { teacher: teacher.trim() } : {}),
      ...(ownTarget !== null ? { target: ownTarget } : {}),
      ...(midSem ? { baseline: { attended, held, asOf } } : {}),
      ...(relaxed ? { relaxed: true, ...(relaxedInOverall ? { relaxedInOverall: true } : {}) } : {}),
    };
    updateData((d) => ({
      ...d,
      subjects: subject ? d.subjects.map((s) => (s.id === subject.id ? next : s)) : [...d.subjects, next],
    }));
    onClose();
  };

  const remove = () => {
    if (!subject) return;
    const msg = classCount
      ? `Delete ${subject.name}? Its ${classCount} class${classCount === 1 ? '' : 'es'} in the timetable will be removed too.`
      : `Delete ${subject.name}?`;
    if (!window.confirm(msg)) return;
    updateData((d) => ({
      ...d,
      subjects: d.subjects.filter((s) => s.id !== subject.id),
      slots: d.slots.filter((s) => s.subjectId !== subject.id),
    }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={subject ? 'Edit subject' : 'New subject'}
      footer={
        <>
          {subject && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={save}>
            {subject ? 'Save' : 'Add subject'}
          </Button>
        </>
      }
    >
      <Field label="Subject name">
        {(id) => <input id={id} autoFocus className={inputClass} placeholder="e.g. Operating Systems" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Field label="Short name" hint="Shown in the timetable">
          {(id) => <input id={id} className={inputClass} placeholder="OS" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />}
        </Field>
        <Field label="Colour">
          {() => (
            <div className="grid h-12 grid-cols-4 gap-1.5 py-0.5">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={c === color}
                  onClick={() => setColor(c)}
                  className={`size-5 rounded-full transition-transform ${c === color ? 'scale-125 ring-2 ring-ink ring-offset-2 ring-offset-bone-2' : 'hover:scale-110'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          )}
        </Field>
      </div>
      <Field label="Teacher" hint="Optional. Then you can tell Bunty “Sharma sir ki class nahi hui”.">
        {(id) => <input id={id} className={inputClass} placeholder="e.g. Sharma sir, Dr. Iyer" value={teacher} onChange={(e) => setTeacher(e.target.value)} />}
      </Field>
      <Field label="Type">
        {() => (
          <Segmented<SubjectType>
            label="Type"
            value={type}
            options={[
              { value: 'theory', label: 'Theory' },
              { value: 'lab', label: 'Lab' },
              { value: 'tutorial', label: 'Tutorial' },
            ]}
            onChange={setType}
          />
        )}
      </Field>

      <Card className="space-y-3 !bg-white/60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-bold">My target for this subject</p>
            <p className="text-xs text-mute">{ownTarget === null ? `Uses your overall target, ${defaultTarget}%` : 'Bunty plans this subject’s bunks to this %. The college minimum still shows.'}</p>
          </div>
          <Toggle label="Own target for this subject" checked={ownTarget !== null} onChange={(v) => setOwnTarget(v ? defaultTarget : null)} />
        </div>
        {ownTarget !== null && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {[60, 65, 70, 75, 80, 85, 90].map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={ownTarget === p}
                  onClick={() => setOwnTarget(p)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${ownTarget === p ? 'bg-indigo text-white' : 'bg-white text-mute hover:text-ink'}`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <Field label="Target for this subject (%)" error={targetOk ? null : 'A whole number from 1 to 100'}>
              {(id) => (
                <input id={id} type="number" inputMode="numeric" className={inputClass} value={Number.isNaN(ownTarget) ? '' : ownTarget} onChange={(e) => setOwnTarget(Number.parseInt(e.target.value, 10))} />
              )}
            </Field>
          </div>
        )}
      </Card>

      <Card className="space-y-3 !bg-white/60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-bold">College needs a different minimum</p>
            <p className="text-xs text-mute">{ownMin === null ? `Uses the semester's ${defaultMin}%` : 'e.g. labs often need 80%'}</p>
          </div>
          <Toggle label="Different minimum" checked={ownMin !== null} onChange={(v) => setOwnMin(v ? 80 : null)} />
        </div>
        {ownMin !== null && (
          <Field label="Minimum for this subject (%)" error={minOk ? null : 'A whole number from 1 to 100'}>
            {(id) => (
              <input id={id} type="number" inputMode="numeric" className={inputClass} value={Number.isNaN(ownMin) ? '' : ownMin} onChange={(e) => setOwnMin(Number.parseInt(e.target.value, 10))} />
            )}
          </Field>
        )}
      </Card>

      <Card className={`space-y-3 transition-colors ${relaxed ? '!bg-skip/10' : '!bg-white/60'}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-bold">😎 Lenient professor</p>
            <p className="text-xs text-mute">Attendance isn&apos;t checked in this subject. Bunty won&apos;t nag about it, but you still see its real %.</p>
          </div>
          <Toggle label="Lenient professor" checked={relaxed} onChange={setRelaxed} />
        </div>
        {relaxed && (
          <>
            <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
              <div>
                <p className="text-sm font-bold">Count it in my overall %</p>
                <p className="text-xs text-mute">{relaxedInOverall ? 'Included, like any other subject.' : 'Left out, so it doesn’t drag your overall down.'}</p>
              </div>
              <Toggle label="Count in overall" checked={relaxedInOverall} onChange={setRelaxedInOverall} />
            </div>
            <p className="text-xs text-mute">Tip: if this prof suddenly announces a test or viva, flag that class as important and Bunty will tell you to go.</p>
          </>
        )}
      </Card>

      <Card className="space-y-3 !bg-white/60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-bold">Starting mid-semester?</p>
            <p className="text-xs text-mute">Enter your numbers from the college portal so they start correct.</p>
          </div>
          <Toggle label="Starting mid-semester" checked={midSem} onChange={setMidSem} />
        </div>
        {midSem && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Attended">
                {(id) => <input id={id} type="number" inputMode="numeric" min={0} className={inputClass} value={attended} onChange={(e) => setAttended(Number.parseInt(e.target.value, 10) || 0)} />}
              </Field>
              <Field label="Held" error={held < attended ? 'Can’t be less than attended' : null}>
                {(id) => <input id={id} type="number" inputMode="numeric" min={0} className={inputClass} value={held} onChange={(e) => setHeld(Number.parseInt(e.target.value, 10) || 0)} />}
              </Field>
            </div>
            <Field label="As of" hint="Classes from this day on are counted from your marks.">
              {(id) => <input id={id} type="date" className={inputClass} value={asOf} onChange={(e) => setAsOf(e.target.value)} />}
            </Field>
            {held > 0 && held >= attended && (
              <Eyebrow>
                Starting at {Math.floor((100 * attended) / held)}% ({attended}/{held})
              </Eyebrow>
            )}
          </>
        )}
      </Card>
    </Sheet>
  );
}
