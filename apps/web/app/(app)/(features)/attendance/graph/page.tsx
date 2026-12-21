'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { attendanceTrend, overallInput, paceFor, projectFinal, summarise, weeklyRates, type AttendanceInput } from '@kyakaru/core/attendance';
import { addDays, type IsoDate } from '@kyakaru/core/calendar';
import { PairBars, SubjectBars, TrendChart, fmtDay, type TrendLines } from '@/components/charts';
import { AttendanceSheet } from '@/components/attendance-sheet';
import { Button, PageHeader, Segmented } from '@/components/ui';
import { Bunty, ChartCard, IDEALS, LegendStroke, Stat, floorPct, idealFor, idealName } from '@/components/graph-bits';
import { useBuntyPlan, youVsBunty } from '@/lib/bunty-plan';
import { countsInOverall, isEnded, lenientAim, localToday, overallSubjectInputs, subjectMin, useModel, type AttendanceModel } from '@/lib/model';
import { pastAsData, useAppData, useHydrated, type AppData, type IdealSetting, type PastSemester } from '@/lib/store';

type Range = 'month' | 'semester';


export default function SemesterGraphPage() {
  return (
    <Suspense fallback={null}>
      <GraphRoute />
    </Suspense>
  );
}

/** Picks what to show: the current semester or one past semester (?sem=id). Every semester together lives in My semesters (ADR 0049). */
function GraphRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const data = useAppData();
  const hydrated = useHydrated();
  const realToday = localToday();
  const past = data.history.find((p) => p.id === params.get('sem') && p.snapshot) ?? null;
  const view = useMemo(() => (past ? pastAsData(past)! : data), [past, data]);
  const today = past ? addDays(past.end, 1) : realToday;
  const model = useModel(view, today);
  const toArchive = hydrated && (params.get('range') === 'all' || params.get('range') === 'year' || (!model.ready && data.history.length > 0));
  useEffect(() => {
    if (toArchive) router.replace('/attendance/semesters');
  }, [toArchive, router]);
  if (!hydrated || toArchive) return null;

  if (!model.ready) {
    return (
      <main className="stagger space-y-5">
        <div style={{ '--i': 0 } as React.CSSProperties}>
          <PageHeader back="/attendance" eyebrow="Attendance · with Bunty" title={<>Semester<br />graph</>} />
        </div>
        <Link href="/attendance/setup" style={{ '--i': 1 } as React.CSSProperties} className="block rounded-[24px] border-2 border-dashed border-ink/15 p-8 text-center hover:border-indigo">
          <p className="text-4xl animate-bob">📈</p>
          <p className="mt-2 font-bold">Set up your semester first</p>
          <p className="text-xs text-mute">Your graph builds itself as you mark classes.</p>
        </Link>
      </main>
    );
  }
  return <Graph key={past?.id ?? 'current'} data={data} view={view} model={model} today={today} past={past} />;
}

