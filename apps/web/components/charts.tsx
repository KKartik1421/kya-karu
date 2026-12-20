'use client';

/**
 * Hand-built SVG charts for the semester graph, following the dataviz method:
 * one y-axis (percent), 2px lines, rounded bar ends on the baseline, recessive
 * grid, a crosshair tooltip on lines and per-bar tooltips on bars, direct labels
 * for the reference lines. Text uses ink tokens, never series colours.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toDayNumber, fromDayNumber, type IsoDate } from '@kyakaru/core/calendar';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDay = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const pct = (v: number) => `${Math.floor(v)}%`;

const INK = '#0b0b0b';
const MUTE = '#77736d';
const GRID = 'rgb(11 11 11 / 0.08)';
const MUST = '#e5484d';
const INDIGO = '#5b3df5';

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** A y-domain in whole tens that shows the data and every reference line. */
export function yDomain(values: readonly number[]): [number, number] {
  const lo = Math.min(...values);
  return [Math.max(0, Math.floor((lo - 8) / 10) * 10), 100];
}

/**
 * Tooltip beside the crosshair, never on top of the data: it sits on the far side of
 * the crosshair from the plot's centre, in whichever half the marked point isn't.
 */
function Tooltip({ x, y, width, height, children }: { x: number; y: number; width: number; height: number; children: ReactNode }) {
  const left = x > width / 2 ? Math.max(0, x - 162) : Math.min(x + 12, Math.max(0, width - 150));
  const pointHigh = y < height / 2;
  return (
    <div
      className="pointer-events-none absolute z-10 w-[150px] rounded-2xl bg-ink px-3 py-2 text-white shadow-[0_12px_30px_rgb(11_11_11/0.25)] animate-pop"
      style={pointHigh ? { left, bottom: 30 } : { left, top: 8 }}
    >
      {children}
    </div>
  );
}

