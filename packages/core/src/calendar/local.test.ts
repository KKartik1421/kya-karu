import { describe, expect, it } from 'vitest';
import { localHolidayAsks, sameDayInYear } from './local';

const mela = { name: 'Kumbh mela (local)', from: '2025-12-22', to: '2025-12-22' };

describe('local holidays asked again next year', () => {
  it('asks in the week before the same date', () => {
    expect(localHolidayAsks([mela], '2026-12-14')).toEqual([]);
    const [ask] = localHolidayAsks([mela], '2026-12-19');
    expect(ask).toMatchObject({ name: 'Kumbh mela (local)', from: '2026-12-22', to: '2026-12-22', daysAway: 3 });
    expect(localHolidayAsks([mela], '2026-12-22')[0]?.daysAway).toBe(0);
    expect(localHolidayAsks([mela], '2026-12-23')).toEqual([]);
  });

  it('never asks in the same year it was marked', () => {
    expect(localHolidayAsks([mela], '2025-12-20')).toEqual([]);
  });

  it('crosses the new year', () => {
    const newYear = { name: 'Foundation day', from: '2026-01-02', to: '2026-01-03' };
    const [ask] = localHolidayAsks([newYear], '2026-12-29');
    expect(ask).toMatchObject({ from: '2027-01-02', to: '2027-01-03', daysAway: 4 });
  });

  it('stops asking once answered, or when the day is already off', () => {
    const [ask] = localHolidayAsks([mela], '2026-12-19');
    expect(localHolidayAsks([mela], '2026-12-19', { answered: { [ask!.key]: 'no' } })).toEqual([]);
    expect(localHolidayAsks([mela], '2026-12-19', { alreadyOff: (d) => d === '2026-12-22' })).toEqual([]);
  });

  it('uses the latest year a holiday was marked, once', () => {
    const older = { ...mela, from: '2024-12-22', to: '2024-12-23' };
    const asks = localHolidayAsks([older, mela], '2026-12-19');
    expect(asks).toHaveLength(1);
    expect(asks[0]!.was.from).toBe('2025-12-22');
  });

  it('handles 29 February', () => {
    expect(sameDayInYear('2028-02-29', 2029)).toBe('2029-02-28');
    expect(sameDayInYear('2028-02-29', 2032)).toBe('2032-02-29');
  });
});
