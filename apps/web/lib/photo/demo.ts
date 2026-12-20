/**
 * A sample "photo" and what the AI would read from it, so students (and the
 * founder) can try the review-and-confirm flow without uploading anything.
 */
import type { ExtractedTimetable } from './schema';

export const DEMO_RESULT: ExtractedTimetable = {
  readable: true,
  note: 'Friday afternoon shows "DS Lab (B1) / OS Lab (B2)". I took batch B1, change it if you are in B2.',
  subjects: [
    { name: 'Operating Systems', code: 'OS', type: 'theory' },
    { name: 'Database Management Systems', code: 'DBMS', type: 'theory' },
    { name: 'Computer Networks', code: 'CN', type: 'theory' },
    { name: 'Discrete Mathematics', code: 'DM', type: 'theory' },
    { name: 'Data Structures Lab', code: 'DS Lab', type: 'lab' },
  ],
  classes: [
    { day: 'Mon', start: '09:00', end: '09:50', subject: 'OS', room: 'LH-2' },
    { day: 'Mon', start: '09:50', end: '10:40', subject: 'DBMS', room: 'LH-2' },
    { day: 'Mon', start: '10:50', end: '11:40', subject: 'CN', room: 'LH-4' },
    { day: 'Tue', start: '09:00', end: '09:50', subject: 'DM', room: 'LH-1' },
    { day: 'Tue', start: '10:50', end: '11:40', subject: 'OS', room: 'LH-2' },
    { day: 'Tue', start: '13:30', end: '14:20', subject: 'DBMS', room: 'LH-3' },
    { day: 'Wed', start: '09:50', end: '10:40', subject: 'CN', room: 'LH-4' },
    { day: 'Wed', start: '10:50', end: '11:40', subject: 'DM', room: 'LH-1' },
    { day: 'Thu', start: '09:00', end: '09:50', subject: 'DBMS', room: 'LH-3' },
    { day: 'Thu', start: '13:30', end: '14:20', subject: 'OS', room: 'LH-2' },
    { day: 'Fri', start: '09:00', end: '09:50', subject: 'DM', room: 'LH-1' },
    { day: 'Fri', start: '13:30', end: '16:00', subject: 'DS Lab', room: 'Lab 3' },
    { day: 'Sat', start: '09:50', end: '10:40', subject: 'CN', room: 'LH-4' },
  ],
};

const ROWS = [
  ['', '9:00', '9:50', '10:50', '1:30', '2:20', '3:10'],
  ['MON', 'OS', 'DBMS', 'CN', '', '', ''],
  ['TUE', 'DM', '', 'OS', 'DBMS', '', ''],
  ['WED', '', 'CN', 'DM', '', '', ''],
  ['THU', 'DBMS', '', '', 'OS', '', ''],
  ['FRI', 'DM', '', '', 'DS LAB (B1) / OS LAB (B2)', '', ''],
  ['SAT', '', 'CN', '', '', '', ''],
];

/** A hand-drawn-looking timetable as an SVG data URL, standing in for a phone photo. */
export function demoPhoto(): string {
  const cw = 92;
  const rh = 44;
  const cells = ROWS.flatMap((row, r) =>
    row.map((txt, c) => {
      if (r && c === 4 && row[0] === 'FRI') {
        return `<rect x="${c * cw}" y="${r * rh}" width="${cw * 3}" height="${rh}" fill="#fff6d8" stroke="#3a3a3a"/><text x="${c * cw + cw * 1.5}" y="${r * rh + 27}" font-size="12" text-anchor="middle">${txt}</text>`;
      }
      if (r && row[0] === 'FRI' && (c === 5 || c === 6)) return '';
      return `<rect x="${c * cw}" y="${r * rh}" width="${cw}" height="${rh}" fill="${r === 0 || c === 0 ? '#e8e4dc' : '#fdfcf9'}" stroke="#3a3a3a"/><text x="${c * cw + cw / 2}" y="${r * rh + 27}" font-size="${r === 0 || c === 0 ? 12 : 14}" font-weight="${r === 0 || c === 0 ? 700 : 500}" text-anchor="middle">${txt}</text>`;
    }),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -60 684 400"><rect x="-20" y="-60" width="684" height="400" fill="#d9d2c4"/><g transform="rotate(-1.6 322 150)" font-family="Comic Sans MS, Segoe Print, cursive" fill="#222"><rect x="-8" y="-48" width="660" height="370" fill="#fbfaf6" rx="4"/><text x="322" y="-20" font-size="18" font-weight="700" text-anchor="middle">B.TECH CSE · SEM 4 · TIME TABLE</text>${cells.join('')}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
