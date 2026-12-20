/**
 * Reads a timetable from a table of cells, with no AI (ADR 0025). Used for
 * Excel, CSV, Word and computer-made PDF files. Output is the same shape the AI
 * readers give, so the same "Check it" screen follows. Pure and tested.
 */
import { DAYS, type ExtractedTimetable } from './schema';

type Day = (typeof DAYS)[number];
type Cls = ExtractedTimetable['classes'][number];
type Subj = ExtractedTimetable['subjects'][number];

const DAY_RE = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?$/i;
const TIME_RANGE =
  /(\d{1,2})\s*[:.]\s*(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:-|–|—|to)\s*(\d{1,2})\s*[:.]\s*(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/i;
const SKIP_RE = /^(break|short break|tea break|lunch|lunch break|recess|free|library|lib|-+|–|x|nil|na|n\/a|\.+)$/i;
const CODE_RE = /^[A-Z]{2,6}[-\s]?\d{2,4}[A-Z]?$/;
const ROOM_RE = /\(?\b((?:LH|LT|CR|R|Room|Rm|Hall|Lab)[\s.-]*[A-Z]?\d{1,4}[A-Z]?)\b\)?/i;
const LAB_RE = /\b(lab|labs|practical|practicals|workshop)\b/i;
const TUT_RE = /\b(tut|tutorial)\b/i;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

function dayOf(text: string): Day | 'Sun' | null {
  const t = clean(text);
  if (!DAY_RE.test(t)) return null;
  const k = t.slice(0, 3).toLowerCase();
  return k === 'sun' ? 'Sun' : (DAYS.find((d) => d.toLowerCase() === k) ?? null);
}

/** "1:30" with no AM/PM in a college timetable is afternoon; 8–11 is morning. */
function to24(h: number, m: number, ap: string | undefined): string {
  const p = ap?.toLowerCase().replace(/\./g, '');
  let hour = h;
  if (p === 'pm' && hour < 12) hour += 12;
  else if (p === 'am' && hour === 12) hour = 0;
  else if (!p && hour >= 1 && hour <= 7) hour += 12;
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeRange(text: string): { start: string; end: string } | null {
  const m = TIME_RANGE.exec(text);
  if (!m) return null;
  // "11:10 - 12:00": an AM/PM written once applies to both ends.
  const ap1 = m[3] ?? undefined;
  const ap2 = m[6] ?? undefined;
  const start = to24(Number(m[1]), Number(m[2]), ap1 ?? (ap2 && Number(m[1]) <= Number(m[4]) ? ap2 : undefined));
  const end = to24(Number(m[4]), Number(m[5]), ap2);
  return { start, end };
}

/** Splits "CS301 DBMS (LH-4)" into code, name and room. */
function parseCell(text: string): { name: string; code: string; room: string } {
  let t = clean(text);
  let room = '';
  const r = ROOM_RE.exec(t);
  if (r) {
    room = r[1]!.replace(/\s+/g, ' ');
    t = clean(t.replace(r[0], ' '));
  }
  t = t.replace(/^[-–:,/\s]+|[-–:,/\s]+$/g, '');
  const words = t.split(' ');
  let code = '';
  if (words.length > 1 && CODE_RE.test(words[0]!)) code = words.shift()!;
  else if (words.length > 1 && CODE_RE.test(`${words[0]} ${words[1]}`)) code = `${words.shift()} ${words.shift()}`;
  else if (words.length === 1 && CODE_RE.test(words[0]!)) code = words[0]!;
  const name = clean(words.join(' ').replace(/^[-–:]\s*/, '')) || code;
  return { name, code, room };
}

function transpose(rows: string[][]): string[][] {
  const width = Math.max(0, ...rows.map((r) => r.length));
  return Array.from({ length: width }, (_, c) => rows.map((r) => r[c] ?? ''));
}

/** Finds "CODE  Full name" pairs anywhere outside the grid (a legend). */
function legendFrom(rows: string[][]): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of rows) {
    const cells = row.map(clean).filter(Boolean);
    for (let i = 0; i < cells.length; i++) {
      const one = /^([A-Z]{2,6}[-\s]?\d{0,4}[A-Z]?)\s*[:=–-]\s*(.{4,})$/.exec(cells[i]!);
      if (one && /[a-z]/.test(one[2]!)) map.set(one[1]!.toUpperCase(), clean(one[2]!));
      else if (i + 1 < cells.length && /^[A-Z]{2,6}[-\s]?\d{0,4}[A-Z]?$/.test(cells[i]!) && /[a-z].{3,}/.test(cells[i + 1]!) && !dayOf(cells[i + 1]!)) {
        map.set(cells[i]!.toUpperCase(), cells[i + 1]!);
      }
    }
  }
  return map;
}

