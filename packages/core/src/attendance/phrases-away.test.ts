import { describe, expect, it } from 'vitest';
import { understand } from './phrases';

const TODAY = '2027-01-13'; // Wednesday
const ctx = { today: TODAY, subjects: [
  { id: 'dbms', name: 'Database Management Systems', code: 'DBMS', teacher: 'Sharma sir' },
  { id: 'os', name: 'Operating Systems', code: 'OS' },
] };
const u = (t: string) => understand(t, ctx);

describe('attendance given, for any reason (ADR 0061)', () => {
  it.each([
    ['7 din workshop hai, HOD attendance denge', '2027-01-13', '2027-01-19', 'Workshop'],
    ['kal se 3 din seminar hai attendance milegi', '2027-01-14', '2027-01-16', 'Seminar'],
    ['cultural program 20 se 22 jan tak hai, attendance mil jayegi', '2027-01-20', '2027-01-22', 'Cultural program'],
    ['20 se 7 din hackathon hai', '2027-01-20', '2027-01-26', 'Hackathon'],
    ['HOD will give attendance for 5 days', '2027-01-13', '2027-01-17', 'Attendance given'],
    ['pichle 7 din workshop tha, attendance mil gayi', '2027-01-07', '2027-01-13', 'Workshop'],
    ['7 दिन सेमिनार है एचओडी अटेंडेंस देंगे', '2027-01-13', '2027-01-19', 'Seminar'],
  ])('%s', (t, from, to, name) => expect(u(t)).toEqual({ kind: 'duty', from, to, name }));

  it.each(['7 din workshop hai par attendance nahi milegi', 'Sharma sir 3 din workshop pe hain', 'aaj DBMS ki attendance lag gayi', 'proxy se attendance mil gayi'])('not this: %s', (t) =>
    expect(u(t).kind).not.toBe('duty'),
  );
});

describe('chill mode and starting late (ADR 0061)', () => {
  it.each(['chill mode on', "I don't care about attendance", 'attendance ki parwah nahi', 'attendance mat gin'])('chill: %s', (t) => expect(u(t)).toEqual({ kind: 'chill', sure: true }));
  it('a grumble is only an offer', () => {
    expect(u('kya rakha hai is class mein')).toEqual({ kind: 'chill', sure: false });
    expect(u('क्या रखा है इस class में')).toEqual({ kind: 'chill', sure: false });
  });
  it.each([
    ['chalo aaj se start kar raha hoon class attend karna', TODAY],
    ['चलो आज से स्टार्ट कर रहा हूँ class attend करना', TODAY],
    ['चलो आज से start कर रहा हूँ class attend करना', TODAY],
    ["I'll start attending from today", TODAY],
    ['ab se roz class jaunga', TODAY],
    ['kal se class start karunga', '2027-01-14'],
    ['monday se class attend karunga', '2027-01-18'],
    ['chill mode off', TODAY],
    ['start attending from 20/01/2027', '2027-01-20'],
  ])('start: %s', (t, date) => expect(u(t)).toEqual({ kind: 'start', date }));
  it.each(['kal se exam start hai', 'aaj se chutti start', 'kal DBMS jaunga', 'aaj sirf third class jaunga', 'kal jaun?', 'aaj class gaya', 'kal se 3 din nahi jaunga'])('not a start: %s', (t) =>
    expect(u(t).kind).not.toBe('start'),
  );
});

describe('the routine (ADR 0061)', () => {
  it.each([
    ['iska routine kya hai', {}],
    ['इसका routine क्या है', {}],
    ['aaj ka timetable', { date: TODAY }],
    ['kal kaunsi class hai', { date: '2027-01-14' }],
    ['next class kab hai', {}],
    ['DBMS ki class kab hai', { subjectIds: ['dbms'] }],
    ['week ka routine bata', { week: true }],
    ['what is my routine on 20/01/2027?', { date: '2027-01-20' }],
  ])('%s', (t, more) => expect(u(t)).toEqual({ kind: 'ask', topic: 'routine', ...more }));
  it('leaves other questions alone', () => {
    expect(u('exam schedule kab hai')).toMatchObject({ topic: 'exams' });
    expect(u('kaunsi class skip karu')).not.toMatchObject({ topic: 'routine' });
    expect(u('kitne bunk bache')).toMatchObject({ topic: 'bunks' });
  });
});
