import { describe, expect, it } from 'vitest';
import { foldLine, icsText, istToUtc, toIcs, utf8Bytes } from './ics';

const STAMP = '20261219T000000Z';

describe('iCalendar files', () => {
  it('writes IST class times as UTC', () => {
    expect(istToUtc('2026-12-21', '09:30')).toBe('20261221T040000Z');
    expect(istToUtc('2026-12-21', '14:10')).toBe('20261221T084000Z');
    expect(istToUtc('2026-12-21', '03:00')).toBe('20261220T213000Z');
  });

  it('escapes reserved characters', () => {
    expect(icsText('Lab; batch A, B\\C\nRoom 4')).toBe('Lab\\; batch A\\, B\\\\C\\nRoom 4');
  });

  it('folds long lines at 75 bytes without splitting Hindi letters', () => {
    const line = `SUMMARY:${'कक्षा '.repeat(20)}`;
    const folded = foldLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(utf8Bytes(p)).toBeLessThanOrEqual(75);
    expect(utf8Bytes('aé€😀')).toBe(1 + 2 + 3 + 4);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line);
  });

  it('builds timed and all-day events with reminders', () => {
    const ics = toIcs(
      {
        name: 'KYA KARU classes',
        events: [
          { uid: 'a@kyakaru', title: 'DBMS', date: '2026-12-21', start: '09:30', end: '10:20', location: 'LH-4', alarmMinutesBefore: 10 },
          { uid: 'b@kyakaru', title: 'Diwali break', date: '2026-10-20', lastDay: '2026-10-24' },
          { uid: 'c@kyakaru', title: 'Booking opens', date: '2027-01-19', alarmAt: '07:45' },
        ],
      },
      STAMP,
    );
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain('DTSTART:20261221T040000Z\r\nDTEND:20261221T045000Z');
    expect(ics).toContain('LOCATION:LH-4');
    expect(ics).toContain('TRIGGER:-PT10M');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261020\r\nDTEND;VALUE=DATE:20261025');
    expect(ics).toContain('TRIGGER:PT465M');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  });
});
