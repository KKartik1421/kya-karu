'use client';

/**
 * The exam timetable, shown in Timetable (ADR 0049). Read-only: exam dates are set in one place,
 * Dates & target. Each paper on its own row when the date sheet is in; otherwise the rough window,
 * or Bunty's guess from seniors' sheets.
 */
import Link from 'next/link';
import { WEEKDAY_NAMES, compareDates, weekdayOf, type IsoDate } from '@kyakaru/core/calendar';
import { buntyGuess } from '@/components/exams-card';
import { EXAM_TYPE, examLabel, examList, type ExamItem } from '@/lib/exams';
import { localToday } from '@/lib/model';
import type { AppData } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const range = (a: IsoDate, b: IsoDate) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);

/** Every exam you set, in date order, plus a "not set" row for mid-sems and end-sems. */
function rows(data: AppData): { kind: ExamItem['kind']; e: ExamItem | null; title: string; emoji: string }[] {
  const list = examList(data);
  const out: { kind: ExamItem['kind']; e: ExamItem | null; title: string; emoji: string }[] = list.map((e) => ({ kind: e.kind, e, title: examLabel(e, list), emoji: EXAM_TYPE[e.kind].emoji }));
  for (const k of ['mid', 'end'] as const) if (!list.some((x) => x.kind === k)) out.push({ kind: k, e: null, title: EXAM_TYPE[k].label, emoji: EXAM_TYPE[k].emoji });
  return out;
}

export function ExamTimetable({ data }: { data: AppData }) {
  const today = localToday();
  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">
        Your exam timetables. To change a date, go to{' '}
        <Link href="/attendance/setup/semester#exams" className="font-bold text-indigo underline-offset-2 hover:underline">
          Dates &amp; target
        </Link>
        . Classes don&apos;t count on exam days.
      </p>
      {rows(data).map(({ kind, e, title, emoji }, i) => {
        const g = e ? null : kind === 'mid' || kind === 'end' ? buntyGuess(data, kind) : null;
        const papers = e?.papers?.length ? [...e.papers].sort((a, b) => compareDates(a.date, b.date)) : null;
        return (
          <section key={e?.id ?? kind} style={{ animationDelay: `${i * 80}ms` }} className="animate-rise rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-black uppercase [font-stretch:115%]">
                  {emoji} {title}
                </p>
                <p className="text-xs text-mute">
                  {e
                    ? papers
                      ? `Date sheet · ${papers.length} paper${papers.length === 1 ? '' : 's'}`
                      : `${e.roughStart ? 'Rough guess' : 'Start to end'} · ${range(e.from, e.to)}${e.paperCount ? ` · ${e.paperCount} paper${e.paperCount === 1 ? '' : 's'}` : ''}`
                    : g
                      ? `Not set · Bunty guesses ${range(g.start.from, g.end.to)}`
                      : 'Not set yet'}
                </p>
              </div>
              <Link
                href="/attendance/setup/semester#exams"
                className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-300 hover:-translate-y-0.5"
              >
                {e ? 'Change' : 'Set dates'}
              </Link>
            </div>
            {papers && (
              <ol className="mt-3 divide-y divide-line rounded-[18px] bg-white/60 px-3">
                {papers.map((p, j) => {
                  const done = p.date < today;
                  return (
                    <li key={`${p.date}-${j}`} className={`flex items-center gap-3 py-2.5 text-sm ${done ? 'opacity-50' : ''}`}>
                      <span className="w-20 shrink-0 text-xs font-bold text-mute tabular-nums">
                        {WEEKDAY_NAMES[weekdayOf(p.date)]!.slice(0, 3)}, {short(p.date)}
                      </span>
                      <span className="min-w-0 flex-1 font-black [overflow-wrap:anywhere]">{p.subject}</span>
                      {p.date === today && <span className="rounded-full bg-indigo px-2 py-0.5 text-[9px] font-black text-white uppercase">Today</span>}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}
