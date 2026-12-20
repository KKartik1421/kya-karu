import { describe, expect, it } from 'vitest';
import {
  bunkWarning,
  decodeButton,
  DEFAULT_BOT_PREFS,
  dueBotMessages,
  encodeDay,
  encodeList,
  encodeMark,
  encodeSelect,
  eveningMessage,
  localNow,
  markClassMessage,
  markDoneMessage,
  markKeyboard,
  morningMessage,
  notedLine,
  planAtQuestion,
  planDue,
  type BotFeed,
} from './index';

const feed: BotFeed = {
  v: 1,
  lang: 'hinglish',
  summary: 'Overall 82% · 9 safe bunks',
  days: [
    {
      date: '2026-12-21',
      classes: [
        { key: '2026-12-21|slot-a', name: 'DBMS', start: '09:00', call: 'must', important: true },
        { key: '2026-12-21|slot-b', name: 'OS', start: '10:50', call: 'choice' },
        { key: '2026-12-21|slot-c', name: 'Maths', start: '12:00', call: 'skip' },
        { key: '2026-12-21|slot-d', name: 'CN', start: '14:00', call: 'go', mark: 'attended' },
      ],
      notes: ['Kal chhutti: Christmas 🎄'],
    },
    { date: '2026-12-22', classes: [], away: true },
    // The app sends a week ahead; empty days keep the sample as long as a real feed.
    ...['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map((date) => ({ date, classes: [] })),
  ],
  trips: [{ id: 't1', name: 'Ghar', from: '2026-12-24', to: '2027-01-02' }],
};
const prefs = DEFAULT_BOT_PREFS;

describe('Bunty on Telegram', () => {
  it('morning plan lists unmarked classes with Bunty’s call, notes and the summary', () => {
    const m = morningMessage(feed.days[0]!, feed)!;
    expect(m.key).toBe('morning@2026-12-21');
    expect(m.html).toContain('🔴 9:00 AM  <b>DBMS</b> ⭐ · jaana padega');
    expect(m.html).toContain('🟢 12:00 PM  <b>Maths</b> · skip kar sakta hai');
    expect(m.html).not.toContain('CN');
    expect(m.html).toContain('1 zaroori · 1 skip kar sakta hai');
    expect(m.html).toContain('⚡ Kal chhutti');
    expect(m.html).toContain('<i>Overall 82%');
  });

  it('only sends what is due, once, and never a stale morning', () => {
    const at = (time: string, sent: string[] = []) => dueBotMessages(feed, prefs, { date: '2026-12-21', time }, new Set(sent)).map((m) => m.key);
    expect(at('07:00')).toEqual([]);
    expect(at('07:30')).toEqual(['morning@2026-12-21']);
    expect(at('07:30', ['morning@2026-12-21'])).toEqual([]);
    expect(at('13:00')).toEqual([]);
    expect(at('20:05', ['morning@2026-12-21'])).toEqual(['mark@2026-12-21']);
  });

  it('reminds about a trip the chosen number of days before, in the morning', () => {
    const on = (date: string, tripDays: number) => dueBotMessages(feed, { ...prefs, tripDays }, { date, time: '08:00' }, new Set()).filter((m) => m.key.startsWith('trip'));
    expect(on('2026-12-21', 2)).toHaveLength(0);
    expect(on('2026-12-22', 2)).toHaveLength(1);
    expect(on('2026-12-21', 3)[0]!.html).toContain('Trip 3 din mein');
    expect(on('2026-12-25', 2)).toHaveLength(0);
  });

  it('stays quiet on a trip day and when turned off', () => {
    expect(dueBotMessages(feed, prefs, { date: '2026-12-22', time: '09:00' }, new Set()).filter((m) => !m.key.startsWith('trip'))).toEqual([]);
    expect(dueBotMessages(feed, { ...prefs, morningOn: false, eveningOn: false, tripOn: false }, { date: '2026-12-21', time: '21:00' }, new Set())).toEqual([]);
  });

  it('evening message is step 1: one button per unmarked class, and button data round-trips', () => {
    const m = eveningMessage(feed.days[0]!, 'hinglish')!;
    expect(m.html).toContain('Kaun si class mark karni hai?');
    expect(m.buttons).toHaveLength(3 + 1);
    expect(m.buttons![0]![0]).toEqual({ text: '▫️ DBMS · 9:00 AM', data: 's|2026-12-21|slot-a' });
    expect(decodeButton(encodeSelect('2026-12-21|slot-a'))).toEqual({ kind: 'select', key: '2026-12-21|slot-a' });
    expect(decodeButton(encodeList('2026-12-21'))).toEqual({ kind: 'list', date: '2026-12-21', fresh: false });
    expect(decodeButton(encodeList('2026-12-21', true))).toEqual({ kind: 'list', date: '2026-12-21', fresh: true });
    const data = m.buttons!.flat().map((b) => b.data);
    for (const d of data) expect(encodeURIComponent(d).replace(/%[0-9A-F]{2}/g, '_').length).toBeLessThanOrEqual(64);
    expect(decodeButton(encodeMark('2026-12-21|slot-a', 'missed'))).toEqual({ kind: 'mark', key: '2026-12-21|slot-a', mark: 'missed' });
    expect(decodeButton(encodeDay('2026-12-21', 'holiday'))).toEqual({ kind: 'day', date: '2026-12-21', mark: 'holiday' });
    expect(decodeButton('m|z|2026-12-21|x')).toBeNull();
    expect(decodeButton('d|a|not-a-date')).toBeNull();
  });

  it('step 1 shows what was picked; step 2 asks what happened; step 3 says the analysis is updated', () => {
    const day = feed.days[0]!;
    const rows = markKeyboard(day, 'hinglish', { '2026-12-21|slot-b': 'missed' });
    expect(rows[1]![0]!.text).toBe('❌ OS · 10:50 AM → Bunk');
    const holiday = markKeyboard(day, 'hinglish', { 'day@2026-12-21': 'holiday' });
    expect(holiday[0]![0]!.text).toContain('→ No class');

    const step2 = markClassMessage(day, '2026-12-21|slot-a', 'hinglish')!;
    expect(step2.html).toContain('<b>DBMS</b>');
    expect(step2.html).toContain('Kya hua?');
    expect(step2.buttons.flat().map((b) => b.text)).toEqual(['✅ Attend ki', '❌ Bunk / skip ki', '🚫 Class nahi hui', '✚ Leave thi', '‹ Wapas']);
    expect(step2.buttons[0]![1]!.data).toBe(encodeMark('2026-12-21|slot-a', 'missed'));
    expect(markClassMessage(day, '2026-12-21|nope', 'hinglish')).toBeNull();

    const chosen = { '2026-12-21|slot-a': 'missed' as const };
    const done = markDoneMessage(day, 'hinglish', chosen, notedLine(day, 'hinglish', { key: '2026-12-21|slot-a', mark: 'missed' }));
    expect(done.html).toContain('Analysis update ho gaya');
    expect(done.html).toContain('<b>DBMS</b> · 9:00 AM → ❌ Bunk');
    expect(done.buttons[0]![0]!.text).toBe('📝 Baaki 2 classes mark kar');
    const all = markDoneMessage(day, 'hinglish', { 'day@2026-12-21': 'holiday' }, notedLine(day, 'hinglish', { mark: 'holiday' }));
    expect(all.buttons[0]![0]!.text).toBe('✏️ Kuch badalna hai?');
  });

  it('the plan comes the night before, at a morning time, or before the first class', () => {
    const day = feed.days[0]!;
    expect(planDue(day, prefs)).toEqual({ date: '2026-12-21', time: '07:30' });
    expect(planDue(day, { ...prefs, planAt: 'night' })).toEqual({ date: '2026-12-20', time: '21:30' });
    expect(planDue(day, { ...prefs, planAt: 'before', beforeMins: 60 })).toEqual({ date: '2026-12-21', time: '08:00' });
    expect(planDue(day, { ...prefs, planAt: 'before', beforeMins: 240 }).time).toBe('05:00');

    const night: typeof prefs = { ...prefs, planAt: 'night' };
    const sentAt = (date: string, time: string, p = night) => dueBotMessages(feed, p, { date, time }, new Set()).filter((m) => m.key.startsWith('morning'));
    expect(sentAt('2026-12-20', '21:00')).toEqual([]);
    const m = sentAt('2026-12-20', '21:40')[0]!;
    expect(m.key).toBe('morning@2026-12-21');
    expect(m.html).toContain('Kal ka plan');
    expect(dueBotMessages(feed, night, { date: '2026-12-21', time: '07:40' }, new Set(['morning@2026-12-21']))).toEqual([]); // went last night
    expect(sentAt('2026-12-21', '07:40')[0]!.html).toContain('Aaj ka plan'); // the bot was off last night: sent this morning

    const before: typeof prefs = { ...prefs, planAt: 'before', beforeMins: 60 };
    expect(sentAt('2026-12-21', '07:40', before)).toEqual([]);
    expect(sentAt('2026-12-21', '08:05', before)[0]!.html).toContain('Aaj ka plan');
    expect(sentAt('2026-12-21', '12:30', before)).toEqual([]); // every class has started

    const q = planAtQuestion(night, 'hinglish');
    expect(q.html).toContain('Roz ka plan kab bheju?');
    expect(q.buttons.map((r) => r[0]!.text)).toEqual(['✓ 🌙 Raat ko 9:30 PM, kal ka plan', '☀️ Subah 7:30 AM', '⏰ Pehli class se 1 ghanta pehle']);
    expect(decodeButton('t|before')).toEqual({ kind: 'plan-at', planAt: 'before' });
  });

  it('asks once for the app to be opened a day before the plan runs out', () => {
    // Uses the feed's own end date: a week whose last days have no classes is still a full week.
    const short = { ...feed, days: feed.days.slice(0, 2), until: '2026-12-27' };
    expect(dueBotMessages(short, prefs, { date: '2026-12-22', time: '08:00' }, new Set()).filter((m) => m.key.startsWith('refresh'))).toEqual([]);
    const refresh = (date: string, sent = new Set<string>()) => dueBotMessages(feed, prefs, { date, time: '08:00' }, sent).filter((m) => m.key.startsWith('refresh'));
    expect(refresh('2026-12-25')).toEqual([]);
    const m = refresh('2026-12-26')[0]!;
    expect(m.html).toContain('KYA KARU ek baar khol de');
    expect(m.html).toContain('Sun, 27 Dec');
    expect(refresh('2026-12-27', new Set([m.key]))).toEqual([]);
  });

  it('warns only when a must-go or starred class is bunked', () => {
    const day = feed.days[0]!;
    expect(bunkWarning(day, '2026-12-21|slot-a', 'hinglish')).toContain('routine mein problem');
    expect(bunkWarning(day, '2026-12-21|slot-c', 'hinglish')).toBeNull();
    expect(morningMessage(day, feed)!.buttons![0]![0]!.data).toBe('L|2026-12-21');
  });

  it('works out the student’s local date and time', () => {
    expect(localNow(new Date('2026-12-21T02:15:00Z'), 'Asia/Kolkata')).toEqual({ date: '2026-12-21', time: '07:45' });
    expect(localNow(new Date('2026-12-20T20:00:00Z'), 'Asia/Kolkata')).toEqual({ date: '2026-12-21', time: '01:30' });
  });
});
