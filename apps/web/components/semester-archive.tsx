'use client';

/**
 * Every semester, kept (ADR 0018, 0043, 0049): the whole-college numbers, the semester-by-semester
 * graphs and a report for any one semester (its subjects and attendance sheet). Lives in My semesters.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { addDays, type IsoDate } from '@kyakaru/core/calendar';
import { SemesterBars, SemesterTimeline, type SemesterSeries } from '@/components/charts';
import { AttendanceSheet, semesterTotals } from '@/components/attendance-sheet';
import { Bunty, ChartCard, LegendStroke, Stat, floorPct, idealFor, idealName } from '@/components/graph-bits';
import { allSemesters, buildModel, subjectMin } from '@/lib/model';
import { pastAsData, type AppData, type IdealSetting } from '@/lib/store';

export function SemesterJourney({
  data,
  realToday,
  setting,
  minimum,
  ideal,
  onOpenCurrent,
}: {
  data: AppData;
  realToday: IsoDate;
  setting: IdealSetting;
  minimum: number;
  ideal: number;
  onOpenCurrent: () => void;
}) {
  const router = useRouter();
  const all = useMemo(() => allSemesters(data, realToday), [data, realToday]);
  const semesters: SemesterSeries[] = all;
  const counted = semesters.filter((s) => s.percent !== null);
  const attended = counted.reduce((n, s) => n + s.attended, 0);
  const held = counted.reduce((n, s) => n + s.held, 0);
  const overall = held ? (100 * attended) / held : null;
  const finished = counted.filter((s) => !s.current);
  const bestSem = [...finished].sort((a, b) => b.percent! - a.percent!)[0];
  const worstSem = [...finished].sort((a, b) => a.percent! - b.percent!)[0];
  const met = finished.filter((s) => s.percent! >= idealFor(setting, s.minPercent)).length;
  const from = semesters[0]?.start ?? addDays(realToday, -365);
  const lastEnd = semesters.reduce<IsoDate>((m, s) => (s.end > m ? s.end : m), realToday);
  const to = lastEnd;
  const trendWord = (() => {
    const pcts = counted.map((s) => s.percent!);
    if (pcts.length < 2) return null;
    const diff = pcts.at(-1)! - pcts.at(-2)!;
    return diff >= 1 ? `up ${Math.round(diff)}% from the one before 📈` : diff <= -1 ? `down ${Math.round(-diff)}% from the one before` : 'about the same as the one before';
  })();

  if (semesters.length === 0) {
    return (
      <Link href="/attendance/semesters" className="block rounded-[24px] border-2 border-dashed border-ink/15 p-8 text-center hover:border-indigo">
        <p className="text-4xl animate-bob">🗓️</p>
        <p className="mt-2 font-bold">No semesters in this range yet</p>
        <p className="text-xs text-mute">Add your past semesters in My semesters and they show up here.</p>
      </Link>
    );
  }

  const bunty =
    counted.length < 2
      ? 'Only one semester so far. Finish this one, or add your old ones in My semesters, and your journey shows up here.'
      : `Overall ${floorPct(overall)} across ${counted.length} semesters${trendWord ? `, and ${counted.at(-1)!.current ? 'this semester' : 'your latest one'} is ${trendWord}` : ''}.`;

  return (
    <>
      <section style={{ '--i': 3 } as React.CSSProperties} className="grid grid-cols-2 gap-2.5">
        <Stat label="Semesters" value={String(counted.length)} sub={`${held.toLocaleString('en-IN')} classes tracked`} />
        <Stat label={`Met your ideal`} value={finished.length ? `${met} of ${finished.length}` : '—'} sub="finished semesters" accent />
        <Stat label="Best semester" value={bestSem ? floorPct(bestSem.percent) : '—'} sub={bestSem?.name ?? 'none finished yet'} />
        <Stat label="Toughest" value={worstSem ? floorPct(worstSem.percent) : '—'} sub={worstSem?.name ?? 'none finished yet'} warn={worstSem !== undefined && worstSem.percent! < worstSem.minPercent} />
      </section>

      <Bunty i={4} text={bunty} />

      <SemesterReport data={data} realToday={realToday} semesters={semesters} />

        <>
          <ChartCard
            i={6}
            title="Every semester"
            legend={
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-mute">
                <span className="flex items-center gap-1.5">
                  <LegendStroke color="#5b3df5" />
                  This semester
                </span>
                <span className="flex items-center gap-1.5">
                  <LegendStroke color="#0b0b0b" opacity={0.7} />
                  Past semesters
                </span>
                {semesters.some((s) => s.handEntered) && (
                  <span className="flex items-center gap-1.5">
                    <LegendStroke color="#0b0b0b" dash="2 3" opacity={0.7} />
                    Typed in (final only)
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <LegendStroke color="#e5484d" />
                  Min {minimum}%
                </span>
                {ideal !== minimum && (
                  <span className="flex items-center gap-1.5">
                    <LegendStroke color="#0b0b0b" dash="4 3" />
                    {idealName(setting)} {ideal}%
                  </span>
                )}
              </div>
            }
          >
            <SemesterTimeline semesters={semesters} from={from} to={to} today={realToday} minimum={minimum} ideal={ideal} idealLabel={idealName(setting)} />
          </ChartCard>

          <ChartCard i={7} title="Semester by semester" legend={<p className="text-[11px] text-mute">Red tick = that semester’s minimum · dashed = your ideal · tap a bar to open that semester</p>}>
            <SemesterBars
              semesters={semesters}
              ideal={(min) => idealFor(setting, min)}
              onPick={(id) => {
                const s = semesters.find((x) => x.id === id);
                if (!s || s.handEntered) return;
                if (s.current) onOpenCurrent();
                else router.push(`/attendance/graph?sem=${id}`);
              }}
            />
          </ChartCard>
        </>
    </>
  );
}

/**
 * All semesters as a report (ADR 0043): pick any semester and see its numbers, every subject
 * and its attendance sheet. Typed-in semesters only have their totals.
 */
