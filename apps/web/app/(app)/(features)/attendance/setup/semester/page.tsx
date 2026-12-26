'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { WEEKDAY_NAMES, roughEndDate, roughWeekRange, weekdayOf, workingDaysSummary, nationalHolidayEntries, type RoughDate, type RoughWeek, type SaturdayRule } from '@kyakaru/core/calendar';
import { summarise, targetPercent, type ExcusedPolicy, type TargetSetting } from '@kyakaru/core/attendance';
import { fmtDay } from '@/components/charts';
import { Button, Card, Field, PageHeader, Segmented, Stepper, Toggle, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import Link from 'next/link';
import { ExamsCard } from '@/components/exams-card';
import { BreaksCard } from '@/components/breaks-card';
import { SubjectTargets } from '@/components/subject-targets';
import { buntySay } from '@/lib/bunty-bus';
import { buildModel, localToday } from '@/lib/model';
import { readData, updateData, useAppData, useHydrated, type DegreeInfo, type SemesterSettings, type Subject } from '@/lib/store';

/** Common Indian degrees and how many semesters they usually have. */
const DEGREES: { name: string; sems: number }[] = [
  { name: 'B.Tech', sems: 8 },
  { name: 'B.E.', sems: 8 },
  { name: 'BCA', sems: 6 },
  { name: 'B.Sc', sems: 6 },
  { name: 'B.Com', sems: 6 },
  { name: 'BBA', sems: 6 },
  { name: 'BA', sems: 6 },
  { name: 'B.Pharm', sems: 8 },
  { name: 'B.Arch', sems: 10 },
  { name: 'M.Tech', sems: 4 },
  { name: 'MCA', sems: 4 },
  { name: 'MBA', sems: 4 },
  { name: 'M.Sc', sems: 4 },
];

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKS: { value: RoughWeek; label: string }[] = [
  { value: 1, label: '1st week' },
  { value: 2, label: '2nd week' },
  { value: 3, label: '3rd week' },
  { value: 4, label: '4th week' },
  { value: 'last', label: 'Last week' },
];
const TARGETS: { value: TargetSetting; label: (min: number) => string }[] = [
  { value: 'min', label: (m) => `Same as college (${m}%)` },
  { value: 'min+5', label: (m) => `Safe: ${Math.min(100, m + 5)}%` },
  { value: 85, label: () => '85%' },
  { value: 90, label: () => '90%' },
  { value: 70, label: () => '70%' },
  { value: 65, label: () => '65%' },
  { value: 60, label: () => '60%' },
];

/** The next 15 months from a date, as YYYY-MM. */
function monthsFrom(start: string): string[] {
  const y = Number(start.slice(0, 4));
  const m = Number(start.slice(5, 7)) - 1;
  return Array.from({ length: 15 }, (_, i) => {
    const d = new Date(Date.UTC(y, m + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}
import { addDays } from '@kyakaru/core/calendar';

const SATURDAYS: { value: SaturdayRule; label: string; hint: string }[] = [
  { value: 'all-working', label: 'All', hint: 'Classes every Saturday' },
  { value: '2nd-4th-off', label: '2nd & 4th off', hint: '1st, 3rd and 5th Saturdays have classes' },
  { value: '1st-3rd-off', label: '1st & 3rd off', hint: '2nd, 4th and 5th Saturdays have classes' },
  { value: 'all-off', label: 'None', hint: 'No classes on Saturdays' },
];

export default function SemesterPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  // A new semester after "Next sem" starts one number up.
  const nextNumber = Math.min(12, (data.history.length > 0 ? data.history.length : 0) + 1);
  return (
    <SemesterForm
      key={data.semester ? 'edit' : 'new'}
      initial={data.semester}
      initialTarget={data.ideal ?? 'min'}
      initialDegree={data.degree ?? null}
      defaultNumber={data.semester?.number ?? nextNumber}
      subjects={data.subjects}
    />
  );
}

function SemesterForm({
  initial,
  initialTarget,
  initialDegree,
  defaultNumber,
  subjects,
}: {
  initial: SemesterSettings | null;
  initialTarget: TargetSetting;
  initialDegree: DegreeInfo | null;
  defaultNumber: number;
  subjects: readonly Subject[];
}) {
  // Two buttons, two jobs (ADR 0050): Dates (semester, exams, breaks) and Target (overall + per subject).
  // First-time setup shows both, one after the other.
  const [tab, setTab] = useState<'dates' | 'target'>(() =>
    typeof window !== 'undefined' && (new URLSearchParams(window.location.search).get('tab') === 'target' || window.location.hash === '#target') ? 'target' : 'dates',
  );
  const showDates = !initial || tab === 'dates';
  const showTarget = !initial || tab === 'target';
  const [subTargets, setSubTargets] = useState<Record<string, { min: number | null; target: number | null; aim?: number }>>(() =>
    Object.fromEntries(subjects.map((x) => [x.id, { min: x.minPercent ?? null, target: x.target ?? null }])),
  );
  const subsOk = Object.values(subTargets).every((v) => [v.min, v.target].every((n) => n === null || (Number.isInteger(n) && n >= 1 && n <= 100)));
  const [finalEnd, setFinalEnd] = useState(!!initial?.endFinal);
  // Deep links (#exams, #breaks, #sem-end) land on the right card, highlighted for a moment.
  useEffect(() => {
    let timer = 0;
    const go = () => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    if (id === 'target') return setTab('target');
    setTab('dates');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      el.animate?.([{ boxShadow: '0 0 0 0 rgb(91 61 245 / 0)' }, { boxShadow: '0 0 0 4px rgb(91 61 245 / .45)' }, { boxShadow: '0 0 0 0 rgb(91 61 245 / 0)' }], { duration: 1400, easing: 'ease-out' });
    }, 350);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', go);
    };
  }, []);
  const router = useRouter();
  const today = localToday();
  const [s, setS] = useState<SemesterSettings>(
    initial ?? {
      name: '',
      start: today,
      lastTeachingDay: addDays(today, 112),
      minPercent: 75,
      saturdays: '2nd-4th-off',
      reserve: 2,
      excused: 'excluded',
    },
  );
  const [degree, setDegree] = useState<DegreeInfo>(initialDegree ?? { name: '', totalSemesters: 8 });
  const [semNo, setSemNo] = useState<number>(initial?.number ?? defaultNumber);
  const [otherDegree, setOtherDegree] = useState(!!initialDegree && !DEGREES.some((d) => d.name === initialDegree.name));
  const autoName = degree.name.trim() ? `Sem ${semNo} · ${degree.name.trim()}${degree.branch?.trim() ? ` ${degree.branch.trim()}` : ''}` : `Sem ${semNo}`;
  const [customMin, setCustomMin] = useState(![75, 60, 80].includes(s.minPercent));
  const set = <K extends keyof SemesterSettings>(k: K, v: SemesterSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const [target, setTarget] = useState<TargetSetting>(initialTarget);
  const [customTarget, setCustomTarget] = useState(typeof initialTarget === 'number' && !TARGETS.some((x) => x.value === initialTarget));
  const targetValue = targetPercent(target, Number.isFinite(s.minPercent) ? s.minPercent : 75);
  const targetOk = !customTarget || (typeof target === 'number' && Number.isInteger(target) && target >= 1 && target <= 100);

  // Rough end date: "2nd week of July" → count to the first day of that week.
  const rough = s.endGuess;
  const setRough = (r: RoughDate | undefined) =>
    setS((x) => {
      const { endGuess: _old, ...rest } = x;
      if (r) setFinalEnd(false);
      return r ? { ...rest, endGuess: r, lastTeachingDay: roughEndDate(r) } : rest;
    });

  const datesOk = !!s.start && !!s.lastTeachingDay && s.lastTeachingDay >= s.start;
  const minOk = Number.isInteger(s.minPercent) && s.minPercent >= 1 && s.minPercent <= 100;
  const preview = datesOk
    ? workingDaysSummary(
        { semesterStart: s.start, lastTeachingDay: s.lastTeachingDay, saturdays: s.saturdays },
        nationalHolidayEntries([Number(s.start.slice(0, 4)), Number(s.lastTeachingDay.slice(0, 4))]),
        today,
      )
    : null;

  const save = async () => {
    const name = degree.name.trim();
    // A final last day locks the semester: the day after it ends, it moves to My semesters (ADR 0050).
    const isFinal = finalEnd && !s.endGuess;
    if (isFinal && !(initial?.endFinal && initial.lastTeachingDay === s.lastTeachingDay)) {
      const ok = await askFirst(
        `Is ${fmtDay(s.lastTeachingDay)} ${s.lastTeachingDay.slice(0, 4)} the final last day of classes?\n\nAfter the semester is over (after your end-sem exams, if you've set them), Bunty moves it to My semesters automatically and it can't be changed any more.`,
        'Yes, it’s final',
      );
      if (!ok) return;
    }
    const { endFinal: _f, ...rest } = s;
    updateData((d) => ({
      ...d,
      semester: { ...rest, name: autoName, number: semNo, ...(isFinal ? { endFinal: true as const } : {}) },
      ...(name ? { degree: { name, totalSemesters: degree.totalSemesters, ...(degree.branch?.trim() ? { branch: degree.branch.trim() } : {}) } } : {}),
      ideal: target,
      subjects: d.subjects.map((x) => {
        const v = subTargets[x.id];
        if (!v) return x;
        if (x.relaxed) return v.aim !== undefined ? { ...x, relaxedTarget: v.aim } : x;
        const { minPercent: _m, target: _t, ...base } = x;
        return { ...base, ...(v.min !== null ? { minPercent: v.min } : {}), ...(v.target !== null ? { target: v.target } : {}) };
      }),
    }));
    if (!initial) {
      router.push('/attendance/setup');
      return;
    }
    // Bunty recalculates on every change anyway; on Save he says what it means now.
    const now = readData();
    const m = buildModel(now, today);
    const sum = m.planOverall ? summarise(m.planOverall) : null;
    buntySay({
      tone: 'cheer',
      title: 'Saved ✓ Bunty recalculated',
      text: sum
        ? `Target ${targetPercent(target, s.minPercent)}%: ${sum.safeSkips} safe bunk${sum.safeSkips === 1 ? '' : 's'} left overall. Your plan, graphs and suggestions are updated.`
        : 'Your plan, graphs and suggestions use the new dates and targets.',
    });
  };

  return (
    <main className="stagger space-y-5 pb-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0 [&>*:first-child]:lg:col-span-2 [&>*:last-child]:lg:col-span-2">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader back={initial ? '/attendance' : '/attendance/setup'} eyebrow={initial ? 'Semester, exams & target' : 'Step 1 of 4'} title={<>Dates &amp;<br />target</>} />
      </div>

      <p style={{ '--i': 1 } as React.CSSProperties} className="-mt-2 text-sm text-mute">
        Every date and target is set here, once: semester dates, exam dates, semester breaks, and your attendance target (overall or per subject). Every other screen reads them from here.
      </p>

      {initial && (
        <div style={{ '--i': 1 } as React.CSSProperties} className="grid grid-cols-2 gap-2.5" role="tablist" aria-label="Dates or target">
          {([
            { v: 'dates', emoji: '📅', title: 'Dates', sub: 'Semester, exams, breaks' },
            { v: 'target', emoji: '🎯', title: 'Target', sub: 'Overall and per subject' },
          ] as const).map((b) => {
            const on = tab === b.v;
            return (
              <button
                key={b.v}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(b.v)}
                className={`group flex items-center gap-3 rounded-[22px] p-3.5 text-left transition-all duration-500 active:scale-[.98] ${on ? 'bg-ink text-white shadow-[0_14px_34px_rgb(11_11_11/0.22)]' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)] hover:-translate-y-0.5'}`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-2xl text-xl transition-transform duration-500 group-hover:-rotate-6 ${on ? 'bg-white/15' : 'bg-white/70'}`}>{b.emoji}</span>
                <span className="min-w-0">
                  <span className="block text-base leading-none font-black uppercase [font-stretch:110%] sm:text-lg sm:[font-stretch:115%]">{b.title}</span>
                  <span className={`mt-1 block text-[11px] leading-snug ${on ? 'text-white/65' : 'text-mute'}`}>{b.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {showDates && (<>
      <Card style={{ '--i': 1 } as React.CSSProperties} className="space-y-4">
        <Field label="Your degree" hint={initialDegree ? 'Asked once. Change it here any time.' : 'Asked once, kept for every semester.'}>
          {() => (
            <div className="flex flex-wrap gap-1.5">
              {DEGREES.map((d) => {
                const on = !otherDegree && degree.name === d.name;
                return (
                  <button
                    key={d.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setOtherDegree(false);
                      setDegree((x) => ({ ...x, name: d.name, totalSemesters: d.sems }));
                      setSemNo((n) => Math.min(n, d.sems));
                    }}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all duration-300 active:scale-95 ${on ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
                  >
                    {d.name}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={otherDegree}
                onClick={() => {
                  setOtherDegree(true);
                  setDegree((x) => ({ ...x, name: '' }));
                }}
                className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all duration-300 active:scale-95 ${otherDegree ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
              >
                Other
              </button>
            </div>
          )}
        </Field>
        {otherDegree && (
          <Field label="Degree name">
            {(id) => <input id={id} className={inputClass} placeholder="e.g. B.Des, LLB, BHM" value={degree.name} onChange={(e) => setDegree((x) => ({ ...x, name: e.target.value }))} />}
          </Field>
        )}
        <Field label="Branch or major" hint="Optional">
          {(id) => <input id={id} className={inputClass} placeholder="e.g. CSE, Mechanical, Physics" value={degree.branch ?? ''} onChange={(e) => setDegree((x) => ({ ...x, branch: e.target.value }))} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Semester you're in">
            {() => <Stepper label="Semester you're in" value={semNo} min={1} max={degree.totalSemesters} onChange={setSemNo} />}
          </Field>
          <Field label="Semesters in degree">
            {() => (
              <Stepper
                label="Semesters in degree"
                value={degree.totalSemesters}
                min={1}
                max={12}
                onChange={(v) => {
                  setDegree((x) => ({ ...x, totalSemesters: v }));
                  setSemNo((n) => Math.min(n, v));
                }}
              />
            )}
          </Field>
        </div>
        <p className="-mt-1 flex items-center gap-2 text-xs text-mute">
          <span className="rounded-full bg-indigo/10 px-2.5 py-1 font-black text-indigo">{autoName}</span>
          {semNo === degree.totalSemesters ? 'Final semester. Last lap! 🏁' : `${degree.totalSemesters - semNo} more to go after this`}
        </p>
        <span id="sem-start" className="block scroll-mt-24" />
        <Field label="First class day" hint={s.start ? WEEKDAY_NAMES[weekdayOf(s.start)] : undefined}>
          {(id) => <input id={id} type="date" className={inputClass} value={s.start} onChange={(e) => set('start', e.target.value)} />}
        </Field>
        <span id="sem-end" className="block scroll-mt-24" />
        <Field label="Last class day" hint="The last day of classes. Exams come after it." error={!datesOk && s.lastTeachingDay ? 'Must be after the first day' : null}>
          {() => (
            <div className="space-y-3">
              <Segmented<'exact' | 'rough'>
                label="How sure are you?"
                size="sm"
                value={rough ? 'rough' : 'exact'}
                options={[
                  { value: 'exact', label: 'I know the date' },
                  { value: 'rough', label: 'Roughly' },
                ]}
                onChange={(v) => {
                  if (v === 'exact') setRough(undefined);
                  else setRough({ month: s.lastTeachingDay.slice(0, 7) || today.slice(0, 7), week: 2 });
                }}
              />
              {rough ? (
                <div className="space-y-2.5 rounded-2xl bg-white/60 p-3">
                  <select
                    aria-label="Month"
                    className={inputClass}
                    value={rough.month}
                    onChange={(e) => setRough({ ...rough, month: e.target.value })}
                  >
                    {monthsFrom(s.start || today).map((m) => (
                      <option key={m} value={m}>
                        {MONTH_NAMES[Number(m.slice(5, 7)) - 1]} {m.slice(0, 4)}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKS.map((w) => (
                      <button
                        key={String(w.value)}
                        type="button"
                        onClick={() => setRough({ ...rough, week: w.value })}
                        aria-pressed={rough.week === w.value}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all ${rough.week === w.value ? 'bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs leading-snug text-mute">
                    That&apos;s {fmtDay(roughWeekRange(rough).from)} – {fmtDay(roughWeekRange(rough).to)}. Bunty counts classes till{' '}
                    <b className="text-ink">
                      {WEEKDAY_NAMES[weekdayOf(s.lastTeachingDay)]}, {fmtDay(s.lastTeachingDay)}
                    </b>{' '}
                    so he never promises a bunk you don&apos;t have. Switch to the exact date once college announces it.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input
                    aria-label="Last class day"
                    type="date"
                    className={inputClass}
                    value={s.lastTeachingDay}
                    min={s.start}
                    onChange={(e) => set('lastTeachingDay', e.target.value)}
                  />
                  <div className={`flex items-start gap-3 rounded-2xl p-3 transition-colors duration-500 ${finalEnd ? 'bg-ink text-white' : 'bg-white/60'}`}>
                    <span className={`text-xl transition-transform duration-500 ${finalEnd ? 'scale-110' : ''}`}>{finalEnd ? '🔒' : '🗓️'}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black">This is the final date</p>
                      <p className={`text-xs leading-snug ${finalEnd ? 'text-white/65' : 'text-mute'}`}>
                        {finalEnd
                          ? 'Locked in. When the semester is over, Bunty moves it to My semesters by himself.'
                          : 'Switch on once college confirms it. Bunty asks you to confirm when you save.'}
                      </p>
                    </div>
                    <Toggle label="This is the final date" checked={finalEnd} onChange={setFinalEnd} />
                  </div>
                </div>
              )}
            </div>
          )}
        </Field>
      </Card>

      <div style={{ '--i': 2 } as React.CSSProperties}>
        <ExamsCard />
      </div>

      <div style={{ '--i': 2 } as React.CSSProperties}>
        <BreaksCard />
      </div>
      </>)}

      {showTarget && (<>
      <Card style={{ '--i': 2 } as React.CSSProperties} className="space-y-3">
        <Field label="Minimum attendance" hint="The % your college needs to let you sit the exams.">
          {() => (
            <Segmented
              label="Minimum attendance"
              value={customMin ? 'custom' : s.minPercent}
              options={[
                { value: 75, label: '75%' },
                { value: 60, label: '60%' },
                { value: 80, label: '80%' },
                { value: 'custom', label: 'Other' },
              ]}
              onChange={(v) => {
                if (v === 'custom') setCustomMin(true);
                else {
                  setCustomMin(false);
                  set('minPercent', v as number);
                }
              }}
            />
          )}
        </Field>
        {customMin && (
          <Field label="Your college's minimum (%)" error={minOk ? null : 'A whole number from 1 to 100'}>
            {(id) => (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                className={inputClass}
                value={Number.isNaN(s.minPercent) ? '' : s.minPercent}
                onChange={(e) => set('minPercent', Number.parseInt(e.target.value, 10))}
              />
            )}
          </Field>
        )}
      </Card>

      <Card style={{ '--i': 3 } as React.CSSProperties} className="space-y-3">
        <Field label="My target" hint="The % you want to keep. Bunty plans your bunks to this. College's rule stays on every screen.">
          {() => (
            <div className="flex flex-wrap gap-1.5">
              {TARGETS.map((o) => {
                const on = !customTarget && o.value === target;
                return (
                  <button
                    key={String(o.value)}
                    type="button"
                    onClick={() => {
                      setCustomTarget(false);
                      setTarget(o.value);
                    }}
                    aria-pressed={on}
                    className={`rounded-full px-3 py-2 text-xs font-bold transition-all ${on ? 'bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
                  >
                    {o.label(minOk ? s.minPercent : 75)}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setCustomTarget(true);
                  setTarget(targetValue);
                }}
                aria-pressed={customTarget}
                className={`rounded-full px-3 py-2 text-xs font-bold transition-all ${customTarget ? 'bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
              >
                Other
              </button>
            </div>
          )}
        </Field>
        {customTarget && (
          <Field label="My target (%)" error={targetOk ? null : 'A whole number from 1 to 100'}>
            {(id) => (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                className={inputClass}
                value={typeof target === 'number' && !Number.isNaN(target) ? target : ''}
                onChange={(e) => setTarget(Number.parseInt(e.target.value, 10))}
              />
            )}
          </Field>
        )}
        {minOk && targetOk && targetValue < s.minPercent && (
          <p className="rounded-2xl bg-must/10 px-3 py-2.5 text-xs leading-snug text-must">
            <b>Heads up:</b> {targetValue}% is below your college&apos;s {s.minPercent}%. Bunty will plan to {targetValue}%, but below {s.minPercent}% the college may stop you
            from sitting exams (unless you get condonation). Your call, he&apos;ll keep warning you.
          </p>
        )}
        {minOk && targetOk && targetValue > s.minPercent && (
          <p className="rounded-2xl bg-skip/10 px-3 py-2.5 text-xs text-ink">Nice. Bunty keeps you at {targetValue}%, comfortably above the college&apos;s {s.minPercent}%.</p>
        )}
      </Card>

      <Card style={{ '--i': 3 } as React.CSSProperties} className="space-y-3">
        <SubjectTargets subjects={subjects} value={subTargets} onChange={setSubTargets} overall={targetValue} college={Number.isFinite(s.minPercent) ? s.minPercent : 75} />
      </Card>
      </>)}

      {showDates && (
      <Card style={{ '--i': 4 } as React.CSSProperties} className="space-y-3">
        <Field label="Saturdays with classes" hint={SATURDAYS.find((x) => x.value === s.saturdays)?.hint}>
          {() => <Segmented label="Saturdays" size="sm" value={s.saturdays} options={SATURDAYS} onChange={(v) => set('saturdays', v)} />}
        </Field>
        <p className="text-xs text-mute">Sundays are always off. Holidays, home trips and days off are in Holidays &amp; exams.</p>
      </Card>
      )}

      {showTarget && (
      <Card style={{ '--i': 5 } as React.CSSProperties} className="space-y-4">
        <Field label="Emergency bunks to keep" hint="Bunty never suggests using these. Keep a couple for when you fall sick.">
          {() => <Stepper label="Emergency bunks" value={s.reserve} min={0} max={10} onChange={(v) => set('reserve', v)} />}
        </Field>
        <Field label="Medical / duty leave counts as">
          {() => (
            <Segmented<ExcusedPolicy>
              label="Medical leave"
              size="sm"
              value={s.excused}
              options={[
                { value: 'excluded', label: 'Not counted' },
                { value: 'attended', label: 'Present' },
                { value: 'missed', label: 'Absent' },
              ]}
              onChange={(v) => set('excused', v)}
            />
          )}
        </Field>
      </Card>
      )}

      {showDates && preview && (
        <div style={{ '--i': 5 } as React.CSSProperties} className="flex items-center gap-4 rounded-[24px] bg-ink p-4 text-white">
          <span className="text-4xl font-black text-[#a99bff] tabular-nums">{preview.total}</span>
          <p className="text-sm leading-snug">
            working days this semester, after Sundays, Saturdays off and the main Indian holidays.
            <span className="block text-white/60">{preview.left} still to come.</span>
          </p>
        </div>
      )}

      {initial && showDates && (
        <Link
          href="/attendance/setup/calendar"
          style={{ '--i': 5 } as React.CSSProperties}
          className="group flex items-center gap-3 rounded-[22px] border-2 border-dashed border-ink/15 p-4 transition-colors duration-300 hover:border-indigo"
        >
          <span className="text-2xl transition-transform duration-500 group-hover:-rotate-6">🗓️</span>
          <span className="min-w-0 flex-1">
            <span className="block font-black">Holidays, home trips and days off</span>
            <span className="block text-xs text-mute">They&apos;re planned in Holidays &amp; exams, not here.</span>
          </span>
          <span className="text-mute transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
      )}

      <div style={{ '--i': 6 } as React.CSSProperties} className="sticky bottom-24 z-10 lg:bottom-6">
        <Button variant="accent" className="w-full shadow-[0_12px_30px_rgb(91_61_245/0.35)]" disabled={!datesOk || !minOk || !targetOk || !subsOk} onClick={save}>
          {initial ? 'Save' : 'Save semester'}
        </Button>
      </div>
    </main>
  );
}
