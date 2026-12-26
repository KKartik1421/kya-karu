/**
 * Turns what the AI read from a timetable photo into the app's own subjects,
 * period timings and weekly classes (ADR 0023). Pure, so it is tested; the
 * student still reviews every row before anything is saved.
 */
import { fromMinutes, isValidTime, periodsCovered, sortPeriods, toMinutes, type Period, type Weekday } from '@kyakaru/core/calendar';
import type { ExtractedTimetable } from './schema';
import { SUBJECT_COLORS, type ClassSlot, type Subject, type SubjectType } from '../store';

const DAY_NUM: Record<(typeof import('./schema').DAYS)[number], Weekday> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** One editable row on the review screen. */
export interface DraftClass {
  readonly key: string;
  weekday: Weekday;
  start: string;
  end: string;
  /** Key of a DraftSubject. */
  subject: string;
  room: string;
}

export interface DraftSubject {
  readonly key: string;
  name: string;
  code: string;
  type: SubjectType;
  /** Id of an existing subject this matches, so marks aren't lost. */
  existingId?: string;
}

export interface Draft {
  subjects: DraftSubject[];
  classes: DraftClass[];
  note: string;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** "9:5" → "09:05"; "1:30" (no AM/PM, looks like afternoon) is handled by the model; we just pad. */
export function cleanTime(t: string): string {
  const m = /^(\d{1,2})[:.](\d{1,2})$/.exec(t.trim());
  if (!m) return t.trim();
  return `${m[1]!.padStart(2, '0')}:${m[2]!.padStart(2, '0')}`;
}

export function toDraft(x: ExtractedTimetable, existing: readonly Subject[]): Draft {
  const subjects: DraftSubject[] = [];
  const byLabel = new Map<string, string>();
  x.subjects.forEach((s, i) => {
    const key = `ds${i}`;
    const match = existing.find((e) => (s.code && e.code && norm(e.code) === norm(s.code)) || norm(e.name) === norm(s.name));
    // Some readers repeat the name as the code ("DBMS LAB" / "DBMS LAB"): that's no code.
    const code = norm(s.code) === norm(s.name) ? '' : s.code.trim();
    subjects.push({ key, name: s.name.trim(), code, type: s.type, ...(match ? { existingId: match.id } : {}) });
    if (s.code) byLabel.set(norm(s.code), key);
    byLabel.set(norm(s.name), key);
  });
  const classes: DraftClass[] = [];
  x.classes.forEach((c, i) => {
    let subject = byLabel.get(norm(c.subject));
    if (!subject) {
      // The model named a subject it didn't list: add it so the row isn't lost.
      subject = `ds${subjects.length}`;
      subjects.push({ key: subject, name: c.subject.trim(), code: '', type: 'theory' });
      byLabel.set(norm(c.subject), subject);
    }
    classes.push({ key: `dc${i}`, weekday: DAY_NUM[c.day], start: cleanTime(c.start), end: cleanTime(c.end), subject, room: c.room.trim() });
  });
  // With an unreadable time in there, keep the order they were read in: left to right.
  const timed = classes.every((c) => isValidTime(c.start));
  classes.sort((a, b) => a.weekday - b.weekday || (timed ? toMinutes(a.start) - toMinutes(b.start) : 0));
  return { subjects, classes, note: x.note.trim() };
}

export type RowIssue = 'bad-time' | 'end-before-start' | 'clash';

/** Problems to fix on the review screen before saving, by class key. */
export function draftIssues(d: Draft): Map<string, RowIssue> {
  const out = new Map<string, RowIssue>();
  for (const c of d.classes) {
    if (!isValidTime(c.start) || !isValidTime(c.end)) out.set(c.key, 'bad-time');
    else if (toMinutes(c.end) <= toMinutes(c.start)) out.set(c.key, 'end-before-start');
  }
  for (let i = 0; i < d.classes.length; i++) {
    for (let j = i + 1; j < d.classes.length; j++) {
      const a = d.classes[i]!;
      const b = d.classes[j]!;
      if (out.has(a.key) || out.has(b.key) || a.weekday !== b.weekday) continue;
      if (toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end)) {
        out.set(a.key, 'clash');
        out.set(b.key, 'clash');
      }
    }
  }
  return out;
}

/**
 * Period timings from the photo: every single-period class time becomes a period,
 * gaps between them become breaks (an hour or so = lunch), and a long lab that no
 * period covers gets its own.
 */