function TipRow({ color, dashed, value, label }: { color: string; dashed?: boolean; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <svg width="14" height="4" aria-hidden>
        <line x1="0" y1="2" x2="14" y2="2" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '3 2' : undefined} strokeLinecap="round" />
      </svg>
      <b className="tabular-nums">{value}</b>
      <span className="text-white/60">{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ attendance over time */

export interface LinePoint {
  readonly date: IsoDate;
  readonly percent: number;
}

/** The four lines the trend chart can show (ADR 0045). */
export interface TrendLines {
  readonly you: boolean;
  readonly pace: boolean;
  readonly bunty: boolean;
  readonly best: boolean;
}

/** Bunty's own colour, for his plan line. */
const BUNTY = '#f0601f';

export function TrendChart({
  points,
  from,
  to,
  today,
  minimum,
  ideal,
  idealLabel,
  projection,
  best,
  idealPace = null,
  show = { you: true, pace: true, bunty: true, best: true },
}: {
  points: readonly LinePoint[];
  from: IsoDate;
  to: IsoDate;
  today: IsoDate;
  minimum: number;
  ideal: number;
  idealLabel: string;
  /** End-of-range % if the student keeps their current rate. */
  projection: number | null;
  /** End-of-range % if they attend everything from now. */
  best: number | null;
  /** End-of-range % on Bunty's plan: the pace that lands on your target (ADR 0042, 0045). */
  idealPace?: number | null;
  /** Which of the four lines to draw (ADR 0045). */
  show?: TrendLines;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const pad = { l: 34, r: 12, t: 14, b: 26 };
  const d0 = toDayNumber(from);
  const d1 = Math.max(toDayNumber(to), d0 + 1);
  const shown = points.filter((p) => p.date >= from && p.date <= to);
  const last = points.filter((p) => p.date <= to).at(-1);
  const fut = [show.pace ? projection : null, show.bunty ? idealPace : null, show.best ? best : null].filter((v): v is number => v !== null);
  const [y0, y1] = yDomain([...(show.you ? shown.map((p) => p.percent) : []), ...(last ? [last.percent] : []), ...fut]);
  const x = (d: IsoDate) => pad.l + ((toDayNumber(d) - d0) / (d1 - d0)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (height - pad.t - pad.b);

  const todayIn = today >= from && today <= to;
  const anchor = last && todayIn ? last : null;
  const line = shown.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.percent).toFixed(1)}`).join('');
  const area = shown.length > 1 ? `${line}L${x(shown.at(-1)!.date)},${y(y0)}L${x(shown[0]!.date)},${y(y0)}Z` : '';

  // Month (or week) ticks.
  const ticks: IsoDate[] = [];
  const span = d1 - d0;
  for (let d = d0; d <= d1; d++) {
    const iso = fromDayNumber(d);
    if (span > 60 ? iso.endsWith('-01') : (d - d0) % 7 === 0) ticks.push(iso);
  }

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (shown.length === 0) return;
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best = 0;
    shown.forEach((p, i) => {
      if (Math.abs(x(p.date) - px) < Math.abs(x(shown[best]!.date) - px)) best = i;
    });
    setHover(best);
  };
  const h = hover !== null ? shown[hover] : undefined;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Attendance over time. Now ${last ? pct(last.percent) : 'no data'}${idealPace !== null ? `, Bunty's plan ends at ${Math.floor(idealPace)}%` : ''}${projection !== null ? `, at this pace ${Math.floor(projection)}%` : ''}.`}>
          <defs>
            <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={INDIGO} stopOpacity="0.22" />
              <stop offset="1" stopColor={INDIGO} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[y0, (y0 + y1) / 2, y1].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="600">
                {Math.round(v)}
              </text>
            </g>
          ))}
          {ticks.map((t) => (
            <text key={t} x={x(t)} y={height - 8} textAnchor="middle" fontSize="10" fill={MUTE} fontWeight="700">
              {span > 60 ? MONTHS[Number(t.slice(5, 7)) - 1] : fmtDay(t)}
            </text>
          ))}

          {todayIn && <line x1={x(today)} x2={x(today)} y1={pad.t} y2={height - pad.b} stroke={GRID} strokeWidth="1.5" />}

          {show.you && area && <path d={area} fill="url(#trend-fill)" className="animate-[fadeIn_1.2s_ease-out]" />}
          {show.you && line && (
            <path
              d={line}
              fill="none"
              stroke={INDIGO}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              className="animate-[draw_1.4s_cubic-bezier(.16,1,.3,1)_both]"
            />
          )}

          {/* From today to the end: at this pace, Bunty's plan, every class. */}
          {anchor && show.best && best !== null && (
            <line x1={x(anchor.date)} y1={y(anchor.percent)} x2={x(to)} y2={y(best)} stroke={INK} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="2 4" strokeLinecap="round" className="animate-[fadeIn_.6s_ease_both]" />
          )}
          {anchor && show.pace && projection !== null && (
            <line x1={x(anchor.date)} y1={y(anchor.percent)} x2={x(to)} y2={y(projection)} stroke={INDIGO} strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" className="animate-[fadeIn_.6s_ease_both]" />
          )}
          {anchor && show.bunty && idealPace !== null && (
            <line x1={x(anchor.date)} y1={y(anchor.percent)} x2={x(to)} y2={y(idealPace)} stroke={BUNTY} strokeWidth="2.5" strokeDasharray="8 4" strokeLinecap="round" className="animate-[fadeIn_.6s_ease_both]" />
          )}
          {/* End labels, pushed apart so they never overlap. */}
          {anchor &&
            (() => {
              const labels = [
                show.pace && projection !== null && { v: projection, c: INDIGO },
                show.bunty && idealPace !== null && { v: idealPace, c: BUNTY },
                show.best && best !== null && { v: best, c: INK },
              ]
                .filter((e): e is { v: number; c: string } => !!e)
                .map((e) => ({ ...e, py: y(e.v) - 6 }))
                .sort((a, b) => a.py - b.py);
              for (let i = 1; i < labels.length; i++) if (labels[i]!.py - labels[i - 1]!.py < 12) labels[i]!.py = labels[i - 1]!.py + 12;
              return labels.map((e) => (
                <g key={e.c}>
                  <circle cx={x(to) - 3} cy={y(e.v)} r="3" fill={e.c} />
                  <text x={x(to) - 9} y={e.py} textAnchor="end" fontSize="10" fontWeight="800" fill={INK} stroke="#f4f3f1" strokeWidth="3" paintOrder="stroke" strokeLinejoin="round">
                    {Math.floor(e.v)}%
                  </text>
                </g>
              ));
            })()}
          {anchor && (
            <>
              <circle cx={x(anchor.date)} cy={y(anchor.percent)} r="9" fill={INDIGO} opacity="0.18" className="animate-ping origin-center [transform-box:fill-box]" />
              <circle cx={x(anchor.date)} cy={y(anchor.percent)} r="5" fill={INDIGO} stroke="#f4f3f1" strokeWidth="2" />
            </>
          )}

          {h && (
            <>
              <line x1={x(h.date)} x2={x(h.date)} y1={pad.t} y2={height - pad.b} stroke={INK} strokeOpacity="0.4" />
              <circle cx={x(h.date)} cy={y(h.percent)} r="5" fill={INDIGO} stroke="#f4f3f1" strokeWidth="2" />
            </>
          )}
          <rect x={pad.l} y={0} width={Math.max(0, width - pad.l - pad.r)} height={height} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} />
        </svg>
      )}
      {h && width > 0 && (
        <Tooltip x={x(h.date)} y={y(h.percent)} width={width} height={height}>
          <p className="mb-1 text-[10px] font-bold tracking-[.2em] text-white/60 uppercase">{fmtDay(h.date)}</p>
          <TipRow color={INDIGO} value={pct(h.percent)} label="you" />

        </Tooltip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ week by week */

export interface WeekBar {
  readonly weekStart: IsoDate;
  readonly rate: number | null;
  readonly attended: number;
  readonly held: number;
}

export function WeekBars({ weeks, ideal, minimum, today, needed = null }: { weeks: readonly WeekBar[]; ideal: number; minimum: number; today: IsoDate; /** Rate needed from now to finish at the target: shown as ghost bars on weeks still to come. */ needed?: number | null }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 170;
  const pad = { l: 34, r: 8, t: 12, b: 24 };
  const n = Math.max(1, weeks.length);
  const slot = (width - pad.l - pad.r) / n;
  const barW = Math.max(3, Math.min(22, slot - 2));
  const y = (v: number) => pad.t + (1 - v / 100) * (height - pad.t - pad.b);
  const base = y(0);
  const h = hover !== null ? weeks[hover] : undefined;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Attendance rate each week">
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="600">
                {v}
              </text>
            </g>
          ))}
          {weeks.map((w, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const future = w.weekStart > today;
            if (w.rate === null) {
              if (future && needed !== null) {
                const top = y(Math.max(needed, 2));
                return (
                  <rect
                    key={w.weekStart}
                    x={cx - barW / 2 + 0.75}
                    y={top}
                    width={barW - 1.5}
                    height={base - top}
                    rx={Math.min(4, barW / 2)}
                    fill={BUNTY}
                    fillOpacity="0.1"
                    stroke={BUNTY}
                    strokeOpacity="0.7"
                    strokeDasharray="3 3"
                    style={{ transformOrigin: `${cx}px ${base}px`, animationDelay: `${i * 30}ms` }}
                    className="animate-[grow_.7s_cubic-bezier(.16,1,.3,1)_both]"
                  />
                );
              }
              return future ? null : <circle key={w.weekStart} cx={cx} cy={base - 3} r="1.5" fill={MUTE} opacity="0.5" />;
            }
            const top = y(Math.max(w.rate, 2));
            const r = Math.min(4, barW / 2);
            return (
              <g key={w.weekStart}>
                <path
                  d={`M${cx - barW / 2},${base}V${top + r}Q${cx - barW / 2},${top} ${cx - barW / 2 + r},${top}H${cx + barW / 2 - r}Q${cx + barW / 2},${top} ${cx + barW / 2},${top + r}V${base}Z`}
                  fill={w.rate < minimum ? MUST : INDIGO}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  style={{ transformOrigin: `${cx}px ${base}px`, animationDelay: `${i * 30}ms` }}
                  className="animate-[grow_.7s_cubic-bezier(.16,1,.3,1)_both] transition-opacity"
                />
                <rect x={cx - slot / 2} y={pad.t} width={slot} height={base - pad.t} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
          {weeks.length > 0 && (
            <>
              <text x={pad.l} y={height - 6} fontSize="10" fill={MUTE} fontWeight="700">
                {fmtDay(weeks[0]!.weekStart)}
              </text>
              <text x={width - pad.r} y={height - 6} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="700">
                {fmtDay(weeks.at(-1)!.weekStart)}
              </text>
            </>
          )}
        </svg>
      )}
      {h && h.rate !== null && width > 0 && (
        <Tooltip x={pad.l + slot * hover! + slot / 2} y={y(h.rate)} width={width} height={height}>
          <p className="mb-1 text-[10px] font-bold tracking-[.2em] text-white/60 uppercase">Week of {fmtDay(h.weekStart)}</p>
          <p className="text-lg leading-none font-black tabular-nums">{pct(h.rate)}</p>
          <p className="mt-0.5 text-xs text-white/60">
            {h.rate < minimum ? '⚠ below minimum · ' : ''}
            {h.attended} of {h.held} classes
          </p>
        </Tooltip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ every subject */

export interface SubjectBar {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly percent: number | null;
  readonly minimum: number;
  readonly ideal: number;
  /** e.g. "Need 80% of what's left". */
  readonly note: string;
}

export function SubjectBars({ subjects, onPick }: { subjects: readonly SubjectBar[]; onPick: (id: string) => void }) {
  return (
    <ul className="space-y-3">
      {subjects.map((s, i) => {
        const value = s.percent ?? 0;
        const below = s.percent !== null && s.percent < s.minimum;
        return (
          <li key={s.id}>
            <button onClick={() => onPick(s.id)} className="group w-full text-left">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="line-clamp-2 text-sm leading-tight font-bold group-hover:underline">{s.name}</span>
                </span>
                <span className={`shrink-0 text-sm font-black tabular-nums ${below ? 'text-must' : ''}`}>
                  {below && '⚠ '}
                  {s.percent === null ? '—' : pct(s.percent)}
                </span>
              </div>
              <div className="relative mt-1.5 h-3 rounded-full bg-ink/[.07]">
                <div
                  className="absolute inset-y-0 left-0 origin-left rounded-full animate-[growX_.9s_cubic-bezier(.16,1,.3,1)_both]"
                  style={{ width: `${value}%`, background: s.color, animationDelay: `${i * 80}ms` }}
                />
                <span className="absolute -inset-y-1 w-1 rounded bg-[#f0601f]" style={{ left: `${s.ideal}%` }} title={`Bunty's plan: ${s.ideal}%`} />
              </div>
              <p className="mt-1 text-[11px] text-mute">{s.note}</p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ year / all semesters */

export interface SemesterSeries {
  readonly id: string;
  readonly name: string;
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly minPercent: number;
  readonly percent: number | null;
  readonly attended: number;
  readonly held: number;
  readonly points: readonly LinePoint[];
  readonly current: boolean;
  readonly handEntered: boolean;
}

const short = (name: string) => name.replace(/semester/i, 'Sem').replace(/\s+/g, ' ').trim();

/**
 * Every semester on one timeline. Semesters never overlap in time, so this is one
 * series with gaps (the holidays between semesters), not several coloured lines:
 * past semesters in ink, the current one in indigo, each named directly above it.
 */
export function SemesterTimeline({
  semesters,
  from,
  to,
  today,
  minimum,
  ideal,
  idealLabel,
}: {
  semesters: readonly SemesterSeries[];
  from: IsoDate;
  to: IsoDate;
  today: IsoDate;
  minimum: number;
  ideal: number;
  idealLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ sem: number; point: number } | null>(null);
  const height = 230;
  const pad = { l: 34, r: 12, t: 26, b: 26 };
  const d0 = toDayNumber(from);
  const d1 = Math.max(toDayNumber(to), d0 + 1);
  const clip = (d: IsoDate) => (d < from ? from : d > to ? to : d);
  const visible = semesters.filter((s) => s.end >= from && s.start <= to);
  const values = visible.flatMap((s) => (s.points.length ? s.points.map((p) => p.percent) : s.percent !== null ? [s.percent] : []));
  const [y0, y1] = yDomain([minimum, ideal, ...values]);
  const x = (d: IsoDate) => pad.l + ((toDayNumber(clip(d)) - d0) / (d1 - d0)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (height - pad.t - pad.b);

  const ticks: IsoDate[] = [];
  const span = d1 - d0;
  for (let d = d0; d <= d1; d++) {
    const iso = fromDayNumber(d);
    if (iso.endsWith('-01') && (span < 500 || ['01', '07'].includes(iso.slice(5, 7)))) ticks.push(iso);
  }

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best: { sem: number; point: number; dist: number } | null = null;
    visible.forEach((s, si) => {
      const pts = s.points.length ? s.points : s.percent !== null ? [{ date: s.end, percent: s.percent }] : [];
      pts.forEach((p, pi) => {
        if (p.date < from || p.date > to) return;
        const dist = Math.abs(x(p.date) - px);
        if (!best || dist < best.dist) best = { sem: si, point: pi, dist };
      });
    });
    const b = best as { sem: number; point: number; dist: number } | null;
    setHover(b ? { sem: b.sem, point: b.point } : null);
  };
  const hs = hover ? visible[hover.sem] : undefined;
  const hp = hs ? (hs.points.length ? hs.points[hover!.point] : { date: hs.end, percent: hs.percent ?? 0 }) : undefined;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Attendance across ${visible.length} semesters.`}>
          {[y0, (y0 + y1) / 2, y1].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="600">
                {Math.round(v)}
              </text>
            </g>
          ))}
          {ticks.map((t) => (
            <text key={t} x={x(t)} y={height - 8} textAnchor="middle" fontSize="10" fill={MUTE} fontWeight="700">
              {MONTHS[Number(t.slice(5, 7)) - 1]}
              {t.slice(5, 7) === '01' ? ` ’${t.slice(2, 4)}` : ''}
            </text>
          ))}

          {/* Each semester's span, shaded, with its name on top. */}
          {visible.map((s) => (
            <g key={`band-${s.id}`}>
              <rect x={x(s.start)} y={pad.t} width={Math.max(1, x(s.end) - x(s.start))} height={height - pad.t - pad.b} fill={s.current ? INDIGO : INK} opacity={s.current ? 0.06 : 0.035} rx="6" />
              <text x={(x(s.start) + x(s.end)) / 2} y={pad.t - 9} textAnchor="middle" fontSize="10" fontWeight="800" fill={s.current ? INK : MUTE}>
                {short(s.name).toUpperCase()}
              </text>
            </g>
          ))}

          <line x1={pad.l} x2={width - pad.r} y1={y(minimum)} y2={y(minimum)} stroke={MUST} strokeWidth="1.5" />
          <text x={width - pad.r} y={y(minimum) + 13} textAnchor="end" fontSize="10" fontWeight="800" fill={MUST}>
            MIN {minimum}%
          </text>
          {ideal !== minimum && (
            <>
              <line x1={pad.l} x2={width - pad.r} y1={y(ideal)} y2={y(ideal)} stroke={INK} strokeWidth="1.5" strokeDasharray="5 4" />
              <text x={width - pad.r} y={y(ideal) - 5} textAnchor="end" fontSize="10" fontWeight="800" fill={INK}>
                {idealLabel.toUpperCase()} {ideal}%
              </text>
            </>
          )}

          {visible.map((s, i) => {
            const color = s.current ? INDIGO : INK;
            if (!s.points.length) {
              if (s.percent === null) return null;
              // Typed-in semester: only the final number, drawn as a flat dotted line.
              return (
                <line key={s.id} x1={x(s.start)} x2={x(s.end)} y1={y(s.percent)} y2={y(s.percent)} stroke={color} strokeOpacity="0.7" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
              );
            }
            const pts = s.points.filter((p) => p.date >= from && p.date <= to);
            const d = pts.map((p, j) => `${j ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.percent).toFixed(1)}`).join('');
            const last = pts.at(-1);
            return (
              <g key={s.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeOpacity={s.current ? 1 : 0.7}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  style={{ animationDelay: `${i * 180}ms` }}
                  className="animate-[draw_1.2s_cubic-bezier(.16,1,.3,1)_both]"
                />
                {last && s.current && last.date <= today && (
                  <>
                    <circle cx={x(last.date)} cy={y(last.percent)} r="9" fill={INDIGO} opacity="0.18" className="animate-ping origin-center [transform-box:fill-box]" />
                    <circle cx={x(last.date)} cy={y(last.percent)} r="5" fill={INDIGO} stroke="#f4f3f1" strokeWidth="2" />
                  </>
                )}
              </g>
            );
          })}

          {hp && (
            <>
              <line x1={x(hp.date)} x2={x(hp.date)} y1={pad.t} y2={height - pad.b} stroke={INK} strokeOpacity="0.4" />
              <circle cx={x(hp.date)} cy={y(hp.percent)} r="5" fill={hs!.current ? INDIGO : INK} stroke="#f4f3f1" strokeWidth="2" />
            </>
          )}
          <rect x={pad.l} y={0} width={Math.max(0, width - pad.l - pad.r)} height={height} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} />
        </svg>
      )}
      {hs && hp && width > 0 && (
        <Tooltip x={x(hp.date)} y={y(hp.percent)} width={width} height={height}>
          <p className="mb-1 text-[10px] font-bold tracking-[.2em] text-white/60 uppercase">
            {short(hs.name)} · {hs.points.length ? fmtDay(hp.date) : 'final'}
          </p>
          <TipRow color={hs.current ? '#a99bff' : '#fff'} value={pct(hp.percent)} label={hs.handEntered ? 'typed in' : 'you'} />
          {ideal !== minimum && <TipRow color="#fff" dashed value={`${ideal}%`} label={idealLabel.toLowerCase()} />}
          <TipRow color={MUST} value={`${minimum}%`} label="minimum" />
        </Tooltip>
      )}
    </div>
  );
}

/** One bar per semester: its final % (or % so far for the current one). */
export function SemesterBars({
  semesters,
  ideal,
  onPick,
}: {
  semesters: readonly SemesterSeries[];
  ideal: (minimum: number) => number;
  onPick?: (id: string) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 200;
  const pad = { l: 34, r: 8, t: 22, b: 34 };
  const n = Math.max(1, semesters.length);
  const slot = (width - pad.l - pad.r) / n;
  const barW = Math.max(8, Math.min(40, slot * 0.55));
  const y = (v: number) => pad.t + (1 - v / 100) * (height - pad.t - pad.b);
  const base = y(0);
  const h = hover !== null ? semesters[hover] : undefined;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Final attendance per semester">
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="600">
                {v}
              </text>
            </g>
          ))}
          {semesters.map((s, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const tickW = Math.min(slot - 4, barW + 14);
            const target = ideal(s.minPercent);
            if (s.percent === null) return null;
            const top = y(Math.max(s.percent, 2));
            const r = Math.min(4, barW / 2);
            const below = s.percent < s.minPercent;
            return (
              <g key={s.id} className={onPick ? 'cursor-pointer' : ''} onClick={() => onPick?.(s.id)}>
                <path
                  d={`M${cx - barW / 2},${base}V${top + r}Q${cx - barW / 2},${top} ${cx - barW / 2 + r},${top}H${cx + barW / 2 - r}Q${cx + barW / 2},${top} ${cx + barW / 2},${top + r}V${base}Z`}
                  fill={below ? MUST : s.current ? INDIGO : INK}
                  fillOpacity={s.handEntered ? 0.55 : 1}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  style={{ transformOrigin: `${cx}px ${base}px`, animationDelay: `${i * 90}ms` }}
                  className="animate-[grow_.8s_cubic-bezier(.16,1,.3,1)_both] transition-opacity"
                />
                <text x={cx} y={top - 6} textAnchor="middle" fontSize="11" fontWeight="900" fill={INK}>
                  {pct(s.percent)}
                </text>
                {/* This semester's own minimum (red) and ideal (dashed) as short ticks. */}
                <line x1={cx - tickW / 2} x2={cx + tickW / 2} y1={y(s.minPercent)} y2={y(s.minPercent)} stroke={MUST} strokeWidth="2" strokeLinecap="round" pointerEvents="none" />
                {target !== s.minPercent && (
                  <line x1={cx - tickW / 2} x2={cx + tickW / 2} y1={y(target)} y2={y(target)} stroke={INK} strokeWidth="1.5" strokeDasharray="3 2" pointerEvents="none" />
                )}
                <text x={cx} y={height - 18} textAnchor="middle" fontSize="10" fontWeight="800" fill={s.current ? INK : MUTE}>
                  {short(s.name).toUpperCase()}
                </text>
                <text x={cx} y={height - 6} textAnchor="middle" fontSize="9" fontWeight="600" fill={MUTE}>
                  {s.current ? 'so far' : s.handEntered ? 'typed in' : 'final'}
                </text>
                <rect x={cx - slot / 2} y={pad.t} width={slot} height={base - pad.t} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {h && h.percent !== null && width > 0 && (
        <Tooltip x={pad.l + slot * hover! + slot / 2} y={y(h.percent)} width={width} height={height}>
          <p className="mb-1 text-[10px] font-bold tracking-[.2em] text-white/60 uppercase">{h.name}</p>
          <p className="text-lg leading-none font-black tabular-nums">{pct(h.percent)}</p>
          <p className="mt-0.5 text-xs text-white/60">
            {h.percent < h.minPercent ? '⚠ below minimum · ' : ''}
            {h.attended} of {h.held} classes
          </p>
          <p className="mt-0.5 text-xs text-white/60">
            {fmtDay(h.start)} – {fmtDay(h.end)}
          </p>
        </Tooltip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ you vs Bunty (ADR 0047) */

export interface PairBar {
  readonly start: IsoDate;
  readonly label: string;
  readonly went: number;
  readonly held: number;
  readonly buntyGo: number;
  readonly buntyOf: number;
  readonly future: boolean;
}

/** Your bar beside Bunty's for each week or month. Yours is red when below the minimum. */
export function PairBars({ periods, minimum, mode }: { periods: readonly PairBar[]; minimum: number; mode: 'week' | 'month' }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 180;
  const pad = { l: 34, r: 8, t: 12, b: 26 };
  const n = Math.max(1, periods.length);
  const slot = (width - pad.l - pad.r) / n;
  const barW = Math.max(3, Math.min(mode === 'month' ? 26 : 14, (slot - 4) / 2));
  const y = (v: number) => pad.t + (1 - v / 100) * (height - pad.t - pad.b);
  const base = y(0);
  const rate = (a: number, b: number) => (b > 0 ? (100 * a) / b : null);
  const bar = (cx: number, v: number, w: number) => {
    const top = y(Math.max(v, 2));
    const r = Math.min(4, w / 2);
    return `M${cx - w / 2},${base}V${top + r}Q${cx - w / 2},${top} ${cx - w / 2 + r},${top}H${cx + w / 2 - r}Q${cx + w / 2},${top} ${cx + w / 2},${top + r}V${base}Z`;
  };
  const h = hover !== null ? periods[hover] : undefined;
  // Label every bar for months; for weeks, as many as fit.
  const every = mode === 'month' ? 1 : Math.max(1, Math.ceil(44 / Math.max(1, slot)));

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Your attendance and Bunty's plan, each ${mode}`}>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={MUTE} fontWeight="600">
                {v}
              </text>
            </g>
          ))}
          {periods.map((p, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const you = rate(p.went, p.held);
            const bunty = rate(p.buntyGo, p.buntyOf);
            const dim = hover !== null && hover !== i ? 0.4 : 1;
            const delay = { animationDelay: `${i * 30}ms` };
            return (
              <g key={p.start} opacity={dim} className="transition-opacity duration-300">
                {you !== null ? (
                  <path d={bar(cx - barW / 2 - 1, you, barW)} fill={you < minimum ? MUST : INDIGO} style={{ transformOrigin: `${cx}px ${base}px`, ...delay }} className="animate-[grow_.7s_cubic-bezier(.16,1,.3,1)_both]" />
                ) : (
                  !p.future && <circle cx={cx - barW / 2 - 1} cy={base - 3} r="1.5" fill={MUTE} opacity="0.5" />
                )}
                {bunty !== null && (
                  <path
                    d={bar(cx + barW / 2 + 1, bunty, barW)}
                    fill={BUNTY}
                    fillOpacity={p.future ? 0.18 : 0.85}
                    stroke={BUNTY}
                    strokeWidth="1.2"
                    strokeDasharray={p.future ? '3 2' : undefined}
                    style={{ transformOrigin: `${cx}px ${base}px`, animationDelay: `${i * 30 + 80}ms` }}
                    className="animate-[grow_.7s_cubic-bezier(.16,1,.3,1)_both]"
                  />
                )}
                {i % every === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" fontSize="10" fill={MUTE} fontWeight="700">
                    {p.label}
                  </text>
                )}
                <rect x={cx - slot / 2} y={pad.t} width={slot} height={base - pad.t} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {h && width > 0 && (rate(h.went, h.held) !== null || rate(h.buntyGo, h.buntyOf) !== null) && (
        <Tooltip x={pad.l + slot * hover! + slot / 2} y={y(Math.max(rate(h.went, h.held) ?? 0, rate(h.buntyGo, h.buntyOf) ?? 0))} width={width} height={height}>
          <p className="mb-1 text-[10px] font-bold tracking-[.2em] text-white/60 uppercase">{mode === 'week' ? `Week of ${h.label}` : h.label}</p>
          {rate(h.went, h.held) !== null && <TipRow color={INDIGO} value={pct(rate(h.went, h.held)!)} label={`you · ${h.went}/${h.held}`} />}
          {rate(h.buntyGo, h.buntyOf) !== null && <TipRow color={BUNTY} value={pct(rate(h.buntyGo, h.buntyOf)!)} label={`Bunty · go ${h.buntyGo}/${h.buntyOf}`} />}
        </Tooltip>
      )}
    </div>
  );
}