export function SemesterReport({ data, realToday, semesters }: { data: AppData; realToday: IsoDate; semesters: readonly SemesterSeries[] }) {
  const list = [...semesters].reverse();
  const [id, setId] = useState(list[0]?.id ?? '');
  const sem = list.find((s) => s.id === id) ?? list[0];
  const past = data.history.find((p) => p.id === sem?.id) ?? null;
  const view = sem?.current ? data : past ? pastAsData(past) : null;
  const asOf = sem?.current ? realToday : past ? addDays(past.end, 1) : realToday;
  const model = useMemo(() => (view ? buildModel(view, asOf) : null), [view, asOf]);
  if (!sem) return null;
  const totals = model?.ready && view ? semesterTotals(view, model.sessions, sem.current ? realToday : past!.end) : null;
  const sum = totals ? Object.values(totals).reduce((a, r) => ({ went: a.went + r.went, held: a.held + r.held, bunked: a.bunked + r.bunked, leave: a.leave + r.leave, off: a.off + r.off }), { went: 0, held: 0, bunked: 0, leave: 0, off: 0 }) : null;

  return (
    <section style={{ '--i': 5 } as React.CSSProperties} className="space-y-3 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <div>
        <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Report</p>
        <h2 className="text-lg font-black uppercase [font-stretch:120%]">Pick a semester</h2>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === sem.id}
            onClick={() => setId(s.id)}
            className={`rounded-full px-3.5 py-2 text-xs font-black transition-all duration-300 active:scale-95 ${s.id === sem.id ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
          >
            {s.name}
            {s.current ? ' · now' : ''}
          </button>
        ))}
      </div>

      <div key={sem.id} className="space-y-3 animate-rise">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Overall" value={floorPct(sem.percent)} sub={sem.current ? 'so far' : 'final'} warn={sem.percent !== null && sem.percent < sem.minPercent} />
          <Stat label="Went" value={`${sem.attended}`} sub={`of ${sem.held} classes`} />
          <Stat label="Bunked" value={sum ? String(sum.bunked) : sem.held ? String(sem.held - sem.attended) : '—'} sub={sum ? `${sum.leave} leave · ${sum.off} no class` : 'classes missed'} />
          <Stat label="Minimum" value={`${sem.minPercent}%`} sub={sem.percent === null ? '—' : sem.percent >= sem.minPercent ? 'cleared ✓' : 'below ⚠'} accent />
        </div>

        {model?.ready && view && totals ? (
          <>
            <ul className="divide-y divide-line rounded-[18px] bg-white/60 px-3">
              {view.subjects.map((s) => {
                const r = totals[s.id];
                const p = r && r.held ? (100 * r.went) / r.held : null;
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                    <span className="min-w-0 flex-1 leading-tight font-bold">{s.name}</span>
                    <span className="text-xs text-mute tabular-nums">
                      {r ? `${r.went}/${r.held} · ${r.bunked} bunked` : 'nothing marked'}
                    </span>
                    <span className={`w-12 text-right font-black tabular-nums ${p !== null && p < subjectMin(view, s) ? 'text-must' : ''}`}>{floorPct(p)}</span>
                  </li>
                );
              })}
            </ul>
            <AttendanceSheet
              key={sem.id}
              view={view}
              sessions={model.sessions}
              today={sem.current ? realToday : past!.end}
              start={model.rules!.semesterStart}
              end={model.rules!.lastTeachingDay}
              initialMode="semester"
              name={sem.name}
            />
          </>
        ) : (
          <p className="rounded-[18px] bg-white/60 p-4 text-sm text-mute">
            This semester was typed in as totals only, so there&apos;s no day-by-day sheet for it.
          </p>
        )}
      </div>
    </section>
  );
}
