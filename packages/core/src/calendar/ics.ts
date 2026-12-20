/**
 * iCalendar (.ics, RFC 5545) files for Google, Apple and Outlook calendars (ADR 0031).
 * No dependency: the format is plain text. Times are Indian Standard Time (UTC+05:30, no
 * daylight saving) written as UTC, so every calendar app shows them right.
 */
import { addDays, type IsoDate } from './dates';

export interface IcsEvent {
  /** Stable across exports, so re-adding the file updates events instead of doubling them where the app supports it. */
  readonly uid: string;
  readonly title: string;
  readonly date: IsoDate;
  /** `HH:MM` in IST. Leave out both for an all-day event. */
  readonly start?: string;
  readonly end?: string;
  /** For all-day events: the last day (inclusive). Default: `date`. */
  readonly lastDay?: IsoDate;
  readonly location?: string;
  readonly description?: string;
  /** A reminder this many minutes before the start (for all-day events: before midnight, so 0 = midnight). */
  readonly alarmMinutesBefore?: number;
  /** All-day reminders at a set IST time on the day instead, `HH:MM`. */
  readonly alarmAt?: string;
}

export interface IcsCalendar {
  readonly name: string;
  readonly description?: string;
  readonly events: readonly IcsEvent[];
}

/** Text with the characters iCalendar reserves escaped. */
export function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** UTF-8 length of a string, in bytes. */
export function utf8Bytes(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/** Lines longer than 75 bytes continue on the next line after a space (never splitting a character). */
export function foldLine(line: string): string {
  if (utf8Bytes(line) <= 75) return line;
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = utf8Bytes(ch);
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

/** An IST date and time as UTC, `YYYYMMDDTHHMMSSZ`. */
export function istToUtc(date: IsoDate, time: string): string {
  const [h, m] = time.split(':').map(Number) as [number, number];
  let minutes = h * 60 + m - 330;
  let day = date;
  if (minutes < 0) {
    minutes += 1440;
    day = addDays(date, -1);
  }
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${day.replace(/-/g, '')}T${hh}${mm}00Z`;
}

const compact = (d: IsoDate) => d.replace(/-/g, '');

function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

/** The whole file. `stamp` is when it was made (UTC, `YYYYMMDDTHHMMSSZ`), passed in so output is testable. */
export function toIcs(calendar: IcsCalendar, stamp: string): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KYA KARU//Attendance//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(calendar.name)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    ...(calendar.description ? [`X-WR-CALDESC:${icsText(calendar.description)}`] : []),
  ];
  for (const e of calendar.events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`);
    if (e.start && e.end) {
      lines.push(`DTSTART:${istToUtc(e.date, e.start)}`, `DTEND:${istToUtc(e.date, e.end)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compact(e.date)}`, `DTEND;VALUE=DATE:${compact(addDays(e.lastDay ?? e.date, 1))}`, 'TRANSP:TRANSPARENT');
    }
    lines.push(`SUMMARY:${icsText(e.title)}`);
    if (e.location) lines.push(`LOCATION:${icsText(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${icsText(e.description)}`);
    const before = e.alarmAt && !e.start ? -minutesOf(e.alarmAt) : e.alarmMinutesBefore;
    if (before !== undefined) {
      const trigger = before >= 0 ? `-PT${before}M` : `PT${-before}M`;
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(e.title)}`, `TRIGGER:${trigger}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
