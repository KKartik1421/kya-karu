import { describe, expect, it } from 'vitest';
import { DEFAULT_EXPORT, calendarEvents, calendarFile, eventsFingerprint, exportIsStale } from './calendar-export';
import { buildModel } from './model';
import { sampleData } from './sample';

const TODAY = '2026-12-16';
const data = sampleData(TODAY);
const model = buildModel(data, TODAY);

describe('calendar file (ADR 0031)', () => {
  it('has every class from today on, with days off, exams and the trip home', () => {
    const withTrip = { ...data, leaves: [...(data.leaves ?? []), { id: 'h', name: '🏠 Going home', from: '2027-03-20', to: '2027-03-28' }] };
    const { events, summary } = calendarEvents(withTrip, model, TODAY, DEFAULT_EXPORT);
    const future = model.sessions.filter((s) => s.date >= TODAY && !(data.leaves ?? []).some((l) => l.from <= s.date && s.date <= l.to));
    expect(summary.classes).toBe(future.length);
    expect(summary.daysOff).toBeGreaterThan(0);
    expect(events.some((e) => e.title === '🎫 Train booking opens: Going home')).toBe(true);
    expect(events.some((e) => e.title === '📝 End-sem exams (likely)')).toBe(true);
    expect(events.every((e) => (e.lastDay ?? e.date) >= TODAY)).toBe(true);
    expect(new Set(events.map((e) => e.uid)).size).toBe(events.length);
  });

  it('leaves out what is switched off and adds class reminders', () => {
    const only = calendarEvents(data, model, TODAY, { classes: true, daysOff: false, exams: false, trips: false, remindBefore: 10 });
    expect(only.summary).toMatchObject({ daysOff: 0, exams: 0 });
    expect(only.summary.reminders).toBe(only.summary.classes);
    expect(only.events.every((e) => e.start && e.alarmMinutesBefore === 10)).toBe(true);
  });

  it('makes a file and notices changes', () => {
    const { events } = calendarEvents(data, model, TODAY, DEFAULT_EXPORT);
    const file = calendarFile('KYA KARU classes', events, new Date('2026-12-16T05:00:00Z'));
    expect(file).toContain('DTSTAMP:20261216T050000Z');
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(events.length);
    expect(eventsFingerprint(events)).toBe(eventsFingerprint([...events]));
    expect(eventsFingerprint(events.slice(1))).not.toBe(eventsFingerprint(events));
  });
});

describe('knowing when to add the calendar again', () => {
  const at = '2026-12-10';
  const fingerprint = eventsFingerprint(calendarEvents(data, model, at, DEFAULT_EXPORT).events);
  const added = { ...data, calendarExport: { at, fingerprint, options: DEFAULT_EXPORT } };

  it('is not stale just because days have passed', () => {
    expect(exportIsStale(added, buildModel(added, TODAY))).toBe(false);
  });

  it('is stale after a new holiday', () => {
    const changed = { ...added, entries: [...added.entries, { id: 'x', kind: 'holiday' as const, name: 'Fest', from: '2026-12-22', to: '2026-12-22', source: 'college' as const }] };
    expect(exportIsStale(changed, buildModel(changed, TODAY))).toBe(true);
  });
});
