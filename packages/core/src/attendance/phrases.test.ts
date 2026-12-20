/**
 * Bunty's phrase list (ADR 0027). Each row is something a student types or
 * says, and exactly what Bunty should do with it. New phrases students use go
 * here first, then into phrases.ts.
 */
import { describe, expect, it } from 'vitest';
import { normalise, resolveMarks, resolvePlan, understand, type DaySlot, type Intent, type PhraseContext } from './phrases';

// Wednesday 13 Jan 2027.
const TODAY = '2027-01-13';
const ctx: PhraseContext = {
  today: TODAY,
  subjects: [
    { id: 'dbms', name: 'Database Management Systems', code: 'CS501' },
    { id: 'os', name: 'Operating Systems', code: 'CS502' },
    { id: 'maths', name: 'Discrete Mathematics', code: 'MA501' },
    { id: 'cn', name: 'Computer Networks', code: 'CS503' },
    { id: 'lab', name: 'DBMS Lab' },
  ],
};
// The day's classes in time order: DBMS, OS, Maths, CN, then the lab after lunch.
const DAY: DaySlot[] = [
  { slotId: 'a', subjectId: 'dbms', start: '09:00' },
  { slotId: 'b', subjectId: 'os', start: '09:50' },
  { slotId: 'c', subjectId: 'maths', start: '11:00' },
  { slotId: 'd', subjectId: 'cn', start: '11:50' },
  { slotId: 'e', subjectId: 'lab', start: '13:30' },
];

/** "a:cancelled b:attended …" for the classes a mark intent touches. */
function marks(i: Intent): string {
  if (i.kind !== 'mark') return `not a mark (${i.kind})`;
  return resolveMarks(i.parts, DAY)
    .sort((x, y) => x.slotId.localeCompare(y.slotId))
    .map((m) => `${m.slotId}:${m.status}`)
    .join(' ');
}
const ALL = (s: string) => DAY.map((d) => `${d.slotId}:${s}`).join(' ');

describe('marking what happened', () => {
  const cases: [string, string, string?][] = [
    // [phrase, expected marks, expected date (default today)]
    ['aaj class nahi hui', ALL('cancelled')],
    ['आज क्लास नहीं हुई', ALL('cancelled')],
    ['aaj sir nahi aaye', ALL('cancelled')],
    ['आज सर नहीं आए', ALL('cancelled')],
    ['no class today', ALL('cancelled')],
    ['today classes were cancelled', ALL('cancelled')],
    ['teacher didnt come today', ALL('cancelled')],
    ['aaj dbms nahi hua', 'a:cancelled'],
    ['आज डीबीएमएस नहीं हुआ', 'a:cancelled'],
    ['OS cancel ho gaya', 'b:cancelled'],
    ['maths wale sir nahi aaye', 'c:cancelled'],
    ['aaj sab classes gaya', ALL('attended')],
    ['आज सब क्लास गया', ALL('attended')],
    ['went to all classes today', ALL('attended')],
    ['aaj full attendance', ALL('attended')],
    ['attended everything today', ALL('attended')],
    ['aaj bunk mara', ALL('missed')],
    ['आज बंक मारा', ALL('missed')],
    ['aaj college nahi gaya', ALL('missed')],
    ['skipped today', ALL('missed')],
    ['missed all classes today', ALL('missed')],
    ['aaj so gaya, nahi gaya', ALL('missed')],
    ['pehli do nahi gaya, baaki gaya', 'a:missed b:missed c:attended d:attended e:attended'],
    ['पहली दो नहीं गया, बाकी गया', 'a:missed b:missed c:attended d:attended e:attended'],
    ['missed the first two, attended the rest', 'a:missed b:missed c:attended d:attended e:attended'],
    ['DBMS gaya, OS nahi', 'a:attended b:missed'],
    ['dbms aur os bunk kiya', 'a:missed b:missed'],
    ['went to OS and CN', 'b:attended d:attended'],
    ['lunch ke baad bunk mara', 'e:missed'],
    ['skipped the lab', 'e:missed'],
    ['dbms lab nahi gaya', 'e:missed'],
    ['last class bunk kiya', 'e:missed'],
    ['third class nahi hui', 'c:cancelled'],
    ['aaj bimaar tha', ALL('excused')],
    ['आज बीमार था', ALL('excused')],
    ['was sick today, medical leave', ALL('excused')],
    ['kal class nahi hui', ALL('cancelled'), '2027-01-12'],
    ['कल सब क्लास गया', ALL('attended'), '2027-01-12'],
    ['yesterday I bunked', ALL('missed'), '2027-01-12'],
    ['monday ko sab gaya', ALL('attended'), '2027-01-11'],
    ['kal 9 baje wali class mein late pahucha, attendance nahi lagi', 'a:missed', '2027-01-12'],
    ['11 baje wali class nahi hui', 'c:cancelled'],
    ['dbms mein proxy lag gayi', 'a:attended'],
    ['1:30 wali lab bunk ki', 'e:missed'],
    ['yaar aaj pura din kharab gaya, ek bhi lecture attend nahi kar paya', ALL('missed')],
    ['aaj college ja nahi paya', ALL('missed')],
  ];
  it.each(cases)('“%s”', (phrase, expected, date = TODAY) => {
    const i = understand(phrase, ctx);
    expect(marks(i)).toBe(expected);
    expect(i.kind === 'mark' && i.date).toBe(date);
  });
});

