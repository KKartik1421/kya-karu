'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SemesterJourney } from '@/components/semester-archive';
import { idealFor } from '@/components/graph-bits';
import { fmtDay } from '@/components/charts';
import { Button, Field, PageHeader, Sheet, Toggle, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { allSemesters, localToday, type SemesterSummary } from '@/lib/model';
import { newId, startNewSemester, updateData, useAppData, useHydrated, type PastSemester } from '@/lib/store';

/** "My semesters": every semester kept on this phone, with its report, sheet and graphs (ADR 0018, 0049). */
export default function SemestersPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const [sheet, setSheet] = useState<'new-sem' | 'add' | PastSemester | null>(null);
  const router = useRouter();
  if (!hydrated) return null;
  const setting = data.ideal ?? 'min';
  const minimum = data.semester?.minPercent ?? data.history.at(-1)?.minPercent ?? 75;

  const all = allSemesters(data, today);
  const counted = all.filter((s) => s.held > 0);
  const attended = counted.reduce((n, s) => n + s.attended, 0);
  const held = counted.reduce((n, s) => n + s.held, 0);
  const newestFirst = [...all].reverse();

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance"
          eyebrow="Attendance · with Bunty"
          title={<>My<br />semesters</>}
        />
        <p className="mt-2 text-sm text-mute">Every semester you&apos;ve had: its report, attendance sheet, subjects and graphs. Pick one below to open it.</p>
      </div>

      {held > 0 && (
        <section style={{ '--i': 1 } as React.CSSProperties} className="relative overflow-hidden rounded-[24px] bg-ink p-5 text-white">
          <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-indigo/40 blur-3xl" />
          <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">Whole college so far</p>
          <p className="mt-1 text-[52px] leading-none font-black tabular-nums">{Math.floor((100 * attended) / held)}%</p>
          <p className="mt-1 text-xs text-white/60">
            {attended.toLocaleString('en-IN')} of {held.toLocaleString('en-IN')} classes across {counted.length} semester{counted.length === 1 ? '' : 's'}
          </p>
        </section>
      )}

      <ul className="space-y-2.5">
        {newestFirst.map((s, i) => {
          const past = data.history.find((p) => p.id === s.id);
          return (
            <li key={s.id} style={{ '--i': 2 + i } as React.CSSProperties}>
              <SemesterCard s={s} onOpen={() => (s.current ? setSheet('new-sem') : past && setSheet(past))} />
            </li>
          );
        })}
      </ul>

      <button
        onClick={() => setSheet('add')}
        style={{ '--i': 2 + newestFirst.length } as React.CSSProperties}
        className="group flex w-full items-center gap-3 rounded-[22px] border-2 border-dashed border-ink/15 p-4 text-left transition-colors hover:border-indigo"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo text-xl text-white transition-transform group-hover:rotate-90">+</span>
        <span>
          <span className="block font-bold">Add an older semester</span>
          <span className="text-xs text-mute">Just type its attended and held numbers from the college portal.</span>
        </span>
      </button>

      {all.length > 0 && (
        <SemesterJourney data={data} realToday={today} setting={setting} minimum={minimum} ideal={idealFor(setting, minimum)} onOpenCurrent={() => router.push('/attendance/graph')} />
      )}

      {all.length === 0 && (
        <Link href="/attendance/setup" className="block rounded-[24px] border-2 border-dashed border-ink/15 p-8 text-center hover:border-indigo">
          <p className="text-4xl animate-bob">🗓️</p>
          <p className="mt-2 font-bold">No semesters yet</p>
          <p className="text-xs text-mute">Set up this semester, or add an older one above.</p>
        </Link>
      )}

      {!data.semester && all.length > 0 && (
        <Link href="/attendance/setup/semester" className="block">
          <Button variant="accent" className="w-full">
            Set up your new semester →
          </Button>
        </Link>
      )}

      {sheet === 'new-sem' && <NewSemesterSheet name={data.semester?.name ?? 'this semester'} onClose={() => setSheet(null)} />}
      {sheet === 'add' && <PastSheet onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === 'object' && <PastSheet past={sheet} onClose={() => setSheet(null)} />}
    </main>
  );
}