/**
 * A table → timetable. Days may run down the side (usual) or across the top;
 * period times come from the header. Empty cells right after a lab continue it
 * (merged cells in Excel and Word arrive empty).
 */
export function tableToTimetable(input: readonly (readonly string[])[]): ExtractedTimetable {
  const unreadable = (note: string): ExtractedTimetable => ({ readable: false, note, subjects: [], classes: [] });
  let rows = input.map((r) => r.map((c) => (c ?? '').toString()));

  // Orientation: where do the day names sit?
  const dayCountInCol = (rs: string[][], c: number) => rs.filter((r) => dayOf(r[c] ?? '')).length;
  const bestCol = (rs: string[][]) => {
    const width = Math.max(0, ...rs.map((r) => r.length));
    let best = -1;
    let n = 0;
    for (let c = 0; c < width; c++) {
      const k = dayCountInCol(rs, c);
      if (k > n) [best, n] = [c, k];
    }
    return { col: best, n };
  };
  let found = bestCol(rows);
  const across = bestCol(transpose(rows));
  if (across.n > found.n) {
    rows = transpose(rows);
    found = across;
  }
  if (found.n < 2) return unreadable('I couldn’t find the days (Mon, Tue…) in this file.');
  const dayCol = found.col;
  const dayRows = rows
    .map((r, i) => ({ i, day: dayOf(r[dayCol] ?? '') }))
    .filter((x): x is { i: number; day: Day | 'Sun' } => x.day !== null);
  const firstDayRow = dayRows[0]!.i;

  // Period times: for each column, the first time range in the rows above the first day.
  const width = Math.max(...rows.map((r) => r.length));
  const periods: { col: number; start: string; end: string }[] = [];
  for (let c = 0; c < width; c++) {
    if (c === dayCol) continue;
    for (let r = 0; r < firstDayRow; r++) {
      const t = timeRange(rows[r]![c] ?? '');
      if (t) {
        periods.push({ col: c, ...t });
        break;
      }
    }
  }
  if (periods.length === 0) return unreadable('I couldn’t find the class times (like 9:00–9:50) at the top of the table.');

  const legend = legendFrom(rows.filter((_, i) => i < firstDayRow - 1 || i > dayRows[dayRows.length - 1]!.i));
  const subjects = new Map<string, Subj>();
  const classes: Cls[] = [];
  let alternatives = false;
  let sunday = false;

  for (const { i, day } of dayRows) {
    if (day === 'Sun') {
      sunday = true;
      continue;
    }
    let open: (Cls & { lab: boolean; text: string; span: number }) | null = null;
    for (const p of periods) {
      const raw = clean(rows[i]![p.col] ?? '');
      if (!raw) {
        // An empty cell straight after a lab is the merged rest of that lab (labs run up to 4 periods).
        if (open?.lab && open.span < 4) {
          open.end = p.end;
          open.span++;
          continue;
        }
        open = null;
        continue;
      }
      if (SKIP_RE.test(raw) || timeRange(raw)) {
        open = null;
        continue;
      }
      let text = raw;
      if (/\s\/\s|\s\|\s/.test(text)) {
        alternatives = true;
        text = text.split(/\s\/\s|\s\|\s/)[0]!;
      }
      // Same lab written again in the next period: one longer class.
      if (open?.lab && clean(open.text).toLowerCase() === clean(text).toLowerCase()) {
        open.end = p.end;
        open.span++;
        continue;
      }
      const cell = parseCell(text);
      const code = cell.code ? cell.code.toUpperCase() : '';
      // A legend's full name beats the short one in the cell ("CS301 DBMS" → "Database Management Systems").
      const name = code && legend.has(code) ? legend.get(code)! : cell.name;
      const type: Subj['type'] = LAB_RE.test(text) ? 'lab' : TUT_RE.test(text) ? 'tutorial' : 'theory';
      const label = code || name;
      if (!subjects.has(label.toLowerCase())) subjects.set(label.toLowerCase(), { name, code, type });
      const next = { day, start: p.start, end: p.end, subject: label, room: cell.room, lab: type === 'lab', text, span: 1 };
      classes.push(next);
      open = next;
    }
  }

  const notes: string[] = [];
  if (alternatives) notes.push('Some cells listed two options; I took the first.');
  if (sunday) notes.push('Sunday classes were left out.');
  notes.push('Check the lab timings and rooms.');
  return {
    readable: classes.length > 0,
    note: classes.length > 0 ? notes.join(' ') : 'I found the days and times but no classes in the table.',
    subjects: [...subjects.values()],
    classes: classes.map(({ day: d, start, end, subject, room }) => ({ day: d, start, end, subject, room })),
  };
}

