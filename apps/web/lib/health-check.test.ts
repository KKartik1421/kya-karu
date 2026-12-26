import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionKey } from '@kyakaru/core/attendance';
import type { BotFeed } from '@kyakaru/core/bot';
import { addDays } from '@kyakaru/core/calendar';
import { makeBackup, readBackup } from './backup';
import { applyInbox } from './bot-feed';
import { buntyReply } from './bunty-chat';
import { allSemesters, buildModel, pastSummary } from './model';
import { sampleData } from './sample';
import { editSlot, readData, replaceData, resumeSlot, retireSlots, startNewSemester, type AppData } from './store';
import { addDuty, gapBySubject, setGapWent, startAttending } from './time-away';
import { undoChange } from './undo';

const TODAY = '2026-12-16';
const data = sampleData(TODAY);
const model = buildModel(data, TODAY);
const counts = (d: AppData) => { const { attended, held } = allSemesters(d, TODAY).at(-1)!; return { attended, held }; };

// Found in the 2026-12-26 health check.
describe('health check fixes', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('undo takes back only its own change', () => {
    const [a, b] = Object.keys(data.marks) as [string, string];
    const after: AppData = { ...data, marks: { ...data.marks, [a]: 'excused', extra: 'missed' } };
    const now: AppData = { ...after, marks: { ...after.marks, [b]: 'cancelled' }, leaves: [{ id: 'l1', name: 'Home', from: TODAY, to: TODAY }] };
    const back = undoChange(data, after, now);
    expect(back.marks[a]).toBe(data.marks[a]);
    expect('extra' in back.marks).toBe(false);
    expect(back.marks[b]).toBe('cancelled');
    expect(back.leaves).toEqual(now.leaves);
    expect(undoChange(data, after, after)).toEqual(data);
  });

  it('archiving keeps swaps and extra classes, and nothing leaks into the next semester', () => {
    const past = model.sessions.find((s) => s.date < TODAY && data.marks[sessionKey(s.date, s.slotId)] === 'attended')!;
    const other = data.subjects.find((s) => s.id !== past.subjectId)!;
    const d: AppData = {
      ...data,
      swaps: { [sessionKey(past.date, past.slotId)]: other.id },
      extraClasses: [{ id: 'x1', date: past.date, subjectId: other.id, start: '18:00', end: '19:00' }],
      marks: { ...data.marks, [sessionKey(past.date, 'extra-x1')]: 'attended' },
      subjects: data.subjects.map((s, i) => (i === 0 ? { ...s, endedOn: TODAY } : s)),
    };
    const want = allSemesters(d, addDays(d.semester!.lastTeachingDay, 90)).at(-1)!;
    replaceData(d);
    startNewSemester(true);
    const next = readData();
    const got = pastSummary(next.history.at(-1)!);
    expect([got.attended, got.held]).toEqual([want.attended, want.held]);
    expect(next.subjects.some((s) => s.endedOn)).toBe(false);
    expect([next.swaps, next.extraClasses, next.teacherLeaves]).toEqual([{}, [], []]);
  });

  it('moving a marked class to another day leaves past weeks alone; re-ticking a day undoes the untick', () => {
    const slot = data.slots.find((s) => Object.keys(data.marks).some((k) => k.endsWith(`|${s.id}`)))!;
    const moved: AppData = { ...data, slots: editSlot(data, slot.id, { ...slot, weekday: slot.weekday === 5 ? 4 : 5 }, TODAY) };
    expect(counts(moved)).toEqual(counts(data));
    const { id: _i, ...rest } = slot;
    const off: AppData = { ...data, slots: retireSlots(data, new Set([slot.id]), addDays(TODAY, -1)) };
    expect(counts({ ...off, slots: resumeSlot(off, { id: 'new', ...rest }, TODAY) })).toEqual(counts(data));
  });

  it('a class typed on Telegram on Monday is marked on Monday, whenever the app opens', () => {
    const s = model.sessions.filter((x) => x.date < TODAY).at(-1)!;
    const key = sessionKey(s.date, s.slotId);
    const { [key]: _k, ...marks } = data.marks;
    const d = { ...data, marks };
    const name = data.subjects.find((x) => x.id === s.subjectId)!.code;
    const out = applyInbox(d, [{ id: 'i', kind: 'text', text: `aaj ${name} nahi gaya`, at: new Date(`${s.date}T18:00:00`).toISOString() }], { days: [], trips: [] } as unknown as BotFeed, TODAY, buildModel(d, TODAY));
    expect(out.data.marks[key]).toBe('missed');
  });

  it('asking about dates of a saved trip answers, and doesn’t count them twice', () => {
    const from = addDays(TODAY, 1);
    const to = data.semester!.lastTeachingDay;
    const ask = (d: AppData) => buntyReply(`${from.slice(8)} dec se ${addDays(from, 5).slice(8)} dec ghar jaun?`, d, TODAY, () => 0);
    const saved = { ...data, leaves: [{ id: 'l', name: 'Home', from, to: addDays(from, 5) }] };
    expect(ask(saved).text).toBe(ask(data).text);
    expect(ask({ ...data, leaves: [{ id: 'l', name: 'Home', from, to }] }).text).toBeTruthy();
  });

  it('corrected classes stay corrected: the gap count and editing given attendance', () => {
    const past = model.sessions.filter((s) => s.date < TODAY);
    const open: AppData = { ...data, marks: {} };
    const started = startAttending(open, TODAY, TODAY);
    const k = sessionKey(past[0]!.date, past[0]!.slotId);
    const fixed: AppData = { ...started, marks: { ...started.marks, [k]: 'cancelled' } };
    const g = gapBySubject(fixed, buildModel(fixed, TODAY)).find((x) => x.subjectId === past[0]!.subjectId)!;
    expect(g.keys).not.toContain(k);
    expect(setGapWent(fixed, g.keys, 2).marks[k]).toBe('cancelled');

    const duty = { id: 'd', name: 'Seminar', from: past[0]!.date, to: past[0]!.date, credit: 'attended' as const };
    const given = addDuty(data, duty, TODAY);
    const denied: AppData = { ...given, marks: { ...given.marks, [k]: 'missed' } };
    expect(addDuty(denied, { ...duty, name: 'Workshop' }, TODAY).marks[k]).toBe('missed');
  });

  it('a backup comes back the same without the Telegram secret; other files are refused', () => {
    const file = makeBackup({ ...data, telegram: { token: 'secret-token' } as never }, TODAY);
    expect(file).not.toContain('secret-token');
    expect(readBackup(file, TODAY)).toEqual(data);
    for (const bad of ['', '{}', 'null', '{"app":"kyakaru-plan","plan":{"version":1,"subjects":5}}', '{"app":"kyakaru-plan","plan":{"version":1,"semester":{},"slots":[null]}}']) expect(readBackup(bad, TODAY)).toBeNull();
  });
});