describe('exams and the trip home', () => {
  it.each([
    ['exams kab khatam honge?', 'exams', undefined],
    ['mid sem kab se hai?', 'exams', 'mid'],
    ['when do end sem exams start', 'exams', 'end'],
    ['ticket kab book karu?', 'trip', undefined],
    ['ghar kab ja sakta hoon?', 'trip', undefined],
    ['tatkal kab khulega', 'trip', undefined],
  ])('“%s”', (phrase, topic, exam) => {
    const i = understand(phrase, ctx);
    expect(i).toMatchObject({ kind: 'ask', topic });
    expect(i.kind === 'ask' && i.exam).toBe(exam);
  });

  it('a date range with exams still goes in the calendar', () => {
    expect(understand('mid sem exams 15 se 22 feb tak', ctx).kind).toBe('calendar');
  });
});

describe('marking several days', () => {
  it.each([
    ['monday se wednesday tak nahi gaya', '2027-01-11', '2027-01-13', 'missed'],
    ['सोमवार से बुधवार तक नहीं गया', '2027-01-11', '2027-01-13', 'missed'],
    ['went to all classes from monday to tuesday', '2027-01-11', '2027-01-12', 'attended'],
    ['10 se 12 tak class nahi hui', '2027-01-10', '2027-01-12', 'cancelled'],
  ])('“%s”', (phrase, from, to, status) => {
    const i = understand(phrase, ctx);
    expect(i).toMatchObject({ kind: 'mark', date: from, to });
    expect(i.kind === 'mark' && i.parts[0]!.status).toBe(status);
  });
});

describe('planning the day', () => {
  const cases: [string, Record<string, string>, string?][] = [
    ['aaj second class jaunga', { b: 'attend' }],
    ['sirf third class jaunga', { a: 'skip', b: 'skip', c: 'attend', d: 'skip', e: 'skip' }],
    ['आज सिर्फ तीसरी क्लास जाऊँगा', { a: 'skip', b: 'skip', c: 'attend', d: 'skip', e: 'skip' }],
    ['pehli do nahi jaunga', { a: 'skip', b: 'skip' }],
    ["i'll only go to dbms and cn", { a: 'attend', b: 'skip', c: 'skip', d: 'attend', e: 'skip' }],
    ['lunch ke baad nahi jaunga', { e: 'skip' }],
    ['kal sirf lab jaunga', { a: 'skip', b: 'skip', c: 'skip', d: 'skip', e: 'attend' }, '2027-01-14'],
  ];
  it.each(cases)('“%s”', (phrase, expected, date = TODAY) => {
    const i = understand(phrase, ctx);
    expect(i.kind).toBe('plan');
    if (i.kind !== 'plan') return;
    expect(i.date).toBe(date);
    expect(resolvePlan(i.parts, i.only, DAY)).toEqual(expected);
  });
});

describe('calendar by voice', () => {
  const cases: [string, string, string, string][] = [
    ['25th is a local holiday', 'local-holiday', '2027-01-25', '2027-01-25'],
    ['25 ko chutti hai', 'holiday', '2027-01-25', '2027-01-25'],
    ['25 तारीख को छुट्टी है', 'holiday', '2027-01-25', '2027-01-25'],
    ['25 को लोकल छुट्टी है', 'local-holiday', '2027-01-25', '2027-01-25'],
    ['26 january ko holiday', 'holiday', '2027-01-26', '2027-01-26'],
    ['aaj college band hai', 'holiday', TODAY, TODAY],
    ['kal chutti hai', 'holiday', '2027-01-14', '2027-01-14'],
    ['5 se 10 tak chhuttiyan hain', 'holiday', '2027-02-05', '2027-02-10'],
    ['winter vacation 20 dec to 2 jan', 'vacation', '2027-12-20', '2028-01-02'],
    ['mid sem exams 15 se 22 feb tak', 'exam-period', '2027-02-15', '2027-02-22'],
    ['end sem exams from 10 may to 25 may', 'exam-period', '2027-05-10', '2027-05-25'],
    ['28 se 2 tak chutti', 'holiday', '2027-01-28', '2027-02-02'],
    ['the 9th was a holiday', 'holiday', '2027-01-09', '2027-01-09'],
  ];
  it.each(cases)('“%s”', (phrase, entry, from, to) => {
    expect(understand(phrase, ctx)).toEqual({ kind: 'calendar', entry, from, to });
  });
});