function Graph({
  data,
  view,
  model,
  today,
  past,
}: {
  /** Everything stored (for the ideal rate and history). */
  data: AppData;
  /** The semester on screen: the current one, or a past one's saved copy. */
  view: AppData;
  model: AttendanceModel;
  today: IsoDate;
  past: PastSemester | null;
}) {
  const [subjectId, setSubjectId] = useState<string>('all');
  const [range, setRange] = useState<Range>('semester');
  const setting: IdealSetting = data.ideal ?? 'min';

  const subject = view.subjects.find((s) => s.id === subjectId);
  const minimum = subject ? subjectMin(view, subject) : (view.semester?.minPercent ?? 75);
  const ideal = idealFor(setting, minimum);
  const activeHint = IDEALS.find((i) => i.value === setting)?.hint ?? 'Your own target.';

  const rangeOptions: { value: Range; label: string }[] = [
    { value: 'month', label: '30 days' },
    { value: 'semester', label: 'Semester' },
  ];

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back={past ? '/attendance/semesters' : '/attendance'}
          eyebrow={past ? `${past.name} · finished` : history ? 'Every semester · with Bunty' : `${view.semester?.name ?? 'Semester'} · with Bunty`}
          title={history ? <>Your<br />journey</> : <>Semester<br />graph</>}
        />
      </div>

      {/* Filters: one row above the charts. */}
      <div style={{ '--i': 1 } as React.CSSProperties} className="space-y-2">
        {past ? (
          <p className="rounded-full bg-ink/5 px-4 py-2 text-center text-xs font-bold text-mute">🔒 Past semester · look only, nothing changes here</p>
        ) : (
          <Segmented<Range> label="Range" size="sm" value={range} options={rangeOptions} onChange={setRange} />
        )}
        {!history && (
          <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
            {[{ id: 'all', name: 'Overall', color: '#0b0b0b' }, ...view.subjects.map((s) => ({ id: s.id, name: s.code || s.name, color: s.color }))].map((s) => {
              const on = s.id === subjectId;
              return (
                <button
                  key={s.id}
                  onClick={() => setSubjectId(s.id)}
                  aria-pressed={on}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black uppercase transition-all duration-300 ${
                    on ? 'scale-105 bg-ink text-white' : 'bg-white/60 text-mute hover:text-ink'
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ background: on && s.id === 'all' ? '#fff' : s.color }} />
                  {s.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* The target is read here, set only in Dates & target → Target (ADR 0050). */}
      <Link
        href="/attendance/setup/semester?tab=target"
        style={{ '--i': 2 } as React.CSSProperties}
        className="group flex items-center gap-3 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.08)]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink text-xl text-white transition-transform duration-500 group-hover:-rotate-6">🎯</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold tracking-[.2em] text-mute uppercase">Your target</span>
          <span className="block text-xs text-mute">Bunty plans your bunks to this. {activeHint} Change it in Dates &amp; target.</span>
        </span>
        <span className="text-2xl font-black tabular-nums">{ideal}%</span>
        <span className="text-mute transition-transform duration-300 group-hover:translate-x-1">→</span>
      </Link>

      <SemesterView view={view} model={model} today={today} past={past} range={range} subjectId={subjectId} setSubjectId={setSubjectId} setting={setting} minimum={minimum} ideal={ideal} />

      <div style={{ '--i': 9 } as React.CSSProperties} className="grid grid-cols-2 gap-2.5">
        <Link href="/attendance/semesters" className="block">
          <Button variant="soft" className="w-full">
            🗓️ My semesters
          </Button>
        </Link>
        <Link href="/attendance" className="block">
          <Button variant="soft" className="w-full">
            ← Today
          </Button>
        </Link>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ one semester */

function SemesterView({
  view,
  model,
  today,
  past,
  range,
  subjectId,
  setSubjectId,
  setting,
  minimum,
  ideal,
}: {
  view: AppData;
  model: AttendanceModel;
  today: IsoDate;
  past: PastSemester | null;
  range: Range;
  subjectId: string;
  setSubjectId: (id: string) => void;
  setting: IdealSetting;
  minimum: number;
  ideal: number;
}) {
  const rules = model.rules!;
  const subject = view.subjects.find((s) => s.id === subjectId);
  const excused = view.semester?.excused ?? 'excluded';
  // The overall leaves lenient profs out (ADR 0057); one subject's own view shows all of its classes.
  const shown = useMemo(() => {
    if (subject) return model.sessions;
    const ok = new Set(view.subjects.filter(countsInOverall).map((s) => s.id));
    return model.sessions.filter((s) => ok.has(s.subjectId));
  }, [model.sessions, view.subjects, subject]);
  const trend = useMemo(
    () =>
      attendanceTrend(
        shown,
        view.marks,
        view.subjects.map((s) => ({ subjectId: s.id, minPercent: subjectMin(view, s), ...(s.baseline ? { baseline: s.baseline } : {}) })),
        today,
        excused,
      ),
    [shown, view, today, excused],
  );

  const input: AttendanceInput = subject ? model.inputs[subject.id]! : overallInput(overallSubjectInputs(view, model.inputs), minimum);
  const summary = summarise(input);
  const pace = paceFor(input, ideal);
  const rateSoFar = input.held > 0 ? (100 * input.attended) / input.held : 100;
  const projected = projectFinal(input, rateSoFar);
  const best = projectFinal(input, 100);

  const from = range === 'semester' ? rules.semesterStart : addDays(today, -30) > rules.semesterStart ? addDays(today, -30) : rules.semesterStart;
  const to = range === 'semester' ? rules.lastTeachingDay : today < rules.lastTeachingDay ? today : rules.lastTeachingDay;
  const points = subject ? (trend.bySubject[subject.id] ?? []) : trend.overall;
  const weeks = weeklyRates(shown, view.marks, from, to, { ...(subject ? { subjectId: subject.id } : {}), excused });
  const who = subject ? (subject.code || subject.name) : 'overall';

  const bunty = past
    ? summary.percent === null
      ? 'No classes were marked in this semester.'
      : summary.percent >= ideal
        ? `You finished ${who} at ${floorPct(summary.percent)}, above your ${ideal}% ideal. Solid 💪`
        : summary.percent >= minimum
          ? `You finished ${who} at ${floorPct(summary.percent)}: safe, but ${Math.ceil(ideal - summary.percent)}% short of your ideal.`
          : `${who} ended at ${floorPct(summary.percent)}, below the ${minimum}% minimum. This time we fix it early 🫡`
    : !pace.reachable
      ? `${ideal}% isn't possible any more for ${who}. Best you can still get is ${floorPct(best)}. Aim for that.`
      : pace.mustAttend === 0
        ? `${ideal}% is locked in for ${who}, even if you skip everything left. Chill 😎`
        : `At this pace ${who} ends at ${floorPct(projected)}. To finish at ${ideal}%, go to ${pace.mustAttend} of the next ${input.remaining} classes (${Math.ceil(pace.requiredRate ?? 0)}%). You can still bunk ${summary.safeSkips}.`;
  // Bunty's plan ends on your target; if that's out of reach, his plan is "go to everything" (ADR 0045).
  const skipAll = input.held + input.remaining > 0 ? (100 * input.attended) / (input.held + input.remaining) : null;
  const idealPace = past || range !== 'semester' ? null : !pace.reachable ? best : Math.max(ideal, skipAll ?? ideal);
  const [lines, setLines] = useTrendLines();
  // You vs Bunty, per week or month (ADR 0047).
  const [barMode, setBarMode] = useState<'week' | 'month'>('week');
  const buntyPlan = useBuntyPlan(model, view, today);
  const pairs = useMemo(
    () => youVsBunty({ sessions: shown, data: view, plan: buntyPlan, from, to, today, mode: barMode, ...(subject ? { subjectId: subject.id } : {}), excused }),
    [shown, view, buntyPlan, from, to, today, barMode, subject, excused],
  );
  const needed = !past && pace.reachable && pace.requiredRate !== null && pace.mustAttend > 0 ? pace.requiredRate : null;

  return (
    <>
      <section style={{ '--i': 3 } as React.CSSProperties} className="grid grid-cols-2 gap-2.5">
        {past ? (
          <>
            <Stat label="Finished at" value={floorPct(summary.percent)} sub={`${input.attended} of ${input.held} classes`} warn={!summary.meetsMinimum} />
            <Stat
              label={`Your ideal ${ideal}%`}
              value={summary.percent === null ? '—' : summary.percent >= ideal ? 'Met 🎉' : `−${Math.ceil(ideal - summary.percent)}%`}
              sub={summary.percent !== null && summary.percent >= ideal ? 'well played' : 'short of it'}
              accent
            />
          </>
        ) : (
          <>
            <Stat label="Now" value={floorPct(summary.percent)} sub={`${input.attended} of ${input.held} classes`} warn={!summary.meetsMinimum} />
            <Stat
              label={`To finish at ${ideal}%`}
              value={!pace.reachable ? 'Out of reach' : pace.requiredRate === null ? '—' : `${Math.ceil(pace.requiredRate)}%`}
              sub={!pace.reachable ? `Best possible: ${floorPct(best)}` : pace.mustAttend === 0 ? 'Already locked in 🎉' : `of what's left (${pace.mustAttend} of ${input.remaining})`}
              warn={!pace.reachable}
              accent
            />
            <Stat label="At this pace" value={floorPct(projected)} sub="by the last class day" warn={projected !== null && projected < minimum} />
            <Stat label="Safe bunks left" value={String(summary.safeSkips)} sub={`to stay at ${ideal}%`} />
          </>
        )}
      </section>

      <Bunty i={4} text={bunty} />

      <ChartCard
        i={5}
        title="Attendance sheet"
        legend={<p className="text-[11px] text-mute">Every subject, every day. Tap ‹ › to go back in time.</p>}
      >
        <AttendanceSheet view={view} sessions={model.sessions} today={today} start={rules.semesterStart} end={rules.lastTeachingDay} />
      </ChartCard>

        <>
          <ChartCard
            i={6}
            title="Attendance over time"
            legend={
              <LineToggles
                lines={lines}
                setLines={setLines}
                future={!past && range === 'semester'}
                ideal={ideal}
                reachable={pace.reachable}
              />
            }
          >
            {points.length === 0 ? (
              <Empty />
            ) : (
              <TrendChart
                points={points}
                from={from}
                to={to}
                today={today}
                minimum={minimum}
                ideal={ideal}
                idealLabel={idealName(setting)}
                projection={range === 'semester' && !past ? projected : null}
                best={range === 'semester' && !past ? best : null}
                idealPace={idealPace}
                show={past || range !== 'semester' ? { ...lines, you: true } : lines}
              />
            )}
          </ChartCard>

          <ChartCard
            i={7}
            title={barMode === 'week' ? 'You vs Bunty · week by week' : 'You vs Bunty · month by month'}
            legend={
              <div className="space-y-2">
                <div className="w-44">
                  <Segmented
                    label="Bars per"
                    size="sm"
                    value={barMode}
                    options={[
                      { value: 'week', label: 'Week' },
                      { value: 'month', label: 'Month' },
                    ]}
                    onChange={setBarMode}
                  />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-mute">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2 rounded-sm bg-indigo" />
                    You
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2 rounded-sm bg-must" />
                    You, below {minimum}%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2 rounded-sm bg-[#f0601f]" />
                    Bunty said
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2 rounded-sm border border-dashed border-[#f0601f] bg-[#f0601f]/15" />
                    Bunty&apos;s plan ahead
                  </span>
                </div>
              </div>
            }
          >
            <PairBars periods={pairs} minimum={minimum} mode={barMode} />
          </ChartCard>

          {!subject && (() => {
            const row = (s: (typeof view.subjects)[number]) => {
              const inp = model.inputs[s.id]!;
              const min = subjectMin(view, s);
              const target = s.relaxed ? lenientAim(s) : idealFor(setting, min);
              const p = paceFor(inp, target);
              const sum = summarise(inp);
              const over = isEnded(s, today);
              return {
                id: s.id,
                name: over ? `🔒 ${s.name}` : s.name,
                color: s.color,
                percent: sum.percent,
                minimum: min,
                ideal: target,
                note: past
                  ? `Finished at ${floorPct(sum.percent)} · ${inp.attended} of ${inp.held} classes`
                  : over
                    ? `🏁 Classes over · final ${floorPct(sum.percent)} · ${inp.attended} of ${inp.held} classes`
                    : s.relaxed && target === 0
                      ? '😎 Whenever you like · Bunty never nags'
                      : !p.reachable
                        ? `${target}% is out of reach now · best ${floorPct(projectFinal(inp, 100))}`
                        : p.mustAttend === 0
                          ? `${target}% locked in · ${sum.safeSkips} safe bunks`
                          : `Go to ${Math.ceil(p.requiredRate ?? 0)}% of what's left to finish at ${target}%`,
              };
            };
            const main = view.subjects.filter((s) => !s.relaxed);
            const lenient = view.subjects.filter((s) => s.relaxed);
            return (
              <>
                {main.length > 0 && (
                  <ChartCard i={8} title="Every subject" legend={<p className="text-[11px] text-mute">Bar = where you are · <span className="font-bold text-[#c2410c]">orange tick</span> = where Bunty wants you · tap a subject for its graph</p>}>
                    <SubjectBars onPick={setSubjectId} subjects={main.map(row)} />
                  </ChartCard>
                )}
                {lenient.length > 0 && (
                  <ChartCard i={9} title="😎 Lenient profs" legend={<p className="text-[11px] text-mute">On their own: not in your overall %. The tick is your own aim for each.</p>}>
                    <SubjectBars onPick={setSubjectId} subjects={lenient.map(row)} />
                  </ChartCard>
                )}
              </>
            );
          })()}
        </>
    </>
  );
}

/* ------------------------------------------------------------------ year / all semesters */



/* ------------------------------------------------------------------ pieces */

function Legend({ ideal, minimum, name, pace, bars, idealPace, needed }: { ideal: number; minimum: number; name: string; pace?: boolean; bars?: boolean; idealPace?: boolean; needed?: number | null }) {
  const item = (key: React.ReactNode, label: string) => (
    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-mute">
      {key}
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {bars ? item(<span className="h-2.5 w-2 rounded-sm bg-indigo" />, 'Your rate') : item(<LegendStroke color="#5b3df5" />, 'You')}
      {bars && item(<span className="h-2.5 w-2 rounded-sm bg-must" />, `Below ${minimum}%`)}
      {pace && item(<LegendStroke color="#5b3df5" dash="2 3" />, 'At this pace')}
      {pace && item(<LegendStroke color="#5b3df5" dash="2 3" opacity={0.35} />, 'Go to every class')}
      {idealPace && item(<LegendStroke color="#0b0b0b" dash="6 3" />, `Ideal pace → ${ideal}%`)}
      {bars && needed !== null && needed !== undefined && item(<span className="h-2.5 w-2 rounded-sm border border-dashed border-[#f0601f] bg-[#f0601f]/10" />, `Bunty's plan: ${Math.ceil(needed)}% a week`)}
    </div>
  );
}

const LINES_KEY = 'kyakaru:graph-lines';

/** Which lines the student wants on the trend chart; remembered on this device. */
function useTrendLines(): [TrendLines, (l: TrendLines) => void] {
  const [lines, set] = useState<TrendLines>(() => {
    // Starts with what matters: where you are and Bunty's suggestion. The rest are a tap away.
    const all = { you: true, pace: false, bunty: true, best: false };
    if (typeof window === 'undefined') return all;
    try {
      return { ...all, ...JSON.parse(localStorage.getItem(LINES_KEY) ?? '{}') };
    } catch {
      return all;
    }
  });
  return [
    lines,
    (l) => {
      set(l);
      try {
        localStorage.setItem(LINES_KEY, JSON.stringify(l));
      } catch {
        /* private mode: just not remembered */
      }
    },
  ];
}

/** Tap a line's chip to show or hide it; at least one stays on (ADR 0045). */
function LineToggles({ lines, setLines, future, ideal, reachable }: { lines: TrendLines; setLines: (l: TrendLines) => void; future: boolean; ideal: number; reachable: boolean }) {
  const all: { key: keyof TrendLines; label: string; hint: string; stroke: React.ReactNode }[] = [
    { key: 'you', label: 'You', hint: 'your real attendance so far', stroke: <LegendStroke color="#5b3df5" /> },
    { key: 'bunty', label: reachable ? `Bunty's plan → ${ideal}%` : "Bunty's plan: go to all", hint: 'the pace that lands on your target', stroke: <LegendStroke color="#f0601f" dash="5 3" /> },
    { key: 'pace', label: 'At this pace', hint: 'if you keep going like now', stroke: <LegendStroke color="#5b3df5" dash="2 3" /> },
    { key: 'best', label: 'Every class', hint: 'the best you can still reach', stroke: <LegendStroke color="#0b0b0b" dash="2 3" opacity={0.45} /> },
  ];
  const items = future ? all : all.filter((i) => i.key === 'you');
  const onCount = items.filter((i) => lines[i.key]).length;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lines to show">
        {items.map((i) => {
          const on = lines[i.key] || !future;
          return (
            <button
              key={i.key}
              type="button"
              aria-pressed={on}
              title={i.hint}
              disabled={!future || (on && onCount === 1)}
              onClick={() => setLines({ ...lines, [i.key]: !lines[i.key] })}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all duration-300 active:scale-95 ${on ? 'bg-white text-ink shadow-[0_2px_10px_rgb(0_0_0/0.06)]' : 'bg-transparent text-mute/60 ring-1 ring-line hover:text-ink'}`}
            >
              <span className={`transition-opacity duration-300 ${on ? '' : 'opacity-30'}`}>{i.stroke}</span>
              <span className={on ? '' : 'line-through decoration-mute/40'}>{i.label}</span>
            </button>
          );
        })}
      </div>
      {future && <p className="text-[10px] text-mute">Tap a line to show or hide it. At this pace and Every class are extras.</p>}
    </div>
  );
}

function Empty() {
  return <p className="py-10 text-center text-sm text-mute">Mark a few classes and your line starts here 📈</p>;
}