export function periodsFromClasses(classes: readonly Pick<DraftClass, 'start' | 'end'>[]): Period[] {
  const ranges = new Map<string, { start: string; end: string }>();
  for (const c of classes) ranges.set(`${c.start}-${c.end}`, { start: c.start, end: c.end });
  const all = [...ranges.values()].sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || toMinutes(a.end) - toMinutes(b.end));
  // Keep ranges that don't contain another range (labs are built from these).
  const base = all.filter((r) => !all.some((o) => o !== r && toMinutes(o.start) >= toMinutes(r.start) && toMinutes(o.end) <= toMinutes(r.end) && (o.start !== r.start || o.end !== r.end)));
  // Drop overlapping leftovers: keep the earliest of any overlapping group.
  const periods: Period[] = [];
  for (const r of base) {
    const last = periods[periods.length - 1];
    if (last && toMinutes(r.start) < toMinutes(last.end)) continue;
    periods.push({ id: '', start: r.start, end: r.end });
  }
  // Parts of long classes (labs) that no period covers: fill them with periods of the
  // usual length, so a 3-hour lab shows as 3 periods and counts as 3.
  const lengths = periods.map((p) => toMinutes(p.end) - toMinutes(p.start)).sort((a, b) => a - b);
  const usual = lengths[Math.floor(lengths.length / 2)] ?? 50;
  for (const r of all) {
    let at = toMinutes(r.start);
    const end = toMinutes(r.end);
    while (at < end) {
      const inside = periods.find((p) => toMinutes(p.start) <= at && at < toMinutes(p.end));
      if (inside) {
        at = toMinutes(inside.end);
        continue;
      }
      const next = Math.min(end, ...periods.map((p) => toMinutes(p.start)).filter((s) => s > at));
      const gap = next - at;
      const n = Math.max(1, Math.round(gap / usual));
      for (let i = 0; i < n; i++) {
        const s = at + Math.round((gap * i) / n);
        const e = at + Math.round((gap * (i + 1)) / n);
        periods.push({ id: '', start: fromMinutes(s), end: fromMinutes(e) });
      }
      at = next;
    }
  }
  const sorted = sortPeriods(periods);
  const out: Period[] = [];
  let n = 1;
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    if (prev && toMinutes(p.start) > toMinutes(prev.end)) {
      const gap = toMinutes(p.start) - toMinutes(prev.end);
      out.push({ id: `b${i}`, start: prev.end, end: p.start, label: gap >= 40 ? 'Lunch' : 'Break', isBreak: true });
    }
    out.push({ id: `p${n}`, start: p.start, end: p.end, label: `P${n}` });
    n++;
  });
  return out;
}

export interface SavePlan {
  subjects: Subject[];
  periods: Period[];
  slots: ClassSlot[];
}

/** The final subjects, periods and classes to store. Existing subjects keep their ids, colours and settings. */
export function planSave(d: Draft, existing: readonly Subject[], newId: (p: string) => string): SavePlan {
  const idOf = new Map<string, string>();
  const used = new Set(d.subjects.filter((s) => d.classes.some((c) => c.subject === s.key)).map((s) => s.key));
  const kept: Subject[] = [];
  let colour = existing.length;
  for (const s of d.subjects) {
    if (!used.has(s.key)) continue;
    const old = s.existingId ? existing.find((e) => e.id === s.existingId) : undefined;
    if (old) {
      idOf.set(s.key, old.id);
      kept.push({ ...old, name: s.name || old.name, ...(s.code ? { code: s.code } : {}), type: s.type });
    } else {
      const id = newId('sub');
      idOf.set(s.key, id);
      kept.push({ id, name: s.name || s.code || 'Subject', ...(s.code ? { code: s.code } : {}), type: s.type, color: SUBJECT_COLORS[colour++ % SUBJECT_COLORS.length]! });
    }
  }
  // Subjects the photo didn't mention stay, so their marks aren't lost.
  const untouched = existing.filter((e) => !kept.some((k) => k.id === e.id));
  const periods = periodsFromClasses(d.classes);
  // A lab counts as one class however long it runs (ADR 0026); the student can change it per class.
  const slots: ClassSlot[] = d.classes.map((c) => ({
    id: newId('slot'),
    subjectId: idOf.get(c.subject)!,
    weekday: c.weekday,
    start: c.start,
    end: c.end,
    ...(c.room ? { room: c.room } : {}),
  }));
  return { subjects: [...untouched, ...kept], periods, slots };
}

/**
 * Puts the new weekly classes in place. With no attendance marked yet the old classes
 * are simply replaced. Once classes are marked, the old timetable ends yesterday and
 * the new one starts today, so past attendance stays exactly as it was (Phase 1 spec:
 * "timetable changes mid-semester, old records stay").
 */
export function mergeTimetable(old: readonly ClassSlot[], fresh: readonly ClassSlot[], markedSlotIds: ReadonlySet<string>, today: string, yesterday: string): ClassSlot[] {
  if (!old.some((s) => markedSlotIds.has(s.id))) return [...fresh];
  const kept: ClassSlot[] = [];
  for (const s of old) {
    if (s.validTo && s.validTo < today) kept.push(s); // already ended
    else if (s.validFrom && s.validFrom >= today) continue; // hadn't started: drop
    else kept.push({ ...s, validTo: yesterday });
  }
  return [...kept, ...fresh.map((s) => ({ ...s, validFrom: today }))];
}
