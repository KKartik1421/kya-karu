/**
 * Bunty's chat on real (sample) data: the phrase does the right thing to the
 * stored data, and Bunty answers in the student's language.
 */
import { describe, expect, it } from 'vitest';
import { sessionKey } from '@kyakaru/core/attendance';
import { buntyReply, chatFacts, replyLanguage, runAiReply } from './bunty-chat';
import { buildModel } from './model';
import { sampleData } from './sample';
import type { AppData } from './store';

const TODAY = '2026-12-16'; // a Wednesday inside the sample semester
const data = sampleData(TODAY);
const model = buildModel(data, TODAY);
const todays = model.sessions.filter((s) => s.date === TODAY);
const fixed = () => 0; // always the first way of saying it

describe('Bunty chat', () => {
  it('has classes today in the sample', () => {
    expect(todays.length).toBeGreaterThan(1);
  });

  it('“aaj sir nahi aaye” marks every class today as No class, with Undo-able change', () => {
    const r = buntyReply('aaj sir nahi aaye', data, TODAY, fixed);
    expect(r.intent).toBe('mark');
    const after = r.change!(data);
    for (const s of todays) expect(after.marks[sessionKey(TODAY, s.slotId)]).toBe('cancelled');
    expect(r.text).toMatch(/No class/);
  });

  it.each([
    ['mark my operating systems class present', 'attended'],
    ['mark OS present', 'attended'],
    ['mark operating system absent', 'missed'],
    ['मेरी ऑपरेटिंग सिस्टम क्लास प्रेजेंट मार्क करो', 'attended'],
  ])('“%s” marks only today’s OS class (quick mic, ADR 0040)', (text, want) => {
    const r = buntyReply(text, data, TODAY, fixed);
    expect(r.intent).toBe('mark');
    const after = r.change!(data);
    for (const s of todays) {
      const k = sessionKey(TODAY, s.slotId);
      expect(after.marks[k]).toBe(s.subjectId === 'os' ? want : data.marks[k]);
    }
  });

  it('“pehli do nahi gaya, baaki gaya” marks by position', () => {
    const r = buntyReply('pehli do nahi gaya, baaki gaya', data, TODAY, fixed);
    const after = r.change!(data);
    const sorted = [...todays].sort((a, b) => a.start.localeCompare(b.start));
    expect(after.marks[sessionKey(TODAY, sorted[0]!.slotId)]).toBe('missed');
    expect(after.marks[sessionKey(TODAY, sorted[1]!.slotId)]).toBe('missed');
    expect(after.marks[sessionKey(TODAY, sorted[2]!.slotId)]).toBe('attended');
  });

  it('“sirf third class jaunga” saves a day plan', () => {
    const r = buntyReply('sirf third class jaunga', data, TODAY, fixed);
    expect(r.intent).toBe('plan');
    const plan = r.change!(data).dayPlans![TODAY]!;
    const sorted = [...todays].sort((a, b) => a.start.localeCompare(b.start));
    expect(plan[sorted[2]!.slotId]).toBe('attend');
    expect(plan[sorted[0]!.slotId]).toBe('skip');
  });

  it('“25 ko local holiday hai” adds a local holiday Bunty asks about next year', () => {
    const r = buntyReply('25 ko local holiday hai', data, TODAY, fixed);
    expect(r.intent).toBe('calendar');
    const added = r.change!(data).entries.at(-1)!;
    expect(added).toMatchObject({ from: '2026-12-25', to: '2026-12-25', kind: 'holiday', source: 'manual', local: true });
    expect(r.text).toMatch(/Agle saal/);
  });

  it('can’t mark tomorrow as attended, offers a plan instead', () => {
    const r = buntyReply('went to all classes tomorrow', data, TODAY, fixed);
    expect(r.change).toBeUndefined();
    expect(r.text).toMatch(/plan/i);
  });

  it('a past-tense date later in the month means last month', () => {
    const r = buntyReply('went to all classes on 18th', data, TODAY, fixed);
    expect(Object.keys(r.change!(data).marks).some((k) => k.startsWith('2026-11-18|'))).toBe(true);
  });

  it('answers questions from the numbers without changing anything', () => {
    for (const q of ['kitne bunk bache?', 'meri attendance kitni hai', 'kal jaun?', 'kaunsa subject danger mein hai', 'kitne din chutti le sakta hoon?', '28 se 30 ghar ja sakta hoon?']) {
      const r = buntyReply(q, data, TODAY, fixed);
      expect(r.intent, q).toBe('ask');
      expect(r.change, q).toBeUndefined();
      expect(r.text.length, q).toBeGreaterThan(5);
    }
  });

  it('replies in the language the student used', () => {
    expect(replyLanguage('aaj class nahi hui', 'english')).toBe('hinglish');
    expect(replyLanguage('आज क्लास नहीं हुई', 'english')).toBe('hinglish');
    expect(replyLanguage('no class today', 'hinglish')).toBe('english');
    expect(buntyReply('no class today', data, TODAY, fixed).text).toMatch(/Done ✓ marked/);
  });

  it('says it didn’t understand, with examples', () => {
    const r = buntyReply('order me a pizza', data, TODAY, fixed);
    expect(r.intent).toBe('unknown');
    expect(r.suggestions?.length).toBeGreaterThan(0);
  });
});

