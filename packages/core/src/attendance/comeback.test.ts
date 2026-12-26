import { describe, expect, it } from 'vitest';
import { comeback, type ClassAhead } from './comeback';

const ahead = (n: number, missed: readonly number[] = []): ClassAhead[] =>
  Array.from({ length: n }, (_, i) => ({ date: `2027-01-${String(i + 1).padStart(2, '0')}`, weight: 1, ...(missed.includes(i) ? { missed: true } : {}) }));

describe('comeback after a late start (ADR 0061)', () => {
  it('says how many in a row and on which day', () => {
    // 0 of 5 at 75%: 15 in a row makes 15/20.
    expect(comeback({ attended: 0, held: 5, minPercent: 75 }, ahead(25))).toMatchObject({ status: 'climbing', percent: 0, inARow: 15, backOn: '2027-01-15', remaining: 25, spare: 2 });
  });
  it('is honest when the target is out of reach', () => {
    const c = comeback({ attended: 0, held: 20, minPercent: 75 }, ahead(20));
    expect(c).toMatchObject({ status: 'out', best: 50, inARow: null, backOn: null, spare: 0 });
  });
  it('counts saved trips as missed', () => {
    expect(comeback({ attended: 0, held: 5, minPercent: 75 }, ahead(25, [0, 1])).backOn).toBe('2027-01-23'); // 21/28
    expect(comeback({ attended: 0, held: 5, minPercent: 75 }, ahead(15, [0])).status).toBe('out');
  });
  it('nothing held yet, or already fine, is safe', () => {
    expect(comeback({ attended: 0, held: 0, minPercent: 75 }, ahead(10)).status).toBe('safe');
    expect(comeback({ attended: 9, held: 10, minPercent: 75 }, ahead(10))).toMatchObject({ status: 'safe', inARow: 0, backOn: null });
  });
});
