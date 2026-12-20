import { describe, expect, it } from 'vitest';
import { daysInMonth, roughEndDate, roughWeekRange } from './rough';

describe('rough dates', () => {
  it('knows month lengths, including leap years', () => {
    expect(daysInMonth('2027-07')).toBe(31);
    expect(daysInMonth('2027-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
  });
  it('maps weeks to day ranges', () => {
    expect(roughWeekRange({ month: '2027-07', week: 1 })).toEqual({ from: '2027-07-01', to: '2027-07-07' });
    expect(roughWeekRange({ month: '2027-07', week: 2 })).toEqual({ from: '2027-07-08', to: '2027-07-14' });
    expect(roughWeekRange({ month: '2027-07', week: 4 })).toEqual({ from: '2027-07-22', to: '2027-07-28' });
    expect(roughWeekRange({ month: '2027-07', week: 'last' })).toEqual({ from: '2027-07-25', to: '2027-07-31' });
    expect(roughWeekRange({ month: '2027-02', week: 'last' })).toEqual({ from: '2027-02-22', to: '2027-02-28' });
  });
  it('counts to the start of the week, so safe bunks are never overpromised', () => {
    expect(roughEndDate({ month: '2027-07', week: 2 })).toBe('2027-07-08');
  });
  it('rejects bad input', () => {
    expect(() => daysInMonth('2027-13')).toThrow(RangeError);
    expect(() => roughWeekRange({ month: '2027-07', week: 5 as never })).toThrow(RangeError);
  });
});
