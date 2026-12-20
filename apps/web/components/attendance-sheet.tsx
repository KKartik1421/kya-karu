'use client';

/**
 * The attendance sheet (ADR 0042): like the register the teacher keeps, but yours.
 * Rows are subjects, columns are days. Each cell says what happened (✓ went, ✗ bunked,
 * 1/2 when you went to one of two), and the edges add it up per subject and per day.
 */
import { useMemo, useRef, useState } from 'react';
import { sessionKey, type ExcusedPolicy } from '@kyakaru/core/attendance';
import { WEEKDAY_NAMES, addDays, weekdayOf, type IsoDate, type PlannedSession } from '@kyakaru/core/calendar';
import { Segmented } from '@/components/ui';
import type { AppData } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type Mark = 'attended' | 'missed' | 'cancelled' | 'excused';

interface Cell {
  went: number;
  held: number;
  marks: Mark[];
  unmarked: number;
  upcoming: number;
  /** Bunty's suggestion vs what happened, for classes that had one. */
  saved: number;
  against: number;
}

/** What a mark counts as, with the college's leave rule. */
function counts(mark: Mark, excused: ExcusedPolicy, weight: number): { went: number; held: number } {
  const status = mark === 'excused' ? (excused === 'excluded' ? 'cancelled' : excused) : mark;
  if (status === 'attended') return { went: weight, held: weight };
  if (status === 'missed') return { went: 0, held: weight };
  return { went: 0, held: 0 };
}

const pct = (went: number, held: number) => (held ? `${Math.floor((100 * went) / held)}%` : '—');

type Mode = 'week' | 'month' | 'semester';

/** Each subject's totals over the semester up to `asOf`: for reports (ADR 0043). */
export function semesterTotals(view: AppData, sessions: readonly PlannedSession[], asOf: IsoDate) {
  const excused = view.semester?.excused ?? 'excluded';
  const by: Record<string, { went: number; held: number; bunked: number; leave: number; off: number }> = {};
  for (const s of sessions) {
    if (s.date > asOf) continue;
    const mark = view.marks[sessionKey(s.date, s.slotId)] as Mark | undefined;
    if (!mark) continue;
    const r = (by[s.subjectId] ??= { went: 0, held: 0, bunked: 0, leave: 0, off: 0 });
    const c = counts(mark, excused, s.weight);
    r.went += c.went;
    r.held += c.held;
    if (mark === 'missed') r.bunked += s.weight;
    if (mark === 'excused') r.leave += s.weight;
    if (mark === 'cancelled') r.off += s.weight;
  }
  return by;
}

