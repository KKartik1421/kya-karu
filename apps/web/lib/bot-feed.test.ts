import { describe, expect, it } from 'vitest';
import { recommendDays, sessionKey } from '@kyakaru/core/attendance';
import { dueBotMessages, DEFAULT_BOT_PREFS, morningMessage } from '@kyakaru/core/bot';
import { addDays } from '@kyakaru/core/calendar';
import { applyInbox, buildBotFeed } from './bot-feed';
import { buildModel, leaveOn } from './model';
import { sampleData } from './sample';
import type { AppData } from './store';

const TODAY = '2026-12-16';

function setup(data: AppData) {
  const model = buildModel(data, TODAY);
  const dates = [];
  for (let d = TODAY; d <= model.rules!.lastTeachingDay; d = addDays(d, 1)) dates.push(d);
  const days = dates
    .filter((d) => !leaveOn(data, d))
    .map((date) => ({ date, classes: model.sessions.filter((s) => s.date === date && !data.marks[sessionKey(s.date, s.slotId)]).map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight })) }));
  const plan = recommendDays(model.planInputs, days, { reserve: data.semester?.reserve ?? 2 });
  return { model, feed: buildBotFeed(data, model, plan, TODAY) };
}

describe('Bunty on Telegram: the app side (ADR 0056)', () => {
  it('sends 7 days of classes with Bunty’s call, trips and a summary', () => {
    const data = { ...sampleData(TODAY), leaves: [{ id: 'trip', name: '🏠 Going home', from: '2026-12-21', to: '2026-12-23' }] };
    const { feed } = setup(data);
    expect(feed.days.length).toBeGreaterThan(0);
    expect(feed.days.every((d) => d.date >= TODAY && d.date <= addDays(TODAY, 6))).toBe(true);
    expect(feed.days.find((d) => d.date === '2026-12-21')?.away).toBe(true);
    expect(feed.trips.map((t) => t.from)).toEqual(['2026-12-21']);
    expect(feed.summary).toMatch(/Overall \d+%/);
    const today = feed.days.find((d) => d.date === TODAY && d.classes.length);
    if (today) expect(morningMessage(today, feed)?.html).toMatch(/[🔴🟠🟡🟢] \d{1,2}:\d\d (AM|PM)/u);
    // And the bot would send the trip reminder 2 days before.
    expect(dueBotMessages(feed, DEFAULT_BOT_PREFS, { date: '2026-12-19', time: '08:00' }, new Set()).some((m) => m.key.startsWith('trip@'))).toBe(true);
  });

  it('applies taps: a class, a whole day, a holiday, and typed text; future ones wait on the bot', () => {
    const data = sampleData(TODAY);
    const { model, feed } = setup(data);
    const s = model.sessions.find((x) => x.date === TODAY)!;
    const key = sessionKey(s.date, s.slotId);
    const future = model.sessions.find((x) => x.date > TODAY)!;
    const r = applyInbox(
      data,
      [
        { id: '1', at: '2026-12-16T10:00:00Z', kind: 'mark', key, mark: 'missed' },
        { id: '2', at: '2026-12-16T11:00:00Z', kind: 'mark', key, mark: 'attended' },
        { id: '3', at: '2026-12-16T11:00:01Z', kind: 'mark', key: sessionKey(future.date, future.slotId), mark: 'attended' },
        { id: '4', at: '2026-12-16T11:00:02Z', kind: 'day', date: '2026-12-15', mark: 'holiday' },
      ],
      feed,
      TODAY,
      model,
    );
    expect(r.data.marks[key]).toBe('attended');
    expect(r.data.marks[sessionKey(future.date, future.slotId)]).toBeUndefined();
    expect(r.held).toEqual(['3']);
    expect(r.data.advice?.[key]).toBeDefined();
    expect(r.holidays).toBe(1);
    expect(r.data.entries.some((e) => e.kind === 'holiday' && e.from === '2026-12-15')).toBe(true);
  });

  it('a whole day: "Sab gaya" marks every class that day', () => {
    const data = sampleData(TODAY);
    const { model, feed } = setup(data);
    const r = applyInbox(data, [{ id: '1', at: '2026-12-16T18:00:00Z', kind: 'day', date: TODAY, mark: 'attended' }], feed, TODAY, model);
    const todays = model.sessions.filter((x) => x.date === TODAY);
    expect(r.marked).toBe(todays.length);
    expect(todays.every((x) => r.data.marks[sessionKey(x.date, x.slotId)] === 'attended')).toBe(true);
  });
});
