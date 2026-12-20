import { describe, expect, it } from 'vitest';
import { recommendDays, sessionKey } from '@kyakaru/core/attendance';
import { addDays } from '@kyakaru/core/calendar';
import { buildBrowserFeed } from './browser-feed';
import { buildModel, leaveOn } from './model';
import { sampleData } from './sample';
import type { AppData } from './store';

const TODAY = '2026-12-16';

function feedFor(data: AppData) {
  const model = buildModel(data, TODAY);
  const dates = [];
  for (let d = TODAY; d <= model.rules!.lastTeachingDay; d = addDays(d, 1)) dates.push(d);
  const days = dates
    .filter((d) => !leaveOn(data, d))
    .map((date) => ({ date, classes: model.sessions.filter((s) => s.date === date && !data.marks[sessionKey(s.date, s.slotId)]).map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight })) }));
  const plan = recommendDays(model.planInputs, days, { reserve: data.semester?.reserve ?? 2 });
  return buildBrowserFeed(data, model, plan, TODAY);
}

describe('Bunty in the browser: three reminders only (ADR 0052)', () => {
  it('only morning, mark and trip reminders, for the next 7 days, in order', () => {
    const feed = feedFor(sampleData(TODAY));
    expect(feed.length).toBeGreaterThan(0);
    expect(feed.every((x) => /^(morning|mark|trip)@/.test(x.id))).toBe(true);
    expect(feed.every((x) => x.date >= TODAY && x.date <= addDays(TODAY, 7))).toBe(true);
  });

  it('the morning line lists must-go classes with their times; mark comes in the evening', () => {
    const feed = feedFor(sampleData(TODAY));
    const morning = feed.find((x) => x.id === `morning@${TODAY}`)!;
    expect(morning.when).toBe('morning');
    expect(morning.body).toMatch(/\d{1,2}:\d\d (AM|PM)|First one|Pehli/);
    expect(feed.find((x) => x.id === `mark@${TODAY}`)?.when).toBe('20:00');
  });

  it('two days before a trip: book your tickets now', () => {
    const d = sampleData(TODAY);
    const feed = feedFor({ ...d, leaves: [{ id: 'trip', name: '🏠 Going home', from: '2026-12-21', to: '2026-12-23' }] });
    const trip = feed.find((x) => x.id === 'trip@trip')!;
    expect(trip.date).toBe('2026-12-19');
    expect(trip.title).toMatch(/book/i);
  });

  it('a trip tomorrow still gets its reminder today', () => {
    const d = sampleData(TODAY);
    const feed = feedFor({ ...d, leaves: [{ id: 't', name: '🎒 Trip', from: '2026-12-17', to: '2026-12-17' }] });
    expect(feed.find((x) => x.id === 'trip@t')?.date).toBe(TODAY);
  });

  it('is empty when Bunty is switched off', () => {
    const d = sampleData(TODAY);
    expect(feedFor({ ...d, bunty: { ...(d.bunty ?? { lang: 'hinglish' }), mode: 'off' } as AppData['bunty'] })).toEqual([]);
  });
});