function SemesterCard({ s, onOpen }: { s: SemesterSummary; onOpen: () => void }) {
  const below = s.percent !== null && s.percent < s.minPercent;
  return (
    <div
      className={`group rounded-[22px] p-4 transition-all duration-300 hover:-translate-y-0.5 ${
        s.current ? 'bg-bone-2 shadow-[0_0_0_2px_var(--color-indigo),0_14px_30px_rgb(91_61_245/0.15)]' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="text-lg leading-tight font-black uppercase [font-stretch:115%]">{s.name}</span>
            {s.current && <span className="rounded-full bg-indigo px-2 py-0.5 text-[9px] font-black tracking-widest text-white uppercase">Now</span>}
            {s.handEntered && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[9px] font-black tracking-widest text-mute uppercase">Typed in</span>}
            {s.locked && <span title="Archived after its final day. It can't be changed." className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-black tracking-widest text-white uppercase">🔒 Final</span>}
          </p>
          <p className="text-xs text-mute">
            {fmtDay(s.start)} {s.start.slice(0, 4)} – {fmtDay(s.end)} {s.end.slice(0, 4)} · min {s.minPercent}%
          </p>
        </div>
        <p className={`text-[30px] leading-none font-black tabular-nums ${below ? 'text-must' : ''}`}>
          {below ? '⚠ ' : ''}
          {s.percent === null ? '—' : `${Math.floor(s.percent)}%`}
        </p>
      </div>
      <div className="relative mt-3 h-2.5 rounded-full bg-ink/8">
        <div
          className={`h-full origin-left rounded-full animate-[growX_.9s_cubic-bezier(.16,1,.3,1)_both] ${below ? 'bg-must' : s.current ? 'bg-indigo' : 'bg-ink'}`}
          style={{ width: `${Math.min(100, s.percent ?? 0)}%` }}
        />
        <span className="absolute -top-1 h-4.5 w-0.5 rounded bg-must" style={{ left: `${s.minPercent}%` }} aria-hidden />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-mute">
          {s.attended} of {s.held} classes {s.current ? 'so far' : ''}
        </p>
        <div className="flex gap-1.5">
          {!s.handEntered && (
            <Link
              href={s.current ? '/attendance/graph' : `/attendance/graph?sem=${s.id}`}
              className="rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold tracking-wider text-white uppercase transition-transform hover:scale-105"
            >
              Graph
            </Link>
          )}
          {!s.locked && (
            <button onClick={onOpen} className="whitespace-nowrap rounded-full bg-white/70 px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase hover:bg-white">
              {s.current ? 'Next sem →' : 'Edit'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function NewSemesterSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const [keep, setKeep] = useState(false);
  const go = async () => {
    if (!(await askFirst(`Move ${name} to your past semesters and start a fresh one?`, 'Start fresh'))) return;
    startNewSemester(keep);
    onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Start a new semester"
      footer={
        <Button variant="accent" className="flex-1" onClick={go}>
          Save {name} & start fresh
        </Button>
      }
    >
      <div className="rounded-2xl bg-ink/5 p-4 text-sm">
        <p className="font-bold">🐓 Bunty keeps {name} safe.</p>
        <p className="mt-1 text-mute">
          Its marks, timetable and dates move to <b className="text-ink">My semesters</b>, where you can still open its graph. Your period timings, holiday choices and
          ideal rate stay.
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 p-4">
        <div>
          <p className="text-sm font-bold">Keep subjects & timetable</p>
          <p className="text-xs text-mute">Handy if next semester has the same classes. Marks always start fresh.</p>
        </div>
        <Toggle checked={keep} onChange={setKeep} label="Keep subjects and timetable" />
      </div>
    </Sheet>
  );
}

/** Add a past semester by hand (numbers from the college portal), or edit / delete one. */
function PastSheet({ past, onClose }: { past?: PastSemester; onClose: () => void }) {
  const [name, setName] = useState(past?.name ?? '');
  const [start, setStart] = useState(past?.start ?? '');
  const [end, setEnd] = useState(past?.end ?? '');
  const [min, setMin] = useState(String(past?.minPercent ?? 75));
  const [attended, setAttended] = useState(past?.totals ? String(past.totals.attended) : '');
  const [held, setHeld] = useState(past?.totals ? String(past.totals.held) : '');
  const full = Boolean(past?.snapshot);

  const a = Number(attended);
  const h = Number(held);
  const m = Number(min);
  const numbersOk = full || (attended !== '' && held !== '' && Number.isInteger(a) && Number.isInteger(h) && a >= 0 && h > 0 && a <= h);
  const error = !full && attended !== '' && held !== '' && a > h ? 'Attended can’t be more than held.' : null;
  const ok = name.trim() !== '' && start !== '' && end !== '' && start <= end && m >= 1 && m <= 100 && numbersOk;

  const save = () => {
    const base = { name: name.trim(), start, end, minPercent: Math.round(m) };
    updateData((d) => ({
      ...d,
      history: past
        ? d.history.map((p) =>
            p.id !== past.id
              ? p
              : {
                  ...p,
                  ...base,
                  ...(p.snapshot ? { snapshot: { ...p.snapshot, semester: { ...p.snapshot.semester, name: base.name } } } : { totals: { attended: a, held: h } }),
                },
          )
        : [...d.history, { id: newId('sem'), ...base, totals: { attended: a, held: h } }],
    }));
    onClose();
  };
  const remove = async () => {
    if (!past || !(await askFirst(`Delete ${past.name} and all its marks? This can’t be undone.`))) return;
    updateData((d) => ({ ...d, history: d.history.filter((p) => p.id !== past.id) }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={past ? 'Edit past semester' : 'Add a past semester'}
      footer={
        <>
          {past && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={save}>
            {past ? 'Save' : 'Add semester'}
          </Button>
        </>
      }
    >
      {!past && <p className="text-sm text-mute">Started using KYA KARU mid-degree? Type in your old semesters from the college portal and they show up on your graph.</p>}
      <Field label="Name">{(id) => <input id={id} autoFocus={!past} className={inputClass} placeholder="e.g. Semester 1" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">{(id) => <input id={id} type="date" className={inputClass} value={start} disabled={full} onChange={(e) => setStart(e.target.value)} />}</Field>
        <Field label="To">{(id) => <input id={id} type="date" className={inputClass} value={end} disabled={full} onChange={(e) => setEnd(e.target.value)} />}</Field>
      </div>
      {full ? (
        <p className="rounded-2xl bg-ink/5 p-3 text-xs text-mute">This semester was saved from the app, so its classes and marks are kept exactly. Open its graph to see them.</p>
      ) : (
        <>
          <Field label="Minimum attendance %">
            {(id) => <input id={id} type="number" inputMode="numeric" min={1} max={100} className={inputClass} value={min} onChange={(e) => setMin(e.target.value)} />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Classes attended" error={error}>
              {(id) => <input id={id} type="number" inputMode="numeric" min={0} className={inputClass} placeholder="412" value={attended} onChange={(e) => setAttended(e.target.value)} />}
            </Field>
            <Field label="Classes held">
              {(id) => <input id={id} type="number" inputMode="numeric" min={1} className={inputClass} placeholder="468" value={held} onChange={(e) => setHeld(e.target.value)} />}
            </Field>
          </div>
          {numbersOk && h > 0 && (
            <p className="text-center text-sm">
              That’s <b className="text-lg tabular-nums">{Math.floor((100 * a) / h)}%</b>
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