export function AttendanceSheet({
  view,
  sessions,
  today,
  start,
  end,
  initialMode = 'week',
  name = 'attendance',
}: {
  view: AppData;
  sessions: readonly PlannedSession[];
  today: IsoDate;
  start: IsoDate;
  end: IsoDate;
  initialMode?: Mode;
  /** Used in the saved file's name. */
  name?: string;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const anchorDefault = today < start ? start : today > end ? end : today;
  const [anchor, setAnchor] = useState<IsoDate>(anchorDefault);
  const excused = view.semester?.excused ?? 'excluded';

  const monday = addDays(anchor, -((weekdayOf(anchor) + 6) % 7));
  const [from, to] =
    mode === 'semester'
      ? [start, end]
      : mode === 'week'
      ? [monday, addDays(monday, 6)]
      : [`${anchor.slice(0, 7)}-01`, addDays(`${anchor.slice(0, 7)}-01`, new Date(Date.UTC(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)), 0)).getUTCDate() - 1)];
  const days: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  // Semester view: one column per week (Monday), each cell that week's count.
  const columns: IsoDate[] = mode === 'semester' ? [...new Set(days.map((d) => addDays(d, -((weekdayOf(d) + 6) % 7))))] : days;
  const colOf = (d: IsoDate) => (mode === 'semester' ? addDays(d, -((weekdayOf(d) + 6) % 7)) : d);

  const page = (dir: 1 | -1) => setAnchor(mode === 'week' ? addDays(anchor, 7 * dir) : shiftMonth(anchor, dir));
  const canBack = mode !== 'semester' && from > start;
  const canNext = mode !== 'semester' && to < end;

  const { grid, dayTotals, rangeTotals, tillNow, weekStrip } = useMemo(() => {
    const grid: Record<string, Record<IsoDate, Cell>> = {};
    const dayTotals: Record<IsoDate, { went: number; held: number }> = {};
    const rangeTotals: Record<string, { went: number; held: number }> = {};
    const tillNow: Record<string, { went: number; held: number }> = {};
    for (const s of sessions) {
      const mark = view.marks[sessionKey(s.date, s.slotId)] as Mark | undefined;
      const c = mark ? counts(mark, excused, s.weight) : { went: 0, held: 0 };
      if (s.date <= today) {
        const t = (tillNow[s.subjectId] ??= { went: 0, held: 0 });
        t.went += c.went;
        t.held += c.held;
      }
      if (s.date < from || s.date > to) continue;
      const cell = ((grid[s.subjectId] ??= {})[colOf(s.date)] ??= { went: 0, held: 0, marks: [], unmarked: 0, upcoming: 0, saved: 0, against: 0 });
      if (mark) {
        cell.went += c.went;
        cell.held += c.held;
        cell.marks.push(mark);
        const advice = view.advice?.[sessionKey(s.date, s.slotId)];
        if (advice === 'can-skip' && mark === 'attended') cell.saved++;
        if (advice === 'must-go' && mark === 'missed') cell.against++;
      } else if (s.date > today) cell.upcoming++;
      else cell.unmarked++;
      const d = (dayTotals[colOf(s.date)] ??= { went: 0, held: 0 });
      d.went += c.went;
      d.held += c.held;
      const r = (rangeTotals[s.subjectId] ??= { went: 0, held: 0 });
      r.went += c.went;
      r.held += c.held;
    }
    // Month view: each week's total, so a bad week stands out.
    const weekStrip: { from: IsoDate; went: number; held: number }[] = [];
    for (const d of mode === 'semester' ? [] : days) {
      const wk = addDays(d, -((weekdayOf(d) + 6) % 7));
      let w = weekStrip.find((x) => x.from === wk);
      if (!w) weekStrip.push((w = { from: wk, went: 0, held: 0 }));
      w.went += dayTotals[d]?.went ?? 0;
      w.held += dayTotals[d]?.held ?? 0;
    }
    return { grid, dayTotals, rangeTotals, tillNow, weekStrip };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, view.marks, view.advice, excused, from, to, today, mode]);

  const subjects = view.subjects.filter((s) => grid[s.id] || tillNow[s.id]);
  const total = Object.values(rangeTotals).reduce((a, r) => ({ went: a.went + r.went, held: a.held + r.held }), { went: 0, held: 0 });
  const title = mode === 'semester' ? `Whole semester · ${columns.length} weeks` : mode === 'week' ? `${Number(from.slice(8, 10))} ${MONTHS[Number(from.slice(5, 7)) - 1]} – ${Number(to.slice(8, 10))} ${MONTHS[Number(to.slice(5, 7)) - 1]}` : `${MONTHS_LONG[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}`;
  const cellW = mode === 'week' ? 'min-w-[40px]' : 'min-w-[34px]';

  // Save what's on screen as a spreadsheet file (opens in Excel / Google Sheets).
  const save = () => {
    const head = ['Subject', ...columns.map((c) => (mode === 'semester' ? `Week of ${c}` : c)), mode === 'week' ? 'This week' : mode === 'month' ? 'This month' : 'Semester', 'Till now %'];
    const cellText = (c: Cell | undefined) => (!c ? '' : c.held ? `${c.went}/${c.held}` : c.marks.includes('excused') ? 'Leave' : c.marks.length ? 'No class' : c.upcoming ? 'Upcoming' : c.unmarked ? 'Not marked' : '');
    const lines = [
      head,
      ...subjects.map((s) => [s.name, ...columns.map((c) => cellText(grid[s.id]?.[c])), rangeTotals[s.id] ? `${rangeTotals[s.id]!.went}/${rangeTotals[s.id]!.held}` : '', tillNow[s.id] ? pct(tillNow[s.id]!.went, tillNow[s.id]!.held) : '']),
      ['That day', ...columns.map((c) => (dayTotals[c]?.held ? `${dayTotals[c]!.went}/${dayTotals[c]!.held}` : '')), total.held ? `${total.went}/${total.held}` : '', pct(total.went, total.held)],
    ];
    const csv = '\uFEFF' + lines.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kyakaru-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${mode}-${from}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Earlier" disabled={!canBack} onClick={() => page(-1)} className="grid size-9 place-items-center rounded-full bg-white/70 font-black transition-transform hover:-translate-x-0.5 disabled:opacity-30">
            ‹
          </button>
          <p key={title} className="min-w-[8.5rem] text-center text-sm font-black uppercase [font-stretch:110%] animate-rise">{title}</p>
          <button type="button" aria-label="Later" disabled={!canNext} onClick={() => page(1)} className="grid size-9 place-items-center rounded-full bg-white/70 font-black transition-transform hover:translate-x-0.5 disabled:opacity-30">
            ›
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-52">
            <Segmented
              label="Sheet range"
              size="sm"
              value={mode}
              options={[
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
                { value: 'semester', label: 'Sem' },
              ]}
              onChange={setMode}
            />
          </div>
          <button
            type="button"
            onClick={save}
            title="Save this sheet as a spreadsheet (Excel / Google Sheets)"
            className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[11px] font-black tracking-wider text-white uppercase transition-transform duration-300 hover:-translate-y-0.5 active:scale-95"
          >
            <span className="transition-transform duration-300 group-hover:translate-y-0.5">⬇</span> Save
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className="-mx-4 cursor-grab overflow-x-auto px-4 pb-2 [scrollbar-color:var(--color-ink)_transparent] [scrollbar-width:thin] active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || !scroller.current) return;
          drag.current = { x: e.clientX, left: scroller.current.scrollLeft };
        }}
        onPointerMove={(e) => {
          if (drag.current && scroller.current) scroller.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        <table className="w-full border-separate border-spacing-[3px] text-center text-xs" aria-label={`Attendance sheet, ${title}`}>
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-bone-2 shadow-[-16px_0_0_var(--color-bone-2)] pr-2 text-left text-[9px] font-bold tracking-[.2em] text-mute uppercase">Subject</th>
              {columns.map((d) => {
                const here = mode === 'semester' ? d <= today && today <= addDays(d, 6) : d === today;
                return (
                  <th key={d} className={`${cellW} pb-1 font-bold ${here ? 'text-indigo' : 'text-mute'}`}>
                    <span className="block text-[9px] uppercase">{mode === 'semester' ? MONTHS[Number(d.slice(5, 7)) - 1] : WEEKDAY_NAMES[weekdayOf(d)].slice(0, mode === 'week' ? 3 : 1)}</span>
                    <span className="text-[11px] tabular-nums">{Number(d.slice(8, 10))}</span>
                  </th>
                );
              })}
              <th className="min-w-[52px] pl-1 text-[9px] font-bold tracking-[.12em] text-mute uppercase">{mode === 'week' ? 'Week' : mode === 'month' ? 'Month' : 'Sem'}</th>
              <th className="min-w-[64px] text-[9px] font-bold tracking-[.12em] text-mute uppercase">Till now</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s, i) => {
              const r = rangeTotals[s.id];
              const t = tillNow[s.id];
              return (
                <tr key={s.id} style={{ animationDelay: `${i * 40}ms` }} className="animate-rise">
                  <th scope="row" className="sticky left-0 z-10 bg-bone-2 shadow-[-16px_0_0_var(--color-bone-2)] pr-2 text-left">
                    <span className="flex items-center gap-1.5 text-[11px] font-black">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
                      <span className="max-w-[92px] truncate">{s.code || s.name}</span>
                    </span>
                  </th>
                  {columns.map((d) => (
                    <td key={d} className="p-0">
                      <SheetCell cell={grid[s.id]?.[d]} today={mode === 'semester' ? d <= today && today <= addDays(d, 6) : d === today} counts={mode === 'semester'} />
                    </td>
                  ))}
                  <td className="pl-1 text-[11px] font-bold tabular-nums">{r && r.held ? `${r.went}/${r.held}` : '—'}</td>
                  <td className="text-[11px] tabular-nums">
                    <span className="font-black">{t ? pct(t.went, t.held) : '—'}</span>
                    {t && t.held > 0 && <span className="block text-[9px] text-mute">{t.went}/{t.held}</span>}
                  </td>
                </tr>
              );
            })}
            <tr>
              <th scope="row" className="sticky left-0 z-10 bg-bone-2 shadow-[-16px_0_0_var(--color-bone-2)] pt-1 pr-2 text-left text-[9px] font-bold tracking-[.2em] text-mute uppercase">
                {mode === 'semester' ? 'That week' : 'That day'}
              </th>
              {columns.map((d) => {
                const t = dayTotals[d];
                return (
                  <td key={d} className={`pt-1 text-[10px] font-black tabular-nums ${t && t.held && t.went < t.held ? 'text-must' : 'text-ink'}`} title={t ? `Went to ${t.went} of ${t.held}` : undefined}>
                    {t && t.held ? `${t.went}/${t.held}` : ''}
                  </td>
                );
              })}
              <td className="pt-1 pl-1 text-[11px] font-black tabular-nums">{total.held ? `${total.went}/${total.held}` : '—'}</td>
              <td className="pt-1 text-[11px] font-black text-indigo tabular-nums">{pct(total.went, total.held)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {mode === 'month' && (
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {weekStrip.map((w, i) => (
            <div key={w.from} className="shrink-0 rounded-2xl bg-white/70 px-3 py-2 text-center">
              <p className="text-[9px] font-bold tracking-wider text-mute uppercase">Week {i + 1}</p>
              <p className="text-sm font-black tabular-nums">{pct(w.went, w.held)}</p>
              <p className="text-[10px] text-mute tabular-nums">{w.held ? `${w.went}/${w.held}` : 'no classes'}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-mute">
        <span><b className="text-skip">✓</b> went</span>
        <span><b className="text-must">✗</b> bunked</span>
        <span><b className="text-[#a86a00]">1/2</b> went to some</span>
        <span>⊘ no class</span>
        <span><b className="text-indigo">✚</b> leave</span>
        <span>? not marked</span>
        <span><span className="inline-block size-1.5 rounded-full bg-indigo align-middle" /> went when Bunty said skip</span>
        <span><span className="inline-block size-1.5 rounded-full bg-must align-middle" /> bunked a must-go</span>
      </div>
    </div>
  );
}

function SheetCell({ cell, today, counts: asCounts = false }: { cell: Cell | undefined; today: boolean; /** Always show "went/held" (semester view, a week per cell). */ counts?: boolean }) {
  const base = `relative grid h-9 place-items-center rounded-lg text-[11px] font-black tabular-nums transition-transform duration-200 hover:scale-110 ${today ? 'ring-2 ring-ink/70' : ''}`;
  if (!cell) return <span className={`${base} text-ink/10`}>·</span>;
  const marked = cell.marks.length;
  const allOff = marked > 0 && cell.held === 0 && cell.unmarked === 0 && cell.upcoming === 0;
  let cls = 'bg-ink/5 text-mute';
  let text = '?';
  let title = 'Not marked yet';
  if (cell.upcoming > 0 && marked === 0) {
    cls = 'border border-dashed border-ink/15 text-ink/25';
    text = '○';
    title = `${cell.upcoming} class${cell.upcoming === 1 ? '' : 'es'} coming up`;
  } else if (allOff) {
    const leave = cell.marks.includes('excused');
    cls = leave ? 'bg-indigo/15 text-indigo' : 'bg-ink/8 text-mute';
    text = leave ? '✚' : '⊘';
    title = leave ? 'Leave' : 'No class';
  } else if (cell.held > 0 && cell.unmarked === 0) {
    const sessions = asCounts ? 2 : cell.marks.length;
    if (cell.went === cell.held) {
      cls = 'bg-skip text-white';
      text = sessions > 1 ? `${cell.went}/${cell.held}` : '✓';
      title = `Went · ${cell.went}/${cell.held}`;
    } else if (cell.went === 0) {
      cls = 'bg-must text-white';
      text = sessions > 1 ? `0/${cell.held}` : '✗';
      title = `Bunked · 0/${cell.held}`;
    } else {
      cls = 'bg-call/30 text-[#7a4d00]';
      text = `${cell.went}/${cell.held}`;
      title = `Went to ${cell.went} of ${cell.held}`;
    }
  } else if (cell.unmarked > 0) {
    cls = 'border border-ink/20 text-ink/50';
    text = '?';
    title = `${cell.unmarked} not marked`;
  }
  return (
    <span className={`${base} ${cls}`} title={title}>
      {text}
      {cell.saved > 0 && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-indigo ring-2 ring-bone-2" title="Went when Bunty said you could skip: bunk saved" />}
      {cell.against > 0 && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-must ring-2 ring-bone-2" title="Bunked when Bunty said must go" />}
    </span>
  );
}

function shiftMonth(d: IsoDate, by: number): IsoDate {
  const x = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1 + by, 1));
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-01`;
}
