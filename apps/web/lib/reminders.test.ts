import { describe, expect, it } from 'vitest';
import { sessionKey } from '@kyakaru/core/attendance';
import { BOOKING_RULES, addDays, bookingPlan } from '@kyakaru/core/calendar';
import { DEFAULT_EXPORT, calendarEvents } from './calendar-export';
import { buildModel } from './model';
import { dueReminders, unmarkedToday } from './reminders';
import { sampleData } from './sample';
import type { AppData } from './store';

const TODAY = '2026-12-16'; // a Wednesday with classes in the sample
const base = sampleData(TODAY);
const unmark = (d: AppData): AppData => ({ ...d, marks: Object.fromEntries(Object.entries(d.marks).filter(([k]) => !k.startsWith(TODAY))) });
const data = unmark(base);
const model = buildModel(data, TODAY);
const none = new Set<string>();

describe('evening reminder (ADR 0033)', () => {
  it('waits for the chosen time, then reminds once', () => {
    expect(unmarkedToday(data, model, TODAY)).toBeGreaterThan(0);
    expect(dueReminders(data, model, TODAY, '19:59', none, true).filter((r) => r.kind === 'mark')).toHaveLength(0);
    const due = dueReminders(data, model, TODAY, '20:00', none, false).filter((r) => r.kind === 'mark');
    expect(due).toHaveLength(1);
    expect(due[0]!.title).toContain('mark');
    expect(dueReminders(data, model, TODAY, '21:30', new Set([due[0]!.key]), true).filter((r) => r.kind === 'mark')).toHaveLength(0);
  });

  it('stays quiet when everything is marked, when switched off, or on a trip day', () => {
    const marked: AppData = {
      ...data,
      marks: { ...data.marks, ...Object.fromEntries(model.sessions.filter((s) => s.date === TODAY).map((s) => [sessionKey(s.date, s.slotId), 'attended' as const])) },
    };
    expect(dueReminders(marked, buildModel(marked, TODAY), TODAY, '22:00', none, true).filter((r) => r.kind === 'mark')).toHaveLength(0);
    const off: AppData = { ...data, reminders: { evening: false } };
    expect(dueReminders(off, model, TODAY, '22:00', none, true).filter((r) => r.kind === 'mark')).toHaveLength(0);
    const away: AppData = { ...data, leaves: [{ id: 't', name: 'Home', from: TODAY, to: TODAY }] };
    expect(unmarkedToday(away, buildModel(away, TODAY), TODAY)).toBe(0);
  });

  it('uses the student’s time', () => {
    const late: AppData = { ...data, reminders: { time: '22:30' } };
    expect(dueReminders(late, model, TODAY, '22:00', none, true).filter((r) => r.kind === 'mark')).toHaveLength(0);
    expect(dueReminders(late, model, TODAY, '22:30', none, true).filter((r) => r.kind === 'mark')).toHaveLength(1);
  });
});

describe('booking reminders (for trips in Holidays & exams, ADR 0049)', () => {
  const withTrip: AppData = { ...data, leaves: [{ id: 'h', name: '🏠 Going home', from: '2027-03-20', to: '2027-03-28' }] };
  const plan = bookingPlan('2027-03-20', BOOKING_RULES.train, TODAY);

  it('reminds the evening before booking opens and that morning', () => {
    const eve = addDays(plan.opensOn, -1);
    const m = buildModel(withTrip, eve);
    expect(dueReminders(withTrip, m, eve, '20:30', none, true).some((r) => r.kind === 'booking' && /tomorrow/.test(r.title) && r.href === '/attendance/leave?trip=h')).toBe(true);
    const day = buildModel(withTrip, plan.opensOn);
    expect(dueReminders(withTrip, day, plan.opensOn, '07:00', none, true).some((r) => r.kind === 'booking' && /today/.test(r.title))).toBe(true);
    expect(dueReminders(withTrip, day, plan.opensOn, '15:00', none, true).some((r) => r.kind === 'booking')).toBe(false);
    // No trip, no booking reminder: a guess alone never pings.
    expect(dueReminders({ ...data, leaves: [] }, day, plan.opensOn, '07:00', none, true).some((r) => r.kind === 'booking')).toBe(false);
  });

  it('can be switched off', () => {
    const off: AppData = { ...withTrip, reminders: { booking: false } };
    const day = buildModel(off, plan.opensOn);
    expect(dueReminders(off, day, plan.opensOn, '07:00', none, true).some((r) => r.kind === 'booking')).toBe(false);
  });
});

describe('evening reminder in the calendar file', () => {
  it('rings at the chosen time on every class day from today', () => {
    const d: AppData = { ...data, reminders: { time: '21:00' } };
    const { events } = calendarEvents(d, buildModel(d, TODAY), TODAY, DEFAULT_EXPORT);
    const marks = events.filter((e) => e.uid.startsWith('mark-'));
    const classDays = new Set(model.sessions.filter((s) => s.date >= TODAY && !(d.leaves ?? []).some((l) => l.from <= s.date && s.date <= l.to)).map((s) => s.date));
    expect(marks).toHaveLength(classDays.size);
    expect(marks.every((e) => e.start === '21:00' && e.end === '21:15' && e.alarmMinutesBefore === 0)).toBe(true);
  });
});

describe('chat tags', () => {
  it('shows a repeated subject once with a count', async () => {
    const { countChips } = await import('./bunty-chat');
    expect(countChips(['MATHS · No class', 'DBMS · No class', 'MATHS · No class'])).toEqual(['MATHS · No class ×2', 'DBMS · No class']);
  });
});