/** A piece of text with its position on a page (from a PDF; later, on-device OCR). */
export interface PlacedText {
  readonly text: string;
  /** Left edge and baseline/top, in page units; y grows downwards. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Text placed on a page → table rows: day names down the left give the rows,
 * time ranges along the top give the columns, everything else drops into the
 * cell it sits in. A lab written once across a merged cell lands in one period;
 * the student stretches it on the "Check it" screen.
 */
export function placedToRows(items: readonly PlacedText[]): string[][] {
  const pieces = items.filter((t) => clean(t.text) !== '');
  if (pieces.length === 0) return [];
  const hs = pieces.map((p) => p.h).sort((a, b) => a - b);
  const lineH = hs[Math.floor(hs.length / 2)] || 10;

  // 1. Lines: pieces whose y is within half a line of each other.
  const sorted = [...pieces].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: PlacedText[][] = [];
  for (const p of sorted) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(line[0]!.y - p.y) < lineH * 0.5) line.push(p);
    else lines.push([p]);
  }
  // 2. Phrases: neighbours on a line closer than about one character height.
  type Phrase = { text: string; x0: number; x1: number; y: number };
  const phrases: Phrase[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
    let cur: Phrase | null = null;
    for (const p of line) {
      if (cur && p.x - cur.x1 < lineH * 0.9) {
        cur.text += (p.x - cur.x1 > lineH * 0.15 ? ' ' : '') + p.text;
        cur.x1 = Math.max(cur.x1, p.x + p.w);
      } else {
        cur = { text: p.text, x0: p.x, x1: p.x + p.w, y: p.y };
        phrases.push(cur);
      }
    }
  }
  for (const ph of phrases) ph.text = clean(ph.text);

  // 3. Days down the left, times across the top.
  const days = phrases.filter((ph) => dayOf(ph.text)).sort((a, b) => a.y - b.y);
  if (days.length < 2) return [];
  const dayRight = Math.max(...days.map((d) => d.x1));
  const firstDayY = days[0]!.y;
  const times = phrases
    .filter((ph) => ph.y < firstDayY - lineH * 0.4 && timeRange(ph.text) && ph.x0 >= dayRight - lineH)
    .sort((a, b) => a.x0 - b.x0);
  // One time per column: keep the first of any that overlap horizontally.
  const cols: Phrase[] = [];
  for (const t of times) if (!cols.some((c) => t.x0 < c.x1 && t.x1 > c.x0)) cols.push(t);
  if (cols.length === 0) return [];
  const colCenters = cols.map((c) => (c.x0 + c.x1) / 2);
  const rowYs = days.map((d) => d.y);

  const nearest = (v: number, list: number[]) => list.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(list[best]! - v) ? i : best), 0);
  const grid: string[][] = rowYs.map(() => colCenters.map(() => ''));
  const lastDayY = rowYs[rowYs.length - 1]!;
  const rowGap = rowYs.length > 1 ? (lastDayY - firstDayY) / (rowYs.length - 1) : lineH * 3;
  for (const ph of phrases) {
    if (days.includes(ph) || cols.includes(ph) || times.includes(ph)) continue;
    if (ph.y < firstDayY - rowGap / 2 || ph.y > lastDayY + rowGap / 2) continue;
    if (ph.x1 <= dayRight) continue;
    const r = nearest(ph.y, rowYs);
    const c = nearest((ph.x0 + ph.x1) / 2, colCenters);
    grid[r]![c] = clean(`${grid[r]![c]} ${ph.text}`);
  }
  return [['', ...cols.map((c) => c.text)], ...days.map((d, i) => [d.text, ...grid[i]!])];
}