describe('questions Bunty answers from the numbers', () => {
  const cases: [string, Partial<Intent>][] = [
    ['kitne bunk bache?', { kind: 'ask', topic: 'bunks' }],
    ['कितने बंक बचे हैं', { kind: 'ask', topic: 'bunks' }],
    ['how many bunks do i have left', { kind: 'ask', topic: 'bunks' }],
    ['meri attendance kitni hai', { kind: 'ask', topic: 'percent' }],
    ["what's my attendance percentage?", { kind: 'ask', topic: 'percent' }],
    ['kal jaun?', { kind: 'ask', topic: 'go', date: '2027-01-14' }],
    ['aaj class jaun ya nahi', { kind: 'ask', topic: 'go', date: TODAY }],
    ['should I go tomorrow?', { kind: 'ask', topic: 'go', date: '2027-01-14' }],
    ['can i skip dbms today?', { kind: 'ask', topic: 'go', date: TODAY, subjectIds: ['dbms'] }],
    ['dbms ka kya haal hai', { kind: 'ask', topic: 'subject', subjectIds: ['dbms'] }],
    ['kaunsa subject danger mein hai', { kind: 'ask', topic: 'danger' }],
    ['which subject is low?', { kind: 'ask', topic: 'danger' }],
    ['25 se 28 ghar ja sakta hoon?', { kind: 'ask', topic: 'leave', date: '2027-01-25', to: '2027-01-28' }],
    ['can i go home from 25th to 28th?', { kind: 'ask', topic: 'leave', date: '2027-01-25', to: '2027-01-28' }],
    ['kitne din chutti le sakta hoon?', { kind: 'ask', topic: 'days-off' }],
  ];
  it.each(cases)('“%s”', (phrase, expected) => {
    expect(understand(phrase, ctx)).toMatchObject(expected);
  });
});

describe('small talk', () => {
  it.each([
    ['hi bunty', 'greeting'],
    ['namaste', 'greeting'],
    ['thanks bro', 'thanks'],
    ['शुक्रिया', 'thanks'],
    ['help', 'help'],
    ['kya bol sakta hoon', 'help'],
    ['undo', 'undo'],
    ['galat hai', 'undo'],
    ['what is the capital of france', 'unknown'],
    ['aaj sab gaya par sab bunk bhi kiya', 'unknown'],
    ['monday aur thursday dono din sir nahi aaye', 'unknown'],
    ['is hafte ki saari classes attend ki', 'unknown'],
  ])('“%s” → %s', (phrase, kind) => {
    expect(understand(phrase, ctx).kind).toBe(kind);
  });
});

describe('normalise', () => {
  it('turns Hindi speech into one Hinglish spelling', () => {
    expect(normalise('आज डीबीएमएस नहीं हुआ')).toBe('aaj dbms nahi hui');
    expect(normalise('aj clas nhi hua')).toBe('aaj class nahi hui');
    expect(normalise('२५ तारीख')).toBe('25 tarikh');
  });
});

describe('marking a weekday means the last one (ADR 0040)', () => {
  // 2026-12-20 is a Sunday.
  const ctx2 = { ...ctx, today: '2026-12-20' as const };
  it.each(['mark my operating systems class present on friday', 'friday OS absent', 'mark DBMS present friday'])('“%s” → Friday 18 Dec, not next Friday', (text) => {
    const r = understand(text, ctx2);
    expect(r.kind).toBe('mark');
    if (r.kind === 'mark') expect(r.date).toBe('2026-12-18');
  });
  it('a plan for Friday still means the coming Friday', () => {
    const r = understand('friday ko sirf OS jaunga', ctx2);
    expect(r.kind).toBe('plan');
    if (r.kind === 'plan') expect(r.date).toBe('2026-12-25');
  });
});

describe('teacher names (setup: subject teacher)', () => {
  const withTeacher = { ...ctx, subjects: ctx.subjects.map((s, i) => (i === 0 ? { ...s, teacher: 'Sharma sir' } : s)) };
  it.each(['sharma sir ki class nahi hui', 'aaj sharma sir nahi aaye', 'sharma ki class bunk kiya'])('“%s” names the first subject', (text) => {
    const r = understand(text, withTeacher);
    expect(r.kind).toBe('mark');
    if (r.kind === 'mark') expect(JSON.stringify(r.parts)).toContain(withTeacher.subjects[0]!.id);
  });
});