describe('exams and the trip home (ADR 0029)', () => {
  it('predicts end-sems from the seniors’ date sheet and past semesters', () => {
    const r = buntyReply('end sem exams kab hai?', data, TODAY, fixed);
    expect(r.intent).toBe('ask');
    expect(r.text).toMatch(/pehla paper .+ aakhri/);
    expect(r.link?.href).toBe('/attendance/setup/semester#exams');
  });

  it('tells when booking opens for the next trip in Holidays & exams (ADR 0049)', () => {
    const trip: AppData = { ...data, leaves: [{ id: 'h', name: '🏠 Going home', from: '2027-03-20', to: '2027-03-28' }] };
    const r = buntyReply('when should I book my ticket?', trip, TODAY, fixed);
    expect(r.text).toMatch(/Going home, .+ booking opens .+ \(in \d+ days\)/);
    expect(r.link?.href).toBe('/attendance/leave?trip=h');
  });

  it('with no trip planned, asks for one in Holidays & exams', () => {
    const r = buntyReply('when should I book my ticket?', { ...data, leaves: [] }, TODAY, fixed);
    expect(r.text).toMatch(/Holidays & exams/);
  });

  it('without any schedule, asks for one', () => {
    const bare = { ...data, exams: [], history: [] };
    expect(buntyReply('exams kab khatam honge?', bare, TODAY, fixed).text).toMatch(/date sheet/);
  });
});

describe('AI helper replies (ADR 0028)', () => {
  it('runs the AI’s phrases through Bunty’s own code, as one change', () => {
    const r = runAiReply({ kind: 'run', phrases: ['missed all classes on 14/12/2026', 'missed all classes on 15/12/2026'], reply: 'Samajh gaya 👍' }, data, TODAY, 'hinglish', false, fixed);
    const after = r.change!(data);
    const days = Object.keys(after.marks).filter((k) => (k.startsWith('2026-12-14|') || k.startsWith('2026-12-15|')) && after.marks[k] === 'missed');
    expect(days.length).toBeGreaterThan(2);
    expect(r.text).toMatch(/^Samajh gaya/);
  });

  it('ignores anything that isn’t a Bunty phrase', () => {
    const r = runAiReply({ kind: 'run', phrases: ['delete all my data', 'transfer money'], reply: '' }, data, TODAY, 'english', false, fixed);
    expect(r.change).toBeUndefined();
  });

  it('off-topic: Bunty stays in his lane unless it’s the student’s own key', () => {
    const ai = { kind: 'off-topic' as const, phrases: [], reply: 'Paris is the capital of France.' };
    expect(runAiReply(ai, data, TODAY, 'english', false).text).not.toMatch(/Paris/);
    expect(runAiReply(ai, data, TODAY, 'english', true).text).toMatch(/Paris/);
  });

  it('wellbeing goes to real people, with or without AI', () => {
    expect(runAiReply({ kind: 'wellbeing', phrases: [], reply: '' }, data, TODAY, 'english', false).text).toMatch(/14416/);
    const local = buntyReply('bahut tension ho rahi hai yaar', data, TODAY, fixed);
    expect(local.intent).toBe('wellbeing');
    expect(local.text).toMatch(/14416/);
    expect(buntyReply('I want to die', data, TODAY, fixed).text).toMatch(/112/);
  });

  it('facts carry numbers and classes, never the student’s name', () => {
    const f = chatFacts(data, TODAY);
    expect(f.subjects.length).toBe(data.subjects.length);
    expect(f.days).toHaveLength(15);
    expect(f.days[7]!.date).toBe('16/12/2026');
    expect(Object.keys(f).sort()).toEqual(['dayNames', 'days', 'overall', 'rules', 'subjects', 'today', 'weekday']);
  });

  it('past-tense message: a future date from the AI is moved to last week', () => {
    // Today Wed 16 Dec; the AI wrongly said next Monday (21st) for "monday ko sir nahi aaye the".
    const r = runAiReply({ kind: 'run', phrases: ['no class on 21/12/2026'], reply: '' }, data, TODAY, 'hinglish', false, fixed, 'monday ko sir nahi aaye the');
    const after = r.change!(data);
    expect(Object.keys(after.marks).some((k) => k.startsWith('2026-12-14|') && after.marks[k] === 'cancelled')).toBe(true);
    expect(Object.keys(after.marks).some((k) => k.startsWith('2026-12-21|'))).toBe(false);
  });
});
