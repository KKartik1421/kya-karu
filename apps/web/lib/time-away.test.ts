import { describe, expect, it } from 'vitest';
import { sessionKey, safeSkips, percent } from '@kyakaru/core/attendance';
import { addDays } from '@kyakaru/core/calendar';
import { buildBrowserFeed } from './browser-feed';
import { buildBotFeed } from './bot-feed';
import { buntyReply } from './bunty-chat';
import { buildModel, isChill, pastUnmarked } from './model';
import { unmarkedToday } from './reminders';
import { sampleData } from './sample';
import { addDuty, comebackPlan, gapBySubject, removeDuty, setGapWent, settle, startAttending, startChill } from './time-away';
import type { AppData } from './store';

const TODAY = '2026-12-16';
const data = sampleData(TODAY);
const seven = { id: 'd1', name: 'Seminar', from: TODAY, to: addDays(TODAY, 6), credit: 'attended' as const };
const inside = (d: AppData, from: string, to: string) => buildModel(d, TODAY).sessions.filter((s) => s.date >= from && s.date <= to);
const say = (t: string, d: AppData, today = TODAY) => buntyReply(t, d, today, () => 0);

describe('attendance given (ADR 0061)', () => {
  it('credits each day when it comes, never ahead', () => {
    const now = addDuty(data, seven, TODAY);
    for (const s of inside(now, TODAY, seven.to)) expect(now.marks[sessionKey(s.date, s.slotId)]).toBe(s.date === TODAY ? 'attended' : data.marks[sessionKey(s.date, s.slotId)]);
    const later = settle(now, addDays(TODAY, 6));
    for (const s of inside(later, TODAY, seven.to)) expect(later.marks[sessionKey(s.date, s.slotId)]).toBe('attended');
    expect(settle(later, addDays(TODAY, 6))).toBe(later); // nothing left to do
  });

  it('coming days are already counted on for planning, and leave nothing to decide', () => {
    const now = addDuty(data, { ...seven, from: addDays(TODAY, 1) }, TODAY);
    const m = buildModel(now, TODAY);
    const was = buildModel(data, TODAY);
    expect(m.granted.length).toBeGreaterThan(0);
    expect(m.open).toHaveLength(m.sessions.length - m.granted.length);
    for (const id of Object.keys(m.inputs)) {
      expect(m.inputs[id]).toEqual(was.inputs[id]); // today's % doesn't move
      expect(m.base[id]!.attended + m.base[id]!.remaining).toBe(was.inputs[id]!.attended + was.inputs[id]!.remaining);
    }
    expect(say('kal jaun?', now).text).toContain('attendance mil rahi hai');
  });

  it('covers bunks already marked; the student’s later change wins; deleting puts everything back', () => {
    const from = addDays(TODAY, -7);
    const past = { ...seven, from, to: addDays(TODAY, -1) };
    const days = inside(data, from, past.to);
    const marked: AppData = { ...data, marks: { ...data.marks, ...Object.fromEntries(days.map((s, i) => [sessionKey(s.date, s.slotId), i === 0 ? 'cancelled' : 'missed'])) } };
    const given = addDuty(marked, past, TODAY);
    const keys = days.map((s) => sessionKey(s.date, s.slotId));
    expect(given.marks[keys[0]!]).toBe('cancelled'); // the class didn't happen
    expect(keys.slice(1).every((k) => given.marks[k] === 'attended')).toBe(true);
    const fixed: AppData = { ...given, marks: { ...given.marks, [keys[1]!]: 'missed' } };
    expect(settle(fixed, TODAY).marks[keys[1]!]).toBe('missed');
    expect(removeDuty(given, 'd1').marks).toEqual(marked.marks);
  });

  it('two overlapping ones: removing the first keeps the second’s credit', () => {
    const two = addDuty(addDuty(data, seven, TODAY), { ...seven, id: 'd2' }, TODAY);
    const one = removeDuty(two, 'd1');
    const k = inside(data, TODAY, TODAY).map((s) => sessionKey(s.date, s.slotId))[0]!;
    expect(one.marks[k]).toBe('attended');
    expect(removeDuty(one, 'd2').marks).toEqual(data.marks);
  });

  it('by voice', () => {
    const r = say('7 din cultural program hai, HOD attendance denge', data);
    expect(r.intent).toBe('duty');
    expect(r.change!(data).duties).toMatchObject([{ name: 'Cultural program', from: TODAY, to: addDays(TODAY, 6), credit: 'attended' }]);
  });
});

describe('chill mode and a late start (ADR 0061)', () => {
  const fresh: AppData = { ...data, marks: {} }; // a month and more, nothing marked

  it('chill: no numbers, no reminders, the routine still works', () => {
    const chill = startChill(fresh, TODAY);
    const m = buildModel(chill, TODAY);
    expect(isChill(chill, TODAY)).toBe(true);
    expect(unmarkedToday(chill, m, TODAY)).toBe(0);
    const feed = buildBotFeed(chill, m, { days: [], after: {}, skipUnits: 0, goUnits: 0, mustUnits: 0 }, TODAY);
    expect(feed.days.every((d) => d.away)).toBe(true);
    expect(feed.summary).toBeUndefined();
    expect(say('kitne bunk bache?', chill).intent).toBe('chill');
    expect(say('aaj ka routine kya hai', chill).chips).toHaveLength(inside(chill, TODAY, TODAY).length);
  });

  it('start today: every earlier unmarked class was bunked, today is still open', () => {
    const chill = startChill(fresh, TODAY);
    const gone = pastUnmarked(buildModel(chill, TODAY), chill, TODAY).length;
    const r = say('aaj se class start kar raha hoon', chill);
    const on = r.change!(chill);
    expect(on.chill).toBeUndefined();
    expect(Object.values(on.marks)).toHaveLength(gone);
    expect(Object.values(on.marks).every((x) => x === 'missed')).toBe(true);
    expect(Object.keys(on.marks).some((k) => k.startsWith(TODAY))).toBe(false);
    expect(r.text).toContain(`${gone} classes`);
    const plan = comebackPlan(on, buildModel(on, TODAY), TODAY)!;
    // The plan and the rest of the app agree.
    const o = buildModel(on, TODAY).planOverall!;
    expect(plan.overall.remaining).toBe(o.remaining);
    expect(plan.overall.best).toBeCloseTo(percent(o.attended + o.remaining, o.held + o.remaining)!);
    if (plan.overall.status === 'climbing') expect(plan.overall.spare).toBe(safeSkips(o));
  });

  it('start on a later day: quiet until then, then it begins by itself', () => {
    const day = addDays(TODAY, 3);
    const waiting = startAttending(startChill(fresh, TODAY), TODAY, day);
    expect(isChill(waiting, TODAY)).toBe(true);
    const on = settle(waiting, day);
    expect(on.chill).toBeUndefined();
    expect(on.comeback!.from).toBe(day);
    expect(pastUnmarked(buildModel(on, day), on, day)).toHaveLength(0);
  });

  it('“I did go to some”: the totals follow', () => {
    const on = startAttending(fresh, TODAY, TODAY);
    const gap = gapBySubject(on, buildModel(on, TODAY))[0]!;
    const n = Math.min(3, gap.keys.length);
    const fixed = setGapWent(on, gap.keys, n);
    expect(gapBySubject(fixed, buildModel(fixed, TODAY))[0]!.went).toBe(n);
    expect(gapBySubject(setGapWent(fixed, gap.keys, 0), buildModel(fixed, TODAY))[0]!.went).toBe(0);
  });

  it('chill again and start again keeps the earlier gap', () => {
    const once = startAttending(fresh, TODAY, TODAY);
    const twice = startAttending(startChill(once, TODAY), TODAY, TODAY);
    expect(twice.comeback!.filled).toHaveLength(once.comeback!.filled.length);
    expect(twice.marks).toEqual(once.marks);
  });

  it('portal numbers already cover earlier classes: they aren’t “not marked”', () => {
    const based: AppData = { ...fresh, subjects: fresh.subjects.map((s) => ({ ...s, baseline: { attended: 5, held: 10, asOf: TODAY } })) };
    expect(pastUnmarked(buildModel(based, TODAY), based, TODAY)).toHaveLength(0);
    expect(startAttending(based, TODAY, TODAY).marks).toEqual({});
  });
});

describe('Telegram and the browser extension (ADR 0061)', () => {
  const empty = { days: [], after: {}, skipUnits: 0, goUnits: 0, mustUnits: 0 };
  it('attendance given: one calm line, no classes to mark', () => {
    const now = addDuty(data, { ...seven, from: addDays(TODAY, 1) }, TODAY);
    const m = buildModel(now, TODAY);
    const day = m.granted[0]!.session.date;
    const d = buildBotFeed(now, m, empty, TODAY).days.find((x) => x.date === day)!;
    expect(d.classes).toEqual([]);
    expect(d.notes![0]).toContain('Seminar');
    expect(buildBrowserFeed(now, m, empty, TODAY).filter((x) => x.date === day).map((x) => x.id)).toEqual([`given@${day}`]);
  });
  it('chill: the extension gets no class reminders, only the day the student starts', () => {
    const chill = startChill(data, TODAY);
    const ids = (d: AppData) => buildBrowserFeed(d, buildModel(d, TODAY), empty, TODAY).map((x) => x.id).filter((id) => !id.startsWith('trip@'));
    expect(ids(chill)).toEqual([]);
    const day = addDays(TODAY, 3);
    expect(ids(startAttending(chill, TODAY, day))).toEqual([`start@${day}`]);
  });
});
